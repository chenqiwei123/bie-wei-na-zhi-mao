#!/usr/bin/env node
/* 《不许抢我的鱼》全服排行榜后端（单文件，零依赖，Node 18+）
 *
 * 用途：给抖音 / 支付宝小游戏和网页版提供全服榜（微信端用云开发，不需要这个）。
 *
 * 启动：
 *   node server/rank-api.mjs 8787                 # 本地调试
 *   RANK_KEY=your-secret node server/rank-api.mjs 8787   # 线上建议带密钥
 *   RANK_DATA=/var/data/scores.json ...           # 自定义数据文件位置
 *
 * 接口：
 *   GET  /health                     健康检查
 *   GET  /rank?limit=50&uid=<uid>    拉榜单（含我的名次、我那一行的 me 标记）
 *   POST /rank                       提交成绩 {uid,name,score,star,fish,combo}
 *        同 uid 只留一行，分数更高才覆盖；带 RANK_KEY 时需请求头 x-rank-key
 *
 * 返回结构与微信云函数 rank 完全一致，客户端三种模式共用一套渲染：
 *   { ok:true, list:[{id,n,s,st,f,c,t,me}], rank:<我的名次|0>, mine:{n,s,st,c}|null }
 */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.argv[2] || process.env.PORT || 8787);
const KEY = String(process.env.RANK_KEY || "");
const FILE = process.env.RANK_DATA || path.join(HERE, "data", "scores.json");
const MAX_SCORE = 2000000;
const HIT_LIMIT = 60;          // 每 IP 每分钟最多 60 次
const HIT_WINDOW = 60000;

/* ---------------- 存储：一个 JSON 文件，原子写 ---------------- */
let rows = new Map();          // uid -> row
function load() {
  try {
    const raw = fs.readFileSync(FILE, "utf8");
    const arr = JSON.parse(raw);
    if (Array.isArray(arr)) arr.forEach((r) => r && r.uid && rows.set(String(r.uid), r));
  } catch (e) { /* 首次运行没有文件，正常 */ }
}
let saveTimer = null;
function flush() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    try {
      fs.mkdirSync(path.dirname(FILE), { recursive: true });
      const tmp = FILE + ".tmp";
      fs.writeFileSync(tmp, JSON.stringify([...rows.values()], null, 0));
      fs.renameSync(tmp, FILE);
    } catch (e) { console.error("[rank] 落盘失败", e.message); }
  }, 400);
}
load();

/* ---------------- 限流 ---------------- */
const hits = new Map();
function limited(ip) {
  const now = Date.now();
  const rec = hits.get(ip) || { t: now, n: 0 };
  if (now - rec.t > HIT_WINDOW) { rec.t = now; rec.n = 0; }
  rec.n++;
  hits.set(ip, rec);
  if (hits.size > 5000) hits.clear();
  return rec.n > HIT_LIMIT;
}

/* ---------------- 工具 ---------------- */
const num = (v, max = MAX_SCORE) => Math.max(0, Math.min(max, Math.floor(Number(v) || 0)));
const txt = (v, n) => String(v == null ? "" : v).replace(/[\s\r\n\t]+/g, "").slice(0, n);

function send(res, code, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(code, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type,x-rank-key",
    "Cache-Control": "no-store"
  });
  res.end(body);
}

const sorted = () => [...rows.values()].sort((a, b) => (b.score - a.score) || (b.star - a.star) || (b.at - a.at));

/* ---------------- 路由 ---------------- */
const server = http.createServer((req, res) => {
  if (req.method === "OPTIONS") return send(res, 204, {});
  const ip = (req.headers["x-forwarded-for"] || req.socket.remoteAddress || "").split(",")[0].trim();
  if (limited(ip)) return send(res, 429, { ok: false, msg: "请求太频繁，歇一下" });

  const url = new URL(req.url, "http://x");

  if (req.method === "GET" && url.pathname === "/health") {
    return send(res, 200, { ok: true, n: rows.size, key: !!KEY });
  }

  if (req.method === "GET" && (url.pathname === "/rank" || url.pathname === "/")) {
    const limit = Math.min(Math.max(1, Number(url.searchParams.get("limit")) || 50), 100);
    const uid = txt(url.searchParams.get("uid"), 40);
    const all = sorted();
    const list = all.slice(0, limit).map((r) => ({
      id: r.uid, n: r.name || "神秘玩家",
      s: r.score, st: r.star, f: r.fish, c: r.combo, t: r.at,
      me: !!uid && r.uid === uid
    }));
    let rank = 0, mine = null;
    const own = uid ? rows.get(uid) : null;
    if (own) {
      rank = 1 + all.filter((r) => r.score > own.score).length;
      mine = { n: own.name || "抓鱼小猫", s: own.score, st: own.star, c: own.combo, i: own.uid };
    }
    return send(res, 200, { ok: true, list, rank, mine, total: all.length });
  }

  if (req.method === "POST" && url.pathname === "/rank") {
    if (KEY && String(req.headers["x-rank-key"] || "") !== KEY) return send(res, 403, { ok: false, msg: "key 不对" });
    let raw = "";
    req.on("data", (c) => {
      raw += c;
      if (raw.length > 4096) { req.destroy(); }
    });
    req.on("end", () => {
      let b = {};
      try { b = JSON.parse(raw || "{}"); } catch { return send(res, 400, { ok: false, msg: "body 不是 JSON" }); }
      const uid = txt(b.uid, 40);
      if (!uid) return send(res, 400, { ok: false, msg: "缺 uid" });
      const next = {
        uid,
        name: txt(b.name, 10) || "抓鱼小猫",
        score: num(b.score), star: num(b.star, 9999), fish: num(b.fish, MAX_SCORE), combo: num(b.combo, 9999),
        at: Date.now()
      };
      const old = rows.get(uid);
      if (old && next.score < old.score) {
        return send(res, 200, { ok: true, best: old.score, kept: true });
      }
      if (old && next.score === old.score && next.star < old.star) {
        rows.set(uid, { ...old, name: next.name, at: next.at });   // 只更新昵称
        flush();
        return send(res, 200, { ok: true, best: old.score, kept: true });
      }
      rows.set(uid, next);
      flush();
      return send(res, 200, { ok: true, best: next.score });
    });
    return;
  }

  return send(res, 404, { ok: false, msg: "not found" });
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`[rank] listening on http://127.0.0.1:${PORT}  data=${FILE}  key=${KEY ? "on" : "off"}`);
});
