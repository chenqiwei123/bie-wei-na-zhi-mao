/* 本地预览：node tools/serve.mjs [port] [dir]  →  http://127.0.0.1:8123/ */
import { createServer } from "node:http";
import { readFileSync, existsSync, statSync } from "node:fs";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { dirname } from "node:path";

const ROOT = dirname(fileURLToPath(import.meta.url));
const port = Number(process.argv[2] || 8123);
const base = process.argv[3] ? normalize(process.argv[3]) : join(ROOT, "..", "pwa");

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".png": "image/png",
  ".mp3": "audio/mpeg",
  ".css": "text/css; charset=utf-8"
};

createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, "http://x").pathname);
  if (p === "/") p = "/index.html";
  const file = join(base, p);
  if (!file.startsWith(base) || !existsSync(file) || statSync(file).isDirectory()) {
    res.writeHead(404); res.end("not found"); return;
  }
  res.writeHead(200, {
    "Content-Type": MIME[extname(file).toLowerCase()] || "application/octet-stream",
    "Cache-Control": "no-store"
  });
  res.end(readFileSync(file));
}).listen(port, "127.0.0.1", () => {
  console.log("serving " + base + " on http://127.0.0.1:" + port + "/");
});
