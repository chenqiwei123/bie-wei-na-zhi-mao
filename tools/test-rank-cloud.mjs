/* 在本地把云函数真实跑一遍：用 vm 注入一个 mock 的 wx-server-sdk，
   验证 ping / list / submit 三条路径的返回结构，以及数据库抛错时不会崩进程。
   这不是"看代码没问题"，是真执行 index.js。 */
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

const root = process.argv[2] || process.cwd();
const file = path.join(root, "wechat-minigame", "cloudfunctions", "rank", "index.js");
const src = fs.readFileSync(file, "utf8");

/* ---- mock 数据库 ---- */
const users = { u1: "甲", u2: "乙", u3: "丙" };
let rows = [
  { _id: "a", openid: "u1", uid: "u1", name: "甲", star: 9, sec: 600, score: 40, fish: 40, combo: 3, at: 1 },
  { _id: "b", openid: "u2", uid: "u2", name: "乙", star: 9, sec: 300, score: 20, fish: 20, combo: 2, at: 2 },
  { _id: "c", openid: "u3", uid: "u3", name: "丙", star: 2, sec: 0, score: 6, fish: 6, combo: 0, at: 3 },
];
let failMode = false;
let openid = "u1";
let sleepMs = 0;                       /* 模拟一次数据库往返的耗时 */
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const gt = (v) => ({ __op: "gt", v, and: (o) => ({ __op: "and", parts: [{ __op: "gt", v }, o] }) });
const lt = (v) => ({ __op: "lt", v });

function hit(row, filter) {
  return Object.keys(filter).every((k) => {
    const want = filter[k];
    const got = row[k];
    if (want && want.__op === "gt") return (got || 0) > want.v;
    if (want && want.__op === "lt") return (got || 0) < want.v;
    if (want && want.__op === "and") {
      return want.parts.every((p) => (p.__op === "gt" ? (got || 0) > p.v : (got || 0) < p.v));
    }
    return got === want;
  });
}

function collection(data) {
  const q = { filter: null, order: null, lim: 1000 };
  const api = {
    where(f) { q.filter = f; return api; },
    orderBy(f, d) { q.order = { f, d }; return api; },
    field() { return api; },
    limit(n) { q.lim = n; return api; },
    async get() {
      if (sleepMs) await sleep(sleepMs);
      if (failMode) throw new Error("DATABASE_COLLECTION_NOT_EXIST");
      let r = data.slice();
      if (q.filter) r = r.filter((x) => hit(x, q.filter));
      if (q.order) r.sort((a, b) => (q.order.d === "desc" ? (b[q.order.f] || 0) - (a[q.order.f] || 0) : (a[q.order.f] || 0) - (b[q.order.f] || 0)));
      return { data: r.slice(0, q.lim) };
    },
    async count() {
      if (sleepMs) await sleep(sleepMs);
      if (failMode) throw new Error("DATABASE_COLLECTION_NOT_EXIST");
      let r = data.slice();
      if (q.filter) r = r.filter((x) => hit(x, q.filter));
      return { total: r.length };
    },
    doc(id) {
      return {
        async update({ data: patch }) {
          const i = data.findIndex((x) => x._id === id);
          if (i < 0) throw new Error("doc not found");
          Object.assign(data[i], patch);
          return { stats: { updated: 1 } };
        },
      };
    },
    async add({ data: d }) {
      const id = "n" + (data.length + 1);
      data.push({ _id: id, ...d });
      return { _id: id };
    },
  };
  return api;
}

const mockCloud = {
  DYNAMIC_CURRENT_ENV: "env",
  init() {},
  database() {
    return {
      command: { gt, lt },
      collection: () => collection(rows),
      async createCollection() { throw new Error("already exists"); },
    };
  },
  getWXContext() { return { OPENID: openid }; },
  openapi: {
    security: {
      async msgSecCheck() { return { result: { suggest: "pass", label: 100 } }; },
      async imgSecCheck() { return {}; },
    },
  },
  async downloadFile() { return { fileContent: Buffer.from("x") }; },
};

const leaks = [];
const ctx = {
  require: (m) => (m === "wx-server-sdk" ? mockCloud : null),
  module: { exports: {} },
  exports: {},
  console: { log() {}, error() {}, warn() {} },
  process: { on: (ev) => leaks.push(ev), env: { TZ: "Asia/Shanghai" } },
  Buffer, setTimeout, clearTimeout, Promise, Date, JSON, Math, String, Number, Boolean,
  Array, Object, Map, Set, Error, RegExp, isNaN, parseInt, parseFloat,
};
ctx.globalThis = ctx;
vm.createContext(ctx);
vm.runInContext(src, ctx);
const main = ctx.module.exports.main || ctx.exports.main;

const cases = [];
const rec = (name, got, check) => cases.push({ name, got, ok: check(got) });
const T = (c) => Object.assign({}, c);

/* 1) ping 必须立刻回，不碰库 */
rec("ping", await main({ op: "ping" }), (r) => r.ok === true && r.pong === 1);

/* 2) list 正常：排序 star↓、同星 sec↑、自己标 me */
rec("list 正常", await main({ op: "list", limit: 50 }), (r) => {
  if (!r.ok) return false;
  const st = r.list.map((x) => x.n);
  return r.list.length === 3 && st[0] === "乙" && st[1] === "甲" && st[2] === "丙"
    && r.list[0].me === false && r.list[1].me === true && r.rank === 2;
});

/* 3) list 空库：不该崩，应返回空列表 */
const bak = rows; rows = [];
rec("list 空库", await main({ op: "list", limit: 49 }), (r) => r.ok === true && Array.isArray(r.list) && r.list.length === 0);
rows = bak;

/* 4) 数据库抛错：必须走 {ok:false,msg}，而不是让进程崩 */
failMode = true;
rec("list 库报错", await main({ op: "list", limit: 48 }), (r) => r.ok === false && typeof r.msg === "string" && r.msg.length > 0);
failMode = false;

/* 5) submit 首次提交：应落一行并回 ok */
openid = "u9";
rec("submit 新玩家", await main({ op: "submit", uid: "u9", name: "丁", star: 5, sec: 200, fish: 12, combo: 1, score: 12 }),
  (r) => r.ok === true && r.star === 5);

/* 6) 进程级兜底监听已注册（防 145 code exit unexpected） */
rec("崩溃兜底已注册", leaks, (r) => r.includes("unhandledRejection") && r.includes("uncaughtException"));

/* 7) 3 秒预算：每次数据库往返按 80ms 算，list 必须远低于云函数的 3 秒超时 */
sleepMs = 80;
const t0 = Date.now();
const r7 = await main({ op: "list", limit: 47 });
const cost = Date.now() - t0;
sleepMs = 0;
rec("list 耗时", { cost: cost, ok: r7.ok, rows: (r7.list || []).length }, (r) => r.ok === true && r.cost < 1000);

let bad = 0;
for (const c of cases) {
  if (!c.ok) bad++;
  console.log((c.ok ? "PASS " : "FAIL ") + c.name.padEnd(12, " ") + " => " + JSON.stringify(c.got).slice(0, 150));
}
console.log(bad === 0 ? "\nALL PASS (" + cases.length + ")" : "\n" + bad + " FAILED");
process.exit(bad === 0 ? 0 : 1);
