/**
 * art-skin-03.mjs —— 用新的 RIG 框架替换旧的 ART 注入块
 *
 * 做的事：
 *   1) 把 game.js 里 "/* 由 tools/build-art.py 生成" 到 "function drawCat(S,skinId){" 之间的旧注入块
 *      整段替换成 src/art/manifest.js + src/art/rig.js；
 *   2) 把三个钩子换成 RIG 版本；
 *   3) 幂等：重复执行结果一致。
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(process.cwd());
const GAME = path.join(ROOT, "src", "game.js");
const manifest = fs.readFileSync(path.join(ROOT, "src", "art", "manifest.js"), "utf8");
const rig = fs.readFileSync(path.join(ROOT, "src", "art", "rig.js"), "utf8");

let src = fs.readFileSync(GAME, "utf8");

const START = "/* 由 tools/build-art.py 生成";
const ANCHOR = "function drawCat(S,skinId){";

const i = src.indexOf(START);
const j = src.indexOf(ANCHOR);
if (i < 0 || j < 0 || j < i) throw new Error("找不到注入区块的起止标记");

const block = `${manifest}\n${rig}\n/* ===== RIG 区块结束 ===== */\n\n`;
src = src.slice(0, i) + block + src.slice(j);

/* 钩子一：猫 */
src = src.replace(
  /\n\s*if\(ART\.drawCat\(S,skinId\)\) return;[^\n]*/,
  "\n  if(RIG.cat(S)) return;                     /* 位图精灵优先，未就绪回落矢量 */"
);
/* 钩子二：鱼 */
src = src.replace(
  /\n\s*if\(ART\.drawFood\(x,y,type,r,rot,opt\)\) return;/,
  "\n  if(RIG.food(x,y,type,r,rot,opt)) return;   /* 位图鱼优先，未就绪回落矢量 */"
);
/* 钩子三：矢量爪（位图猫自带伸爪） */
src = src.replace(
  /\n\s*if\(ART\.catOk[^\n]*\n/,
  "\n  if(RIG.catReady()) return;\n"
);

if (src.includes("ART.")) throw new Error("仍有 ART. 残留，检查钩子替换");

fs.writeFileSync(GAME, src, "utf8");
console.log("game.js 已切换到 RIG 框架 ·", src.length, "B");
