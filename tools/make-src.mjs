/* 一次性迁移脚本：把旧的微信单端 game.js 转成三端共用的 src/game.js
   之后日常只改 src/game.js，再跑 node build.mjs 生成三端包。
   用法：node tools/make-src.mjs
*/
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const legacy = readFileSync(join(ROOT, "wechat-minigame", "game.js"), "utf8");
const adapter = readFileSync(join(ROOT, "src", "adapter-head.js"), "utf8");

let src = legacy;

function sub(from, to, label) {
  if (!src.includes(from)) throw new Error("未找到待替换片段：" + label);
  src = src.split(from).join(to);
}

/* 1. 旧的三行平台探测 → 统一适配层 */
sub(
`const WX = (typeof wx !== "undefined") ? wx : null;
const SYS = WX ? WX.getSystemInfoSync() : { windowWidth: 375, windowHeight: 812, pixelRatio: 2 };
const cv = WX ? WX.createCanvas() : canvas;`,
adapter.trimEnd(),
"平台探测头");

/* 2. 画布可能为空时不要直接崩 */
sub(`let ctx = cv.getContext("2d");`, `let ctx = cv ? cv.getContext("2d") : null;`, "ctx");

/* 3. setTransform 在部分 canvas 实现里没有 */
sub(`  ctx.setTransform(DPR,0,0,DPR,0,0);`,
    `  if(ctx.setTransform) ctx.setTransform(DPR,0,0,DPR,0,0); else ctx.scale(DPR,DPR);`,
    "setTransform");

/* 4. 主循环用 RAF 包一层 */
sub(`    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);`,
`    RAF(frame);
  }
  RAF(frame);`, "RAF");

/* 5. 文案按平台区分，不再写死微信 */
sub(`ctx.fillText("排行榜要在微信里打开",x+w/2,y+h/2-10);`,
    `ctx.fillText(IS_ALIPAY?"本端暂不支持好友榜":(IS_DOUYIN?"排行榜要在抖音里打开":"排行榜要在微信里打开"),x+w/2,y+h/2-10);`,
    "排行榜文案");
sub(`else toast("微信里才能分享");`, `else if(!WX) toast("用右上角菜单分享"); else toast("用右上角菜单分享");`, "分享兜底文案");

/* 6. 支付宝的本地音频路径要带前导斜杠 */
sub(`a.src="audio/"+name+".mp3";`, `a.src=(IS_ALIPAY?"/":"")+"audio/"+name+".mp3";`, "语音路径");

/* 7. 文件头注释改一下 */
sub(`   不许抢我的鱼 · 水面抢鱼  —— 微信小游戏版`,
    `   不许抢我的鱼 · 水面抢鱼  —— 三端源码（微信 / 抖音 / 支付宝）`, "文件头");

writeFileSync(join(ROOT, "src", "game.js"), src, "utf8");
console.log("已生成 src/game.js：" + src.length + " 字节，" + src.split("\n").length + " 行");
