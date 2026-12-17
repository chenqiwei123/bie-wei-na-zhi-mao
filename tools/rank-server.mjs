/* 本地研发用的排行榜 mock：模拟 LeanCloud REST（/1.1/classes/:cls）
   仅用于本机联调与截图，数据存内存，重启即清空。
   用法：node tools/rank-server.mjs 8144
   游戏里把 RANK_CFG.base 指到 http://127.0.0.1:8144/1.1 即可（harness 传 ?rankmock=...） */
import http from "node:http";

const port = Number(process.argv[2] || 8144);
const store = new Map();   // cls -> Map(objectId -> row)

const clsOf = (u) => { const m = u.match(/^\/1\.1\/classes\/([A-Za-z0-9_]+)/); return m ? m[1] : null; };
const idOf = (u) => { const m = u.match(/^\/1\.1\/classes\/[A-Za-z0-9_]+\/([^/?]+)/); return m ? decodeURIComponent(m[1]) : null; };

function send(res, code, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(code, {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET,POST,PUT,DELETE,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type,X-LC-Id,X-LC-Key,X-LC-Sign",
    "Cache-Control": "no-store"
  });
  res.end(body);
}

http.createServer((req, res) => {
  if (req.method === "OPTIONS") return send(res, 204, {});

  const url = new URL(req.url, "http://x");
  const cls = clsOf(url.pathname);
  const id = idOf(url.pathname);

  if (!cls) return send(res, 404, { code: 404, error: "not found" });

  if (req.method === "GET" && !id) {
    const rows = [...(store.get(cls) || new Map()).values()];
    rows.sort((a, b) => (b.score - a.score) || (b.star - a.star));
    const limit = Math.min(Number(url.searchParams.get("limit") || 50), 200);
    return send(res, 200, { results: rows.slice(0, limit) });
  }

  let raw = "";
  req.on("data", (c) => (raw += c));
  req.on("end", () => {
    let body = {};
    try { body = raw ? JSON.parse(raw) : {}; } catch { body = {}; }

    if (req.method === "POST") {
      const oid = String(body.objectId || Math.random().toString(36).slice(2, 12));
      if (!store.has(cls)) store.set(cls, new Map());
      const m = store.get(cls);
      if (m.has(oid)) return send(res, 400, { code: 101, error: "objectId exists" });
      const row = { ...body, objectId: oid, createdAt: new Date().toISOString() };
      m.set(oid, row);
      return send(res, 201, row);
    }

    if (req.method === "PUT" && id) {
      if (!store.has(cls)) store.set(cls, new Map());
      const m = store.get(cls);
      const old = m.get(id) || { objectId: id };
      const row = { ...old, ...body, objectId: id, updatedAt: new Date().toISOString() };
      m.set(id, row);
      return send(res, 200, row);
    }

    return send(res, 405, { code: 405, error: "method not allowed" });
  });
}).listen(port, "127.0.0.1", () => {
  console.log(`rank mock on http://127.0.0.1:${port}/1.1`);
});
