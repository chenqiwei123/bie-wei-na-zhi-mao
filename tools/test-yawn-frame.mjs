/* 打哈欠契约（1.9.3）
   目标：打哈欠必须是图集自带的 yawn 帧，代码里不许再另画一张嘴、
   不许叠转头/抬头表演、不许出声。图集尺寸与 unit 必须同步，否则猫会忽大忽小。 */
import fs from "node:fs";
import path from "node:path";
import url from "node:url";

const ROOT = path.dirname(path.dirname(url.fileURLToPath(import.meta.url)));
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const game = read("src/game.js");
const atlas = JSON.parse(read("src/art/cat-atlas.json"));
const manifest = read("src/art/manifest.js");

let pass = 0, fail = 0;
const ok = (cond, name) => { if (cond) { pass++; console.log("PASS  " + name); } else { fail++; console.log("FAIL  " + name); } };

const fr = atlas.frames;
ok(!!fr.yawn, "图集里有 yawn 帧");
ok(fr.yawn && fr.yawn.w > 0 && fr.yawn.h > 0, "yawn 帧有有效尺寸");
const ratio = fr.yawn.h / fr.idle.h;
ok(Math.abs(ratio - 1) <= 0.05, `yawn 与 idle 帧高一致（${fr.yawn.h}/${fr.idle.h}=${ratio.toFixed(3)}）`);
ok(atlas.meta.size[0] === 1024 && atlas.meta.size[1] === 1024, `图集 1024x1024（实际 ${atlas.meta.size.join("x")}）`);

const unitManifest = /"cat":\{"atlas":"cat-atlas\.png","size":\[1024,1024\],"cols":18,"unit":([0-9.]+)\}/.exec(manifest);
ok(!!unitManifest, "manifest 里有 cat.unit");
const unitVal = unitManifest ? Number(unitManifest[1]) : 0;
ok(Math.abs(unitVal - 203 / atlas.meta.scaleRef) < 0.001, `unit 与 scaleRef 对齐（${unitVal} ≈ 203/${atlas.meta.scaleRef}）`);

/* 内联 ART_DATA 必须与 manifest 同步，否则产物里 yawn 帧坐标缺失、回退成 idle */
const inlineStr = /var ART_DATA=(\{.*?\});\n/.exec(game);
ok(!!inlineStr, "src/game.js 有内联 ART_DATA");
if (inlineStr) {
  const inline = JSON.parse(inlineStr[1]);
  const inFrames = Object.keys(inline.frames.cat).sort().join(",");
  const mfFrames = Object.keys(fr).sort().join(",");
  ok(inFrames === mfFrames, "内联 ART_DATA 帧集合与图集一致");
  ok(inline.frames.cat.yawn && inline.frames.cat.yawn.x === fr.yawn.x, "内联 ART_DATA 含 yawn 坐标");
  ok(inline.characters.cat.unit === unitVal, "内联 unit 与 manifest 一致");
}

/* actPose：打哈欠要落到 yawn 帧，且不给转头（帧本身已仰头） */
const actStart = game.indexOf("function actPose(");
const actEnd = game.indexOf("function homeActPose(");
const actSrc = game.slice(actStart, actEnd > actStart ? actEnd : actStart + 4000);
const yawnBranch = /id==="yawn"\)\{([\s\S]*?)\}else if/.exec(actSrc);
ok(!!yawnBranch, "actPose 有 yawn 分支");
if (yawnBranch) {
  const b = yawnBranch[1];
  ok(/pose\s*=\s*"yawn"/.test(b), "yawn 分支切换到 yawn 帧");
  const tiltSet = /tilt\s*=\s*(-?[0-9.]+)/.exec(b);
  ok(!tiltSet || Number(tiltSet[1]) === 0, "yawn 分支的转头量只能是 0（帧自带仰头，且要清掉上一动作的残留）");
  ok(Math.abs((/sy\s*=\s*([0-9.]+)/.exec(b) || [, 1])[1] - 1) < 0.05, "yawn 分支只留极小呼吸，不做夸张形变");
}

/* 代码里不许再另画嘴 */
ok(game.indexOf("#7A2A22") === -1, "全文件不再出现手画口腔的深红色（#7A2A22）");
const mouthStart = game.indexOf("function drawActMouthAt(");
const mouthEnd = game.indexOf("function drawHomeActMouth(");
const mouthSrc = game.slice(mouthStart, mouthEnd);
ok(/if\(id!=="lick"\)\s*return/.test(mouthSrc), "drawActMouthAt 只处理舔爪");
ok(mouthSrc.indexOf("yawn") === -1, "drawActMouthAt 不含 yawn 分支");
ok(!/fillText\("z"/.test(mouthSrc), "不再冒 z 气泡");

const homeMouth = game.slice(mouthEnd, mouthEnd + 420);
ok(/a\.id!=="lick"/.test(homeMouth) && homeMouth.indexOf("yawn") === -1, "首页嘴部钩子只处理舔爪");

/* 试演台的瞬时特效也不许给打哈欠画嘴 */
const perkStart = game.indexOf("function drawPerk(");
const perkSrc = game.slice(perkStart, perkStart + 1200);
ok(perkSrc.indexOf('p.id==="yawn"') === -1, "drawPerk 不再给打哈欠画嘴");

/* 音效：打哈欠不出声 */
const voiceStart = game.indexOf("const CatVoice");
const voiceSrc = game.slice(voiceStart, voiceStart + 6000);
ok(voiceSrc.indexOf("yawn") === -1, "CatVoice 没有打哈欠音效");
const perkPlay = game.slice(game.indexOf("function playPerk("), game.indexOf("function updatePerk("));
ok(!/yawn[\s\S]{0,80}Sfx\./.test(perkPlay), "playPerk 不为打哈欠播音效");

/* 产物侧：构建后的 game.js 必须带 yawn 帧坐标 */
const builtPath = path.join(ROOT, "wechat-minigame/game.js");
if (fs.existsSync(builtPath)) {
  const built = fs.readFileSync(builtPath, "utf8");
  ok(built.indexOf('"yawn":{"x":' + fr.yawn.x) !== -1, "构建产物含 yawn 帧坐标（需重新 build）");
  ok(built.indexOf("#7A2A22") === -1, "构建产物里没有手画口腔色");
} else {
  ok(false, "构建产物存在");
}

/* 绘制几何：切帧时猫的显示高度与脚底不能跳，否则打哈欠会"蹦一下" */
const unit = unitVal;
const dst = (f) => ({ w: f.w * unit, h: f.h * unit, bottom: (f.h - f.gy) * unit });
const di = dst(fr.idle), dy = dst(fr.yawn);
ok(Math.abs(di.h - dy.h) <= 0.5, `idle/yawn 显示高度一致（${di.h.toFixed(1)} vs ${dy.h.toFixed(1)}）`);
ok(Math.abs(di.bottom - dy.bottom) <= 2, `idle/yawn 脚底对齐（差 ${Math.abs(di.bottom - dy.bottom).toFixed(2)}）`);
ok(dy.w > di.w * 0.8 && dy.w < di.w * 1.2, `yawn 显示宽度与 idle 同量级（${di.w.toFixed(0)} vs ${dy.w.toFixed(0)}）`);

console.log(`\n全部通过：${pass} PASS / ${fail} FAIL`);
process.exit(fail ? 1 : 0);
