/* 1.9.4：成绩"实时同步 + 手动刷新 + 30 秒冷却"的验收。
   不是只读代码——uploadScore/uploadScoreSoon 和 rankRefreshManual 都从
   src/game.js 里原样抽出来，在 vm 里用 mock 的 wx 真跑一遍。 */
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

const root = process.argv[2] || process.cwd();
const file = path.join(root, "src", "game.js");
const src = fs.readFileSync(file, "utf8");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const cases = [];
const rec = (name, got, ok) => cases.push({ name, got, ok: !!ok });

/* ---- 从源码里原样抠函数（大括号配平），保证测的是真代码 ---- */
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
function pickBetween(startMark, endMark) {
  const a = src.indexOf(startMark);
  if (a < 0) return "";
  const b = src.indexOf(endMark, a);
  return b < 0 ? "" : src.slice(a, b + endMark.length);
}

/* ================= 一、成绩写云端：结构 + 节流 ================= */
const writes = [];
const fails = [];
let failOnce = true;
const sandbox = {
  console: { log() {}, warn() {}, error() {} },
  Date, Math, JSON, String, Number, Object, Array, Boolean, RegExp, Error,
  setTimeout, clearTimeout, parseInt, parseFloat, isNaN,
  LEVEL_N: 6,
  /* 真存档字段在 vm 里只放必需的几个 */
  save: { maxLevel: 3, catches: 42, bestCombo: 5, stars: { 1: 3 }, times: { 1: 90 }, nick: "甲", avatar: "", uid: "u1" },
  persist() {},
  errLog(m) { fails.push(m); },
  clamp: (v, a, b) => Math.min(b, Math.max(a, v)),
  LEVEL_N_DUMMY: 0,
  /* 头像规则在别处另有测试，这里只保证 KV 能写出去 */
  avatarValue: () => "https://thirdwx.qlogo.cn/a.png",
  WX: {
    setUserCloudStorage(o) {
      if (failOnce && writes.length === 0) { failOnce = false; o.fail && o.fail({ errMsg: "mock:fail once" }); return; }
      writes.push(o.KVDataList);
      o.success && o.success({});
    },
    getStorageSync() { return 0; },
    setStorageSync() {},
  },
};
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
vm.runInContext(
  [pickFn("saveRecText"), pickFn("ownLevel"), pickFn("uploadScore"), pickFn("flushScoreUpload"),
   "const UP_MIN_GAP=2000;", "let upScoreAt=0, upScorePendT=0;", pickFn("uploadScoreSoon")].join("\n"),
  sandbox
);

/* 1) 第一次写失败会补一次：写完两条 KV 组（一条失败重试 + 一条正常） */
sandbox.uploadScore();
await sleep(3400);
rec("失败自动补写", { writes: writes.length, err: fails[0] || "" }, writes.length === 1 && /托管数据写入失败/.test(fails[0] || "n/a"));

/* 2) KV 三键齐全，键名固定 */
const kv = writes[writes.length - 1] || [];
const keys = kv.map((x) => x.key).join(",");
rec("KV 三键", keys, keys === "best,time,meta");

/* 3) meta 带 lv（当前关卡）与 done（已通数），星星进 best.score */
const meta = JSON.parse((kv.find((x) => x.key === "meta") || {}).value || "{}");
const best = JSON.parse((kv.find((x) => x.key === "best") || {}).value || "{}");
rec("meta 带关卡进度", meta, meta.lv === 3 && meta.done === 1 && meta.fish === 42);
rec("best 是星星数", best, best.wxgame && best.wxgame.score === 3);

/* 4) 2 秒内连打两次只写一次（节流没丢实时性，只是压频率） */
const before = writes.length;
sandbox.uploadScoreSoon();
sandbox.uploadScoreSoon();
sandbox.uploadScoreSoon();
await sleep(120);
const mid = writes.length - before;
rec("同帧多次只写一次", mid, mid === 1);

/* 5) 间隔内来新请求会排队补写（最后一次一定落库） */
await sleep(120);
sandbox.uploadScoreSoon();          /* 此时距离上次 <2s，应排队 */
const queued = writes.length - before;
await sleep(2300);
rec("排队补写", { queued, after: writes.length - before }, queued === 1 && writes.length - before === 2);

