/* art-skin-01：把 ART 位图精灵接入 game.js（可重复执行，断言式）
   1) 在 drawCat 之前注入 ART_DATA + ART 运行时
   2) drawCat / drawFood 首行加位图分支（图未就绪自动回落矢量）
   3) drawPawLayer 在位图模式下跳过（避免双爪）
*/
import fs from "fs";
const F = "src/game.js";
let t = fs.readFileSync(F, "utf8");
const data = fs.readFileSync("src/art/atlas-data.js", "utf8");
const rt = fs.readFileSync("src/art/runtime.js", "utf8");

if (t.includes("var ART = (function")) { console.log("已接入过，跳过"); process.exit(0); }

const must = (c, m) => { if (!c) { console.error("断言失败：" + m); process.exit(1); } };

const anchor = "function drawCat(S,skinId){";
must(t.split(anchor).length - 1 === 1, "drawCat 锚点不唯一");
t = t.replace(anchor, data + "\n" + rt + "\n\n" + anchor);

const dc = "function drawCat(S,skinId){\n  const k=SKIN[skinId]||SKIN.orange;";
must(t.split(dc).length - 1 === 1, "drawCat 首行不唯一");
t = t.replace(dc, "function drawCat(S,skinId){\n  if(ART.drawCat(S,skinId)) return;   /* 位图精灵优先，未就绪回落矢量 */\n  const k=SKIN[skinId]||SKIN.orange;");

const df = "function drawFood(x,y,type,r,rot,opt={}){\n  const c=ctx;";
must(t.split(df).length - 1 === 1, "drawFood 首行不唯一");
t = t.replace(df, "function drawFood(x,y,type,r,rot,opt={}){\n  if(ART.drawFood(x,y,type,r,rot,opt)) return;\n  const c=ctx;");

const dp = "function drawPawLayer(){\n  const p=Game.paw;";
must(t.split(dp).length - 1 === 1, "drawPawLayer 首行不唯一");
t = t.replace(dp, "function drawPawLayer(){\n  if(ART.catOk && ART.on && ART.catImg && ART.catImg.ok) return;  /* 位图猫自带伸爪 */\n  const p=Game.paw;");

fs.writeFileSync(F, t, "utf8");
console.log("ok ART 已接入 game.js");
