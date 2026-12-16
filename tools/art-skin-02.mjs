/* art-skin-02：刷新已注入的 ART 区块（改了 data/runtime 后重放） */
import fs from "fs";
const F = "src/game.js";
let t = fs.readFileSync(F, "utf8");
const data = fs.readFileSync("src/art/atlas-data.js", "utf8");
const rt = fs.readFileSync("src/art/runtime.js", "utf8");
const S = t.indexOf("/* 由 tools/build-art.py 生成");
const E = t.indexOf("function drawCat(S,skinId){");
if (S < 0 || E < 0) { console.error("未找到注入区块，先跑 art-skin-01"); process.exit(1); }
t = t.slice(0, S) + data + "\n" + rt + "\n\n" + t.slice(E);
fs.writeFileSync(F, t, "utf8");
console.log("ok ART 区块已刷新");
