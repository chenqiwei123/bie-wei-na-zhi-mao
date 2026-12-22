/* 1.9.5：按成熟小游戏设计补的三块 —— 每日签到 / 结算鱼骨翻倍 / 切后台挂起。
   签到与翻倍都从 src/game.js 原样抠出来在 vm 里真跑；生命周期部分做源码断言。 */
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

const root = process.argv[2] || process.cwd();
const src = fs.readFileSync(path.join(root, "src", "game.js"), "utf8");

const cases = [];
const rec = (name, got, ok) => cases.push({ name, got, ok: !!ok });

function pickFn(name) {
  const a = src.indexOf("function " + name + "(");
  if (a < 0) return "";
  let i = src.indexOf("{", a), depth = 0;
  for (; i < src.length; i++) {
    if (src[i] === "{") depth++;
    else if (src[i] === "}") { depth--; if (!depth) return src.slice(a, i + 1); }
  }
  return "";
}

/* ================= 一、每日签到 ================= */
const sandbox = {
  console: { log() {}, warn() {}, error() {} },
  Date, Math, JSON, String, Number, Object, Array, Boolean, RegExp, Error,
  setTimeout, clearTimeout, parseInt, parseFloat, isNaN,
  save: { bones: 0, dailyDay: "", dailyStreak: 0 },
  clamp: (v, a, b) => Math.min(b, Math.max(a, v)),
  persistCalls: 0,
  persist() { sandbox.persistCalls++; },
  cloudSaveSoon() {},
  track() {},
  Game: {},
};
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
vm.runInContext([pickFn("dayKey"), pickFn("dailyGift")].join("\n"), sandbox);

const dayKey = (ts) => {
  const d = new Date(ts);
  return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate();
};
const TODAY = dayKey(Date.now());
const YDAY = dayKey(Date.now() - 86400000);
const D2 = dayKey(Date.now() - 2 * 86400000);

/* 1) 第一次进来：30 鱼骨 */
sandbox.save.dailyDay = ""; sandbox.save.dailyStreak = 0; sandbox.save.bones = 0;
let g = vm.runInContext("dailyGift()", sandbox);
rec("首次签到给 30", g, g === 30);
rec("首次签到骨头入账", sandbox.save.bones, sandbox.save.bones === 30);
rec("首次签到记今天", sandbox.save.dailyDay, sandbox.save.dailyDay === TODAY);
rec("首次连签为 1", sandbox.save.dailyStreak, sandbox.save.dailyStreak === 1);

/* 2) 同一天再来：0，不重复发 */
const b2 = sandbox.save.bones;
g = vm.runInContext("dailyGift()", sandbox);
rec("同一天再签给 0", g, g === 0);
rec("同一天不重复加骨头", sandbox.save.bones, sandbox.save.bones === b2);

/* 3) 昨天签过：连签 +1，给 35 */
sandbox.save.dailyDay = YDAY; sandbox.save.dailyStreak = 2; sandbox.save.bones = 0;
g = vm.runInContext("dailyGift()", sandbox);
rec("连签递增 +1", sandbox.save.dailyStreak, sandbox.save.dailyStreak === 3);
rec("第 3 天给 40", g, g === 40);

/* 4) 断签（前天）：清零重来 */
sandbox.save.dailyDay = D2; sandbox.save.dailyStreak = 5; sandbox.save.bones = 0;
g = vm.runInContext("dailyGift()", sandbox);
rec("断签重置为 1", sandbox.save.dailyStreak, sandbox.save.dailyStreak === 1);
rec("断签后给 30", g, g === 30);

/* 5) 第 7 天与超 7 天：都封顶 100 */
sandbox.save.dailyDay = YDAY; sandbox.save.dailyStreak = 6; sandbox.save.bones = 0;
g = vm.runInContext("dailyGift()", sandbox);
rec("第 7 天连签=7", sandbox.save.dailyStreak, sandbox.save.dailyStreak === 7);
rec("第 7 天给 100", g, g === 100);
sandbox.save.dailyDay = YDAY; sandbox.save.dailyStreak = 7; sandbox.save.bones = 0;
g = vm.runInContext("dailyGift()", sandbox);
rec("连签封顶 7", sandbox.save.dailyStreak, sandbox.save.dailyStreak === 7);
rec("封顶后仍给 100", g, g === 100);
rec("签到会 persist", sandbox.persistCalls, sandbox.persistCalls >= 5);

