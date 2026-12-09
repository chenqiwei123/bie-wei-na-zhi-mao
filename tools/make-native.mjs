/* 把构建好的 pwa/ 拷进 native/www（Capacitor 的 webDir），再交给 npx cap sync ios */
import { readdirSync, statSync, mkdirSync, rmSync, copyFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SRC = join(ROOT, "pwa");
const DST = join(ROOT, "native", "www");

rmSync(DST, { recursive: true, force: true });
mkdirSync(DST, { recursive: true });

let n = 0;
(function walk(from, to) {
  for (const name of readdirSync(from)) {
    if (name === ".git") continue;
    const a = join(from, name), b = join(to, name);
    if (statSync(a).isDirectory()) { mkdirSync(b, { recursive: true }); walk(a, b); }
    else { copyFileSync(a, b); n++; }
  }
})(SRC, DST);

console.log(`native/www 同步完成：${n} 个文件`);
