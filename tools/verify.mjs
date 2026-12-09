/* 三端冒烟验证：用假宿主在 node vm 里跑 src/game.js
   用法：node tools/verify.mjs wx|tt|my
   校验点：启动不报错、跑 120 帧不报错、点击不报错、调到了画布/触摸/缓存 API
*/
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import vm from "node:vm";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const code = readFileSync(join(ROOT, "src", "game.js"), "utf8");
const platform = process.argv[2] || "my";

let now = 1_700_000_000_000;
class FakeDate extends Date {
  constructor(...a) { if (a.length) super(...a); else super(now); }
  static now() { return now; }
}

function makeCtx() {
  const t = {};
  return new Proxy(t, {
    get(o, p) {
      if (p in o) return o[p];
      if (p === "measureText") return (s) => ({ width: String(s).length * 6 });
      if (p === "createLinearGradient" || p === "createRadialGradient")
        return () => ({ addColorStop() {} });
      if (p === "createPattern") return () => ({});
      if (p === "getImageData") return () => ({ data: new Uint8ClampedArray(4) });
      if (p === "createImageData") return () => ({ data: new Uint8ClampedArray(4) });
      return () => {};
    },
    set(o, p, v) { o[p] = v; return true; }
  });
}

const canvasStub = { width: 0, height: 0, getContext: () => makeCtx(), addEventListener() {} };

const calls = { createCanvas: 0, touchStart: 0, storageShape: [], audio: 0, share: 0 };
let touchCb = null;
const store = new Map();

const mkAudio = () => ({
  src: "", volume: 1, loop: false, autoplay: false,
  play() { calls.audio++; }, pause() {}, stop() {}, seek() {}, destroy() {},
  onEnded() {}, onError() {}, onCanplay() {}, offEnded() {}, offError() {}
});

function makeHost() {
  const base = {
    createCanvas() { calls.createCanvas++; return canvasStub; },
    getSystemInfoSync() { return { windowWidth: 375, windowHeight: 812, pixelRatio: 2, platform: platform === "my" ? "alipay" : "devtools" }; },
    onTouchStart(cb) { calls.touchStart++; touchCb = cb; },
    getStorageSync(a) { calls.storageShape.push(["get", typeof a]); return undefined; },
    setStorageSync(a, b) { calls.storageShape.push(["set", typeof a, b === undefined ? "-" : "v"]); },
    createInnerAudioContext() { return mkAudio(); },
    shareAppMessage() { calls.share++; }
  };
  if (platform === "my") {
    // 支付宝：对象入参 + {data} 出参
    return {
      ...base,
      getStorageSync(o) { calls.storageShape.push(["get", "object", o && o.key]); return { data: store.get(o && o.key) }; },
      setStorageSync(o) { calls.storageShape.push(["set", "object", o && o.key]); store.set(o.key, o.data); },
      onTouchStart(cb) { calls.touchStart++; touchCb = cb; }
    };
  }
  if (platform === "tt") {
    return { ...base, getStorageSync(k) { calls.storageShape.push(["get", "string", k]); return store.get(k); }, setStorageSync(k, v) { calls.storageShape.push(["set", "string", k]); store.set(k, v); } };
  }
  return { ...base, getStorageSync(k) { calls.storageShape.push(["get", "string", k]); return store.get(k); }, setStorageSync(k, v) { calls.storageShape.push(["set", "string", k]); store.set(k, v); } };
}

const queue = [];
const sandbox = {
  console: { log() {}, warn() {}, error: (...a) => console.error(...a) },
  Date: FakeDate,
  requestAnimationFrame(cb) { queue.push(cb); return queue.length; },
  setTimeout(cb) { queue.push(cb); return 0; },
  clearTimeout() {},
  wx: undefined, tt: undefined, my: undefined
};
const host = makeHost();
const name = platform === "my" ? "my" : platform === "tt" ? "tt" : "wx";
sandbox[name] = host;

const ctxObj = vm.createContext(sandbox);
vm.runInContext(code, ctxObj, { filename: "game.js" });

let frames = 0;
for (let i = 0; i < 120; i++) {
  const cb = queue.shift();
  if (!cb) break;
  now += 16;
  cb(now);
  frames++;
}

// 点几下屏幕（含教学步骤、首页按钮附近）
for (let i = 0; i < 30; i++) {
  if (touchCb) touchCb({ touches: [{ clientX: 187, clientY: 420 }] });
  const cb = queue.shift();
  if (cb) { now += 16; cb(now); frames++; }
}

const errs = [];
if (calls.createCanvas !== 1) errs.push("createCanvas 调用次数=" + calls.createCanvas);
if (calls.touchStart !== 1) errs.push("onTouchStart 调用次数=" + calls.touchStart);
if (!calls.storageShape.some((s) => s[0] === "get")) errs.push("未读取存档");
if (platform === "my" && !calls.storageShape.some((s) => s[0] === "get" && s[1] === "object")) errs.push("支付宝存档未用对象入参");
if (!frames) errs.push("一帧都没跑起来");

console.log(JSON.stringify({
  platform, frames,
  canvas: calls.createCanvas, touch: calls.touchStart, audio: calls.audio,
  storage: calls.storageShape.slice(0, 4),
  ok: errs.length === 0,
  errors: errs
}, null, 2));

process.exit(errs.length ? 1 : 0);