/* ================= 二、结算鱼骨翻倍 ================= */
const sb2 = {
  console: { log() {}, warn() {}, error() {} },
  Date, Math, JSON, String, Number, Object, Array, Boolean, RegExp, Error,
  save: { bones: 100, doubleCnt: 0 },
  Game: { level: 3, resGain: 46, resDouble: false, resDoubleAvail: true },
  toasts: [],
  toast(m) { sb2.toasts.push(m); },
  persistCalls: 0, persist() { sb2.persistCalls++; },
  cloudSoon: 0, cloudSaveSoon() { sb2.cloudSoon++; },
  up: 0, uploadScore() { sb2.up++; },
  track() {},
  Sfx: { step() {} },
  adState: "ok",
  showRewarded(cb) { cb(sb2.adState); },
};
sb2.globalThis = sb2;
vm.createContext(sb2);
vm.runInContext([pickFn("claimDouble"), "var toast=this.toast, persist=this.persist, cloudSaveSoon=this.cloudSaveSoon, uploadScore=this.uploadScore;"].join("\n"), sb2);

/* 6) 正常领取 */
vm.runInContext("claimDouble()", sb2);
rec("翻倍加一份鱼骨", sb2.save.bones, sb2.save.bones === 146);
rec("翻倍后可用标记关闭", sb2.Game.resDoubleAvail, sb2.Game.resDoubleAvail === false);
rec("翻倍后已领标记打开", sb2.Game.resDouble, sb2.Game.resDouble === true);
rec("翻倍计数 +1", sb2.save.doubleCnt, sb2.save.doubleCnt === 1);
rec("翻倍会落盘与同步", sb2.persistCalls >= 1 && sb2.cloudSoon >= 1, sb2.persistCalls + "/" + sb2.cloudSoon);
rec("翻倍会同步成绩", sb2.up >= 1, sb2.up);

/* 7) 重复领取被拦 */
const b3 = sb2.save.bones;
vm.runInContext("claimDouble()", sb2);
rec("重复领取不加骨头", sb2.save.bones, sb2.save.bones === b3);
rec("重复领取有提示", sb2.toasts.join("|"), /已经翻倍过/.test(sb2.toasts.join("|")));

/* 8) 看一半就退：不给 */
sb2.Game.resDouble = false; sb2.Game.resDoubleAvail = true; sb2.adState = "skip";
const b4 = sb2.save.bones;
vm.runInContext("claimDouble()", sb2);
rec("跳过广告不给翻倍", sb2.save.bones, sb2.save.bones === b4);
rec("跳过广告有提示", sb2.toasts.join("|"), /看完整条/.test(sb2.toasts.join("|")));

/* 9) 广告没出来：兜底照给 */
sb2.adState = "error";
const b5 = sb2.save.bones;
vm.runInContext("claimDouble()", sb2);
rec("广告异常仍给翻倍", sb2.save.bones, sb2.save.bones === b5 + 46);

/* 10) 没有可翻倍奖励时拒绝 */
sb2.Game.resDouble = false; sb2.Game.resDoubleAvail = false; sb2.adState = "ok";
const b6 = sb2.save.bones;
vm.runInContext("claimDouble()", sb2);
rec("无奖励时不发", sb2.save.bones, sb2.save.bones === b6);

/* ================= 三、源码层断言 ================= */
rec("结算后重置翻倍可用", true, /Game\.resDoubleAvail=true/.test(src));
rec("结算页改成四个按钮", true, /const bw=w-56, bw4=\(bw-24\)\/4;/.test(src));
rec("翻倍按钮已挂上", true, /uiBtn\("翻倍",[^)]*claimDouble/.test(src));
rec("还能领时亮红点", true, /Game\.resDoubleAvail&&!Game\.resDouble/.test(src) && /ctx\.arc\(dx,dy,4\.5/.test(src));
rec("切后台挂起关卡", true, /if\(Scene==="play"&&Game\.mode==="play"\) Game\.paused=true;/.test(src));
rec("回前台不硬清关卡暂停", true, /Scene!=="play"\) Game\.paused=false;/.test(src));
rec("启动就结算签到", true, /const dailyGain=dailyGift\(\);/.test(src));
rec("不在首页则攒着补冒", true, /Game\.pendDaily=/.test(src) && /if\(Game\.pendDaily\)\{ toast\(Game\.pendDaily/.test(src));
rec("存档默认值含签到字段", true, /dailyDay:"", dailyStreak:0, doubleCnt:0/.test(src));

const pass = cases.filter(c => c.ok).length;
const bad = cases.filter(c => !c.ok);
for (const c of bad) console.log("FAIL " + c.name + " → " + c.got);
console.log(`ALL ${pass}/${cases.length} ` + (bad.length ? "FAIL" : "PASS"));
process.exit(bad.length ? 1 : 0);
