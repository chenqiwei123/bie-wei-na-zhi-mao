/* 昵称校验流程测试：证明"点获取微信头像昵称"这条路上不再有云函数调用，
   云端复核失败也不会卡住 UI。抽的是 src/game.js 里的真代码。
   跑法：node tools/test-sec-nick.mjs */
import fs from "node:fs";
import vm from "node:vm";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const src = fs.readFileSync(path.join(root, "src/game.js"), "utf8");

const a = src.indexOf("function secNick(v,cb,trusted){");
const b = src.indexOf("/* 头像校验：cb(ok, 错误提示)");
if (a < 0 || b < 0 || b < a) { console.error("抽取失败：找不到 secNick"); process.exit(1); }
const block = src.slice(a, b).trim();

const ok0 = (s) => s;
function localBad(t) {
  const t2 = String(t).toLowerCase();
  const dirty = ["傻", "蠢", "垃圾", "滚", "死", "fa", "q", "鸡巴", "操"];
  for (const w of dirty) if (t2.indexOf(w) >= 0) return true;
  if (/^[0-9_\-=.]+$/.test(t2)) return true;
  if (/(.)\1{5,}/.test(t2)) return true;
  return false;
}

let pass = 0, fail = 0;
const chk = (n, c, extra) => {
  if (c) { pass++; console.log("PASS  " + n); }
  else { fail++; console.log("FAIL  " + n + (extra !== undefined ? "  -> " + JSON.stringify(extra) : "")); }
};

function mk(opts) {
  opts = opts || {};
  const st = { cloudCalls: 0, toasts: [], persists: 0, submits: 0, cloudCb: null };
  const sb = {
    console, String, Object, JSON,
    IS_WECHAT: true,
    rankCloud: () => (opts.noCloud ? null : {}),
    secLocalBad: localBad,
    randi: (lo, hi) => 123,
    toast: (m) => st.toasts.push(m),
    persist: () => st.persists++,
    rankSubmit: () => st.submits++,
    cloudCall: (data, cb) => { st.cloudCalls++; st.cloudCb = cb; },
    save: opts.save || { nick: "", nickSet: 0 },
  };
  vm.createContext(sb);
  vm.runInContext(block, sb);
  return { sb, st };
}

/* 1. 微信授权昵称：绝不调云函数，且同步立刻通过 */
{
  const { sb, st } = mk();
  let got = null;
  sb.secNick("老王家的猫", (p, o) => (got = { p, o }), true);
  chk("trusted 昵称不调云函数", st.cloudCalls === 0, st.cloudCalls);
  chk("trusted 昵称同步立即通过", got && got.p === true && got.o === "老王家的猫", got);
}

/* 2. 手输昵称：也是同步立即通过，不阻塞在"正在检查" */
{
  const { sb, st } = mk();
  let got = null;
  sb.secNick("阿伟", (p, o) => (got = { p, o }));
  chk("手输昵称同步通过，不等云函数", got && got.p === true, got);
  chk("手输昵称会发起一次后台复核", st.cloudCalls === 1, st.cloudCalls);
}

/* 3. 本地词根表命中：直接拒，且不调云函数 */
{
  const { sb, st } = mk();
  let got = null;
  sb.secNick("傻猫", (p, o) => (got = { p, o }), true);
  chk("本地命中直接拒", got && got.p === false, got);
  chk("本地拒了就不浪费云函数调用", st.cloudCalls === 0, st.cloudCalls);
}

/* 4. 云端复核回来说不合格 → 回滚默认名 + 提示 */
{
  const { sb, st } = mk();
  sb.save = { nick: "阿伟", nickSet: 1 };
  sb.secNick("阿伟", () => {});
  st.cloudCb(null, { pass: false, suggest: "risky" });
  chk("云端判不合格时换回默认名", /^抓鱼小猫/.test(sb.save.nick), sb.save.nick);
  chk("默认名视为未设置，下次还会引导", sb.save.nickSet === 0, sb.save.nickSet);
  chk("换了名会重新上榜", st.submits === 1, st.submits);
  chk("给用户一句提示", st.toasts.length === 1, st.toasts);
}

/* 5. 云函数超时/报错 → 只当没复核，昵称保留 */
{
  const { sb, st } = mk();
  sb.save = { nick: "阿伟", nickSet: 1 };
  sb.secNick("阿伟", () => {});
  st.cloudCb(new Error("145 code exit unexpected"), null);
  chk("云函数超时不改动昵称", sb.save.nick === "阿伟", sb.save.nick);
  chk("云函数超时不打扰用户", st.toasts.length === 0, st.toasts);
}

/* 6. 复核回来时玩家已经改成别的名字 → 不能误伤新名字 */
{
  const { sb, st } = mk();
  sb.save = { nick: "阿伟", nickSet: 1 };
  sb.secNick("阿伟", () => {});
  sb.save.nick = "后来改的";
  st.cloudCb(null, { pass: false, suggest: "risky" });
  chk("旧复核结果不覆盖新昵称", sb.save.nick === "后来改的", sb.save.nick);
}

/* 7. 空昵称 / 没云开发 */
{
  const { sb, st } = mk();
  let g1 = null;
  sb.secNick("   ", (p, o) => (g1 = { p, o }), true);
  chk("全空格昵称被拒", g1 && g1.p === false, g1);

  const c2 = mk({ noCloud: true });
  let g2 = null;
  c2.sb.secNick("阿伟", (p, o) => (g2 = { p, o }));
  chk("没有云开发也能改名", g2 && g2.p === true, g2);
  chk("没有云开发时不发复核", c2.st.cloudCalls === 0, c2.st.cloudCalls);
}

console.log("\n" + (fail === 0 ? "全部通过" : "有失败") + "：" + pass + " PASS / " + fail + " FAIL");
process.exit(fail === 0 ? 0 : 1);
