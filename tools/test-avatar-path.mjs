/* 微信头像取图路径的契约测试。
   背景：主域用 wx.getImageInfo 读 thirdwx.qlogo.cn 会因为没有 downloadFile
   合法域名而 fail；开发者工具 3.18.2 把这个 fail 当 error 上报，上报钩子
   自己递归，控制台只剩 "reporter error: Maximum call stack size exceeded"。
   所以头像必须只走开放数据域共享画布，并且工程里不许再出现 console.error。
   跑法：node tools/test-avatar-path.mjs */
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const game = fs.readFileSync(path.join(root, "src/game.js"), "utf8");
const od = fs.readFileSync(path.join(root, "src/open-data/wechat.js"), "utf8");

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

let pass = 0, fail = 0;
const chk = (n, c, extra) => {
  if (c) { pass++; console.log("PASS  " + n); }
  else { fail++; console.log("FAIL  " + n + (extra !== undefined ? "  -> " + String(extra).slice(0, 200) : "")); }
};

const take = sliceFn(game, "function takeWechatAvatar(url){");
chk("takeWechatAvatar 存在", take.length > 40, take.length);
chk("takeWechatAvatar 不再调 getImageInfo", !/getImageInfo/.test(take), take);
chk("takeWechatAvatar 转交开放数据域", /grabWechatAvatar/.test(take), take);

const grab = sliceFn(game, "function grabWechatAvatar(autoPick){");
chk("grabWechatAvatar 存在", grab.length > 400, grab.length);
chk("向开放数据域要 selfavatar", /postMessage\(\{\s*type:\s*["']selfavatar["']/.test(grab));
chk("抓图尺寸避开标记点（PIECE 小于 S）", /PIECE\s*=\s*90/.test(grab) && /S\s*=\s*96/.test(grab));

chk("开放数据域实现了 selfavatar", /selfavatar/.test(od) && /grabSelfAvatar/.test(od));
chk("开放数据域用 openIdList 取自己", /openIdList/.test(od));

chk("主域不再有 console.error（会触发 reporter 递归）", !/console\.error\s*\(/.test(game),
  (game.match(/console\.error\s*\(/g) || []).length);
chk("主域不再读第三方头像域名", !/thirdwx\.qlogo\.cn/.test(game));

console.log("\n" + (fail === 0 ? "全部通过" : "有失败") + "：" + pass + " PASS / " + fail + " FAIL");
process.exit(fail === 0 ? 0 : 1);
