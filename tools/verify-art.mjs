/* 图集加载专项验证：模拟三种宿主的"造图片"能力，确认 RIG 一定能拿到位图
   用法：node tools/verify-art.mjs
   场景：
     A 小游戏新版：宿主 wx.createImage 有，屏幕画布没有 createImage，没有全局 Image
     B 小游戏旧版：只有 canvas.createImage
     C 网页：只有全局 Image
   期望：A/B/C 都 catReady===true 且真的走 drawImage；D（什么都没有）不崩、回落矢量
*/
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import vm from "node:vm";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const code = readFileSync(join(ROOT, "src", "game.js"), "utf8");

let now = 1_700_000_000_000;
class FakeDate extends Date {
  constructor(...a) { if (a.length) super(...a); else super(now); }
  static now() { return now; }
}

function makeCtx(counter) {
  const t = {};
  return new Proxy(t, {
    get(o, p) {
      if (p in o) return o[p];
      if (p === "measureText") return (s) => ({ width: String(s).length * 6 });
      if (p === "createLinearGradient" || p === "createRadialGradient") return () => ({ addColorStop() {} });
      if (p === "drawImage") return (img, ...rest) => { counter.draw++; counter.last = img; };
      if (p === "getImageData") return () => ({ data: new Uint8ClampedArray(4) });
      return () => {};
    },
    set(o, p, v) { o[p] = v; return true; }
  });
}

function run(mode) {
  const counter = { draw: 0, last: null, loads: 0, errs: 0 };
  const queue = [];
  const ctx = makeCtx(counter);
  const canvas = { width: 0, height: 0, getContext: () => ctx, addEventListener() {} };

  /* 图片桩：尺寸按图集名给，好让 mkImg 的尺寸自检通过 */
  const sizes = { cat: [1024, 1024], fish: [1024, 128] };
  function fakeImage() {
    const im = { __img: true, width: 0, height: 0 };
    let srcVal = "";
    Object.defineProperty(im, "naturalWidth", { get: () => im.width });
    Object.defineProperty(im, "naturalHeight", { get: () => im.height });
    Object.defineProperty(im, "src", {
      get: () => srcVal,
      set(v) {
        srcVal = v;
        const key = /cat-atlas/.test(v) ? "cat" : /fish-atlas/.test(v) ? "fish" : null;
        if (!key) { counter.errs++; if (im.onerror) im.onerror(); return; }
        im.width = sizes[key][0]; im.height = sizes[key][1];
        counter.loads++;
        /* 同帧回调，模拟缓存命中 */
        if (im.onload) im.onload();
      }
    });
    return im;
  }

  if (mode === "wxNew") { /* 宿主有 createImage，画布没有 */ }
  if (mode === "wxOld") canvas.createImage = fakeImage;
  if (mode === "web") { /* 只有全局 Image */ }
  if (mode === "none") { /* 什么都没有 */ }

  const host = {
    createCanvas: () => canvas,
    getSystemInfoSync: () => ({ windowWidth: 375, windowHeight: 812, pixelRatio: 2, platform: "devtools" }),
    onTouchStart() {},
    getStorageSync() { return undefined; },
    setStorageSync() {},
    createInnerAudioContext() { return { play() {}, pause() {}, stop() {}, destroy() {}, onEnded() {}, onError() {}, onCanplay() {} }; },
    shareAppMessage() {}
  };
  if (mode === "wxNew") host.createImage = fakeImage;

  const sandbox = {
    console: { log() {}, warn() {}, error: () => {} },
    Date: FakeDate,
    requestAnimationFrame(cb) { queue.push(cb); return queue.length; },
    setTimeout(cb) { queue.push(cb); return 0; },
    clearTimeout() {},
    wx: host, tt: undefined, my: undefined
  };
  if (mode === "web") sandbox.Image = fakeImage;
  else sandbox.Image = undefined;

  const context = vm.createContext(sandbox);
  vm.runInContext(code, context, { filename: "game.js" });

  for (let i = 0; i < 90; i++) {
    const cb = queue.shift();
    if (!cb) break;
    now += 16;
    cb(now);
  }

  const RIG = sandbox.RIG;
  const ready = !!(RIG && RIG.catReady && RIG.catReady());
  const fishReady = !!(RIG && RIG.food && RIG.food(10, 10, "fish", 20, 0, {}));
  return { mode, ready, fishReady, drawCalls: counter.draw, loads: counter.loads, usedAtlas: !!(counter.last && counter.last.__img) };
}

const results = ["wxNew", "wxOld", "web", "none"].map(run);
const expectReady = { wxNew: true, wxOld: true, web: true, none: false };
const bad = results.filter((r) => r.ready !== expectReady[r.mode]);
console.log(JSON.stringify({ results, ok: bad.length === 0, bad: bad.map((b) => b.mode) }, null, 2));
process.exit(bad.length ? 1 : 0);