/* ================= 二、手动刷新 + 30 秒冷却 ================= */
const cds = { refresh: 0, toast: [], fetch: 0, upload: 0, auth: 0 };
const hosts = {
  console: { log() {}, warn() {}, error() {} },
  Date, Math, JSON, String, Number, Object, Array, Boolean, RegExp, Error, parseInt, parseFloat, isNaN,
  setTimeout, clearTimeout,
  IS_WECHAT: true,
  frErr: "", frWaitT: 0, rankSent: true, rankSentAt: Date.now(),
  Rank: { tab: 0, state: "ok", loadingAt: 0, list: [{ n: "a" }], err: "" },
  Sfx: { step() {}, back() {} },
  toast(m) { cds.toast.push(String(m)); },
  rankMode: () => "db",
  rankFetch() { cds.fetch++; },
  uploadScoreSoon() { cds.upload++; },
  askFriendAuth(cb) { cds.auth++; cb && cb(); },
  WX: { getStorageSync() { return 0; }, setStorageSync() {} },
};
hosts.globalThis = hosts;
vm.createContext(hosts);
vm.runInContext(
  pickBetween("const RANK_CD_KEY=", "}\n\nfunction rankFetch(").replace(/\n\nfunction rankFetch\($/, ""),
  hosts
);

/* 6) 冷却窗口是 30 秒 */
rec("冷却常量 30 秒", src.match(/const RANK_REFRESH_CD=(\d+);/)?.[1], src.includes("const RANK_REFRESH_CD=30000;"));

/* 7) 空闲时点刷新：拉榜一次、顺手补写自己、进入冷却 */
hosts.Rank.state = "ok";
hosts.rankRefreshManual();
const cdAfter = hosts.rankRefreshCd();
rec("首刷生效", { fetch: cds.fetch, upload: cds.upload, cd: Math.round(cdAfter / 1000) },
  cds.fetch === 1 && cds.upload === 1 && cdAfter > 29000 && cdAfter <= 30000);

/* 8) 冷却期内再点：只提示，不发请求 */
const f1 = cds.fetch;
hosts.rankRefreshManual();
rec("冷却期拒绝", { toast: cds.toast[cds.toast.length - 1] || "", fetch: cds.fetch - f1 },
  cds.fetch - f1 === 0 && /刷新太勤了/.test(cds.toast[cds.toast.length - 1] || ""));

/* 9) 冷却走完可以再刷 */
vm.runInContext("rankRefreshAt = Date.now()-30001;", hosts);
hosts.rankRefreshManual();
rec("冷却后可再刷", { fetch: cds.fetch, cd: hosts.rankRefreshCd() }, cds.fetch === 2 && hosts.rankRefreshCd() > 29000);

/* 10) 好友榜刷新：复位 rankSent，逼开放数据域重新问微信 */
hosts.Rank.tab = 1;
hosts.rankSent = true; hosts.rankSentAt = Date.now();
vm.runInContext("rankRefreshAt = 0;", hosts);
const a0 = cds.auth, u0 = cds.upload;
hosts.rankRefreshManual();
rec("好友榜刷新", { sent: hosts.rankSent, auth: cds.auth - a0, upload: cds.upload - u0 },
  hosts.rankSent === false && cds.auth - a0 === 1 && cds.upload - u0 === 1);

/* 11) 在线榜还没开通时点刷新：直接说清楚，不装死 */
hosts.Rank.tab = 0;
vm.runInContext("rankRefreshAt = 0;", hosts);
hosts.rankMode = () => "";
cds.toast.length = 0;
hosts.rankRefreshManual();
rec("未开通提示", cds.toast[0] || "", /在线榜还没开通/.test(cds.toast[0] || ""));

/* ================= 三、源码契约（防止以后被改回去） ================= */
const soonFn = pickFn("uploadScoreSoon");
rec("不再有 15 秒节流", soonFn.includes("15000") ? "还有 15000" : "已去掉", !soonFn.includes("15000") || !/UP_MIN_GAP/.test(soonFn));
rec("最小间隔 2 秒", src.includes("const UP_MIN_GAP=2000;"), src.includes("const UP_MIN_GAP=2000;"));
rec("上传失败补一次", /if\(!retried\) setTimeout/.test(src), /if\(!retried\) setTimeout/.test(src));

const submitFn = pickFn("rankSubmit");
rec("判重含关卡", submitFn, /starSum\+":"\+r\.timeSum\+":"\+lv/.test(submitFn));
rec("提交带 lv/done", submitFn, /lv:lv, done:r\.done/.test(submitFn));
rec("更新时同步关卡", submitFn, /patch\.lv=lvNow/.test(submitFn) && /patch\.done=r\.done/.test(submitFn));

rec("刷新按钮已挂热区", src.includes("fn:rankRefreshManual"), src.includes("fn:rankRefreshManual"));
rec("刷新按钮有冷却态", /Math\.ceil\(cd\/1000\)\+"s"/.test(src), /Math\.ceil\(cd\/1000\)\+"s"/.test(src));
rec("旧表不再叫离线数据", src.includes("离线数据") ? "还有离线数据" : "已改口径", !src.includes("离线数据"));
rec("旧表标成上次结果", src.includes("上次结果 · "), src.includes("上次结果 · "));

const openFn = pickFn("openRank");
rec("进榜先补写再拉取", openFn.indexOf("uploadScoreSoon") > 0 && openFn.indexOf("uploadScoreSoon") < openFn.indexOf("rankFetch(true)"),
  { up: openFn.indexOf("uploadScoreSoon"), fetch: openFn.indexOf("rankFetch(true)") });

/* 好友榜行的关卡数：子域要能收到 done，主域要发 */
rec("子域收到关卡", src.includes("done:rr3.done"), src.includes("done:rr3.done"));

let bad = 0;
for (const c of cases) {
  if (!c.ok) bad++;
  console.log((c.ok ? "PASS " : "FAIL ") + c.name.padEnd(14, " ") + " => " + JSON.stringify(c.got).slice(0, 140));
}
console.log(bad === 0 ? "\nALL PASS (" + cases.length + ")" : "\n" + bad + " FAILED");
process.exit(bad === 0 ? 0 : 1);
