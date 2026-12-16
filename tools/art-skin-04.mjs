/**
 * art-skin-04.mjs —— 给"没有注入过"的干净 game.js 装上 RIG 框架
 * 用法：cd <项目根> && node tools/art-skin-04.mjs
 * 幂等：已有 RIG 区块时只刷新区块内容与钩子。
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(process.cwd());
const GAME = path.join(ROOT, "src", "game.js");
const manifest = fs.readFileSync(path.join(ROOT, "src", "art", "manifest.js"), "utf8");
const rig = fs.readFileSync(path.join(ROOT, "src", "art", "rig.js"), "utf8");

let src = fs.readFileSync(GAME, "utf8");

const ANCHOR = "function drawCat(S,skinId){";
const j = src.indexOf(ANCHOR);
if (j < 0) throw new Error("找不到 drawCat 锚点");

const block = `${manifest}\n${rig}\n/* ===== RIG 区块结束 ===== */\n\n`;
const oldStart = src.indexOf("/* 由 tools/build-art.py 生成");
const oldEnd = src.indexOf("/* ===== RIG 区块结束 ===== */");
if (oldStart >= 0 && oldEnd > oldStart) {
  src = src.slice(0, oldStart) + block + src.slice(oldEnd + "/* ===== RIG 区块结束 ===== */\n\n".length);
} else {
  src = src.slice(0, j) + block + src.slice(j);
}

/* 钩子：猫 */
if (!/if\(RIG\.cat\(S\)\) return;/.test(src)) {
  src = src.replace(ANCHOR, ANCHOR + "\n  if(RIG.cat(S)) return;                     /* 位图精灵优先，未就绪回落矢量 */");
}
/* 钩子：鱼 */
if (!/if\(RIG\.food\(/.test(src)) {
  src = src.replace(
    /function drawFood\(x,y,type,r,rot,opt=\{\}\)\{/,
    "function drawFood(x,y,type,r,rot,opt={}){\n  if(RIG.food(x,y,type,r,rot,opt)) return;   /* 位图鱼优先，未就绪回落矢量 */"
  );
}
/* 钩子：矢量爪（位图猫自带伸爪） */
if (!/if\(RIG\.catReady\(\)\) return;/.test(src)) {
  src = src.replace(
    /function drawPawLayer\(\)\{/,
    "function drawPawLayer(){\n  if(RIG.catReady()) return;   /* 位图猫自带伸爪 */"
  );
}

for (const need of ["if(RIG.cat(S)) return;", "if(RIG.food(", "if(RIG.catReady()) return;"]) {
  if (!src.includes(need)) throw new Error("钩子缺失: " + need);
}

fs.writeFileSync(GAME, src, "utf8");
console.log("RIG 已注入 ·", src.length, "B");
