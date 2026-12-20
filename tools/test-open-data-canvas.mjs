/* 开放数据域画布兼容性契约测试。
   背景：好友榜跑在开放数据域，那里的 canvas context 是精简实现，
   ctx.setLineDash / ctx.ellipse 不保证存在。直接调用会抛
   "TypeError: ctx.setLineDash is not a function"，而且抛在绘制中途
   会把 save 的栈打乱，整块榜跟着样式错乱。
   跑法：node tools/test-open-data-canvas.mjs */
import fs from "node:fs";
import vm from "node:vm";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const file = path.join(root, "src/open-data/wechat.js");
const src = fs.readFileSync(file, "utf8");

let pass = 0, fail = 0;
const chk = (n, c, extra) => {
  if (c) { pass++; console.log("PASS  " + n); }
  else { fail++; console.log("FAIL  " + n + (extra !== undefined ? "  -> " + String(extra) : "")); }
};

/* 1. 不许有裸调用：除了 dash() 内部那一处，别的地方一律不准出现 ctx.setLineDash( */
const raw = src.match(/ctx\.setLineDash\s*\(/g) || [];
chk("全文件只有 dash() 内部一处 ctx.setLineDash", raw.length === 1, raw.length);
const ovalRaw = src.match(/ctx\.ellipse\s*\(/g) || [];
chk("全文件只有 oval() 内部一处 ctx.ellipse", ovalRaw.length === 1, ovalRaw.length);

/* 2. 提取 dash / oval 两个壳，在"没有这两个 API"的假 ctx 上真跑一遍 */
function sliceFn(text, sig) {
  const i = text.indexOf(sig);
  if (i < 0) return "";
  let depth = 0, started = false;
  for (let k = i; k < text.length; k++) {
    const c = text[k];
    if (c === "{") { depth++; started = true; }
    else if (c === "}") { depth--; if (started && depth === 0) return text.slice(i, k + 1); }
  }
  return "";
}
const dashFn = sliceFn(src, "function dash(seg) {");
const ovalFn = sliceFn(src, "function oval(cx, cy, rx, ry) {");
chk("dash() 存在", dashFn.length > 40, dashFn.length);
chk("oval() 存在", ovalFn.length > 60, ovalFn.length);

/* 精简 ctx：故意不提供 setLineDash / ellipse，模拟 3.18.2 的 sub-context */
function makeCtx(withDash, withEllipse) {
  const st = { arcs: 0, dashes: [], translate: 0, scale: 0, save: 0, restore: 0 };
  const ctx = {
    beginPath() {}, moveTo() {}, lineTo() {}, stroke() {}, fill() {}, arc() { st.arcs++; },
    quadraticCurveTo() {}, clip() {}, closePath() {}, clearRect() {}, rect() {},
    save() { st.save++; }, restore() { st.restore++; },
    translate() { st.translate++; }, scale() { st.scale++; },
    setTransform() {},
  };
  if (withDash) ctx.setLineDash = (v) => st.dashes.push(v);
  if (withEllipse) ctx.ellipse = () => { st.arcs++; };
  return { ctx, st };
}

/* 2a. 没有 setLineDash：不抛错，也不假装设置过 */
{
  const { ctx, st } = makeCtx(false, false);
  const sb = { ctx, Math, console };
  vm.createContext(sb);
  vm.runInContext(dashFn + "\n" + ovalFn, sb);
  let threw = false;
  try { sb.dash([6, 5]); sb.dash([]); } catch (e) { threw = true; }
  chk("没有 setLineDash 时不抛错", !threw);
  chk("没有 setLineDash 时不留下虚线请求", st.dashes.length === 0, st.dashes.length);
}

/* 2b. 有 setLineDash：正常设置 */
{
  const { ctx, st } = makeCtx(true, true);
  const sb = { ctx, Math, console };
  vm.createContext(sb);
  vm.runInContext(dashFn, sb);
  sb.dash([6, 5]); sb.dash([]);
  chk("有 setLineDash 时正常设置两段", st.dashes.length === 2 && st.dashes[0].length === 2, JSON.stringify(st.dashes));
}

/* 2c. 没有 ellipse：用 arc + 缩放近似，且 save/restore 配平 */
{
  const { ctx, st } = makeCtx(false, false);
  const sb = { ctx, Math, console };
  vm.createContext(sb);
  vm.runInContext(ovalFn, sb);
  let threw = false;
  try { sb.oval(10, 20, 6, 5); } catch (e) { threw = true; }
  chk("没有 ellipse 时不抛错", !threw);
  chk("没有 ellipse 时改用 arc 画", st.arcs === 1, st.arcs);
  chk("近似椭圆时 save/restore 配平", st.save === st.restore, { save: st.save, restore: st.restore });
}

/* 3. 绘制入口有兜底，单次异常不会炸掉整个榜 */
chk("done() 里对 draw 包了 try/catch", /try\s*\{\s*merge\(\);\s*draw\(\)\s*\}\s*catch/.test(src));
chk("兜底里有可读文案", /好友榜没画出来/.test(src));
chk("兜底日志用 warn 不用 error", !/console\.error\s*\(/.test(src));

/* 4. 共享画布尺寸必须由主域设置，否则开放数据域按 dpr 画、画布却只有逻辑尺寸，
      整块榜会被放大并裁掉右侧 —— 真机那次就是这个问题 */
const gameSrc = fs.readFileSync(path.join(root, "src/game.js"), "utf8");
const rankFn = sliceFn(gameSrc, "function drawRankFriends(x,y,w,h,dt){");
chk("主域在渲染前设置共享画布物理尺寸", /sc\.width\s*=\s*pw/.test(rankFn) && /sc\.height\s*=\s*ph/.test(rankFn));
chk("尺寸按 DPR 换算", /Math\.round\(w\s*\*\s*DPR\)/.test(rankFn));
chk("尺寸变化时逼迫重发重画", /rankSent\s*=\s*false/.test(rankFn));
chk("drawImage 用画布物理尺寸作源、逻辑尺寸作目标",
  /drawImage\(sc,\s*0,\s*0,\s*sc\.width,\s*sc\.height,\s*x,\s*y,\s*w,\s*h\)/.test(rankFn));

/* 5. 开放数据域每次绘制都重建 dpr 变换，不依赖 onMessage 那次是否还活着 */
const drawFn = sliceFn(src, "function draw() {");
chk("draw() 里重建 dpr 变换", /setTransform\(view\.dpr/.test(drawFn), drawFn.slice(0, 200));
chk("transform 在 clearRect 之前", drawFn.indexOf("setTransform") < drawFn.indexOf("clearRect"));

console.log("\n" + (fail === 0 ? "全部通过" : "有失败") + "：" + pass + " PASS / " + fail + " FAIL");
process.exit(fail === 0 ? 0 : 1);
