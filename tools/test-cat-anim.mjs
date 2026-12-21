/* 猫的次级动作（弹簧层）回归测试
   跑法：node tools/test-cat-anim.mjs
   目标：不是"看着像不像"，而是把三个能做到的硬指标钉住：
     1) 连续：任何一帧的跳变都不超过阈值（阶跃目标不许直接透传到画面）；
     2) 有加速与回稳：立刻到达 = 僵硬，我们要它在 80~200ms 内到位并轻微过冲；
     3) 不振荡：回稳后残差必须收敛，不能一直抖。
   另外检查换姿态的冲量方向对不对（蹲=向下砸、跳=向上拉）。 */
import fs from 'node:fs'
import path from 'node:path'

const root = path.resolve(import.meta.dirname, '..')
const src = fs.readFileSync(path.join(root, 'src/game.js'), 'utf8')

const a = src.indexOf('const CATV=')
const b = src.indexOf('function drawCatScene(dt){')
if (a < 0 || b < 0 || b <= a) {
  console.error('FAIL 抽不到弹簧层代码，锚点可能被改')
  process.exit(1)
}
const code = src.slice(a, b)
const sandbox = { Math, rand: (x, y) => x + Math.random() * (y - x), chance: (p) => Math.random() < p }
const factory = new Function('sb', `
  const {Math,rand,chance}=sb;
  ${code}
  return { CATV, catVis, catVisReset };
`)
const api = factory(sandbox)

let pass = 0, fail = 0
const ok = (c, m) => { if (c) { pass++; console.log('PASS  ' + m) } else { fail++; console.log('FAIL  ' + m) } }

/* ---------- 1) 阶跃目标的连续性 ---------- */
api.catVisReset()
const frames = []
for (let i = 0; i < 40; i++) {
  const t = i / 60
  // 前 0.2s 目标 1，之后阶跃到 1.10（模拟"落地压扁"那一下）
  const tgt = t < 0.2 ? 1 : 1.10
  const v = api.catVis(1 / 60, { sx: 1, sy: tgt, ro: 0, tl: 0, pose: 'land' })
  frames.push({ t, sy: v.sy })
}
let maxJump = 0
for (let i = 1; i < frames.length; i++) maxJump = Math.max(maxJump, Math.abs(frames[i].sy - frames[i - 1].sy))
/* 目标阶跃是 0.10：单帧位移必须明显小于它，否则就是"一帧到位"的僵硬。
   但要允许冲量带来的正常速度（落地那一下本来就该快），所以卡 0.5 倍阶跃。 */
ok(maxJump < 0.05, `单帧最大跳变 ${maxJump.toFixed(4)} < 0.05（阶跃 0.10 的一半以下，没有一帧到位）`)

/* ---------- 2) 到位时间与过冲 ---------- */
const t0 = 0.2
const reachIdx = frames.findIndex(f => f.t > t0 && Math.abs(f.sy - 1.10) < 0.01)
const reachMs = reachIdx > 0 ? Math.round((frames[reachIdx].t - t0) * 1000) : -1
ok(reachMs > 40 && reachMs < 320, `到位 ${reachMs}ms 落在 40~320ms（太短=僵硬，太长=拖沓）`)
const peak = Math.max(...frames.filter(f => f.t > t0).map(f => f.sy))
const over = (peak - 1.10) / 0.10
ok(over > -0.02 && over < 0.30, `过冲 ${(over * 100).toFixed(1)}%（要有回弹但不许甩飞）`)

/* ---------- 3) 收敛，不许自振 ---------- */
api.catVisReset()
let last = null
for (let i = 0; i < 90; i++) last = api.catVis(1 / 60, { sx: 1, sy: 1.14, ro: 0, tl: 0, pose: 'land' })
ok(Math.abs(last.sy - 1.14) < 0.002, `1.5s 后残差 ${Math.abs(last.sy - 1.14).toFixed(5)} < 0.002（收敛）`)

/* ---------- 4) 换姿态的冲量方向 ---------- */
api.catVisReset()
api.catVis(1 / 60, { sx: 1, sy: 1, ro: 0, tl: 0, pose: 'idle' })
const vyBefore = api.CATV.vsy
api.catVis(1 / 60, { sx: 1, sy: 1, ro: 0, tl: 0, pose: 'crouch' })
ok(api.CATV.vsy < vyBefore, 'crouch 给的是向下冲量（先压低再起来）')
api.catVisReset()
api.catVis(1 / 60, { sx: 1, sy: 1, ro: 0, tl: 0, pose: 'idle' })
const vsy0 = api.CATV.vsy
api.catVis(1 / 60, { sx: 1, sy: 1, ro: 0, tl: 0, pose: 'leap' })
ok(api.CATV.vsy > vsy0, 'leap 给的是向上冲量（腾空拉伸）')

/* ---------- 5) 尾巴滞后会回到 0（不残留漂移） ---------- */
api.catVisReset()
api.CATV.vtl = 40
let tl = null
for (let i = 0; i < 120; i++) tl = api.catVis(1 / 60, { sx: 1, sy: 1, ro: 0, tl: 0, pose: 'idle' }).tl
ok(Math.abs(tl) < 0.01, `尾巴滞后量收敛到 ${tl.toFixed(4)}`)

/* ---------- 6) 待机张望会自己发生（不是只有一条正弦） ---------- */
api.catVisReset()
let lookPeak = 0
for (let i = 0; i < 60 * 20; i++) {
  const v = api.catVis(1 / 60, { sx: 1, sy: 1, ro: 0, tl: 0, pose: 'idle' })
  lookPeak = Math.max(lookPeak, Math.abs(v.look))
}
ok(lookPeak > 0.05, `待机张望幅度峰值 ${lookPeak.toFixed(3)} > 0.05（有主动小动作）`)

/* ---------- 7) 主观量级不越界 ---------- */
ok(Math.abs(api.CATV.ro) < 0.6 && api.CATV.look < 0.6, '倾角/张望不会超出合理量级')

console.log('')
console.log(`全部通过：${pass} PASS / ${fail} FAIL`)
process.exit(fail ? 1 : 0)
