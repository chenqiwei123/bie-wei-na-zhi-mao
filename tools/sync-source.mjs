/* 把整个工程源码同步到 GitHub 的 source 分支（Pages 只吃 main，互不影响）：
     node tools/sync-source.mjs            # 同步到 platforms.json -> targets.web.publish 的仓库
     node tools/sync-source.mjs --dry      # 只列文件，不提交
   规则：
   - 跳过 .git / node_modules / dist（zips 可重打）
   - 每次用完整文件列表建 tree，删掉的文件在远端也会跟着消失
   - 提交信息里带版本号与时间
   依赖：本机 git 已存好 github.com 凭据
*/
import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const BRANCH = process.env.SYNC_BRANCH || "source";
const SKIP_DIRS = new Set([".git", "node_modules", "dist", ".idea", ".vscode"]);
const SKIP_FILES = new Set([".DS_Store", "Thumbs.db"]);

const cfg = JSON.parse(readFileSync(join(ROOT, "platforms.json"), "utf8"));
const pub = (cfg.targets.web && cfg.targets.web.publish) || {};
if (!pub.owner || !pub.repo) {
  console.error("platforms.json 缺 targets.web.publish.owner/repo");
  process.exit(1);
}

function walk(d, acc = []) {
  for (const name of readdirSync(d)) {
    if (SKIP_FILES.has(name)) continue;
    const p = join(d, name);
    const st = statSync(p);
    if (st.isDirectory()) { if (!SKIP_DIRS.has(name)) walk(p, acc); }
    else acc.push(p);
  }
  return acc;
}

function token() {
  const out = execFileSync("git", ["credential", "fill"], {
    input: "protocol=https\nhost=github.com\n\n", encoding: "utf8"
  });
  const m = out.match(/^password=(.+)$/m);
  if (!m) throw new Error("没取到 github 凭据");
  return m[1].trim();
}

const TK = token();
const API = `https://api.github.com/repos/${pub.owner}/${pub.repo}`;
async function api(path, method = "GET", body) {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${TK}`,
      Accept: "application/vnd.github+json",
      "User-Agent": "bfmcat-sync",
      "Content-Type": "application/json"
    },
    body: body ? JSON.stringify(body) : undefined
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${method} ${path} -> ${res.status} ${text.slice(0, 300)}`);
  return text ? JSON.parse(text) : {};
}

const files = walk(ROOT);
const bytes = files.reduce((s, f) => s + statSync(f).size, 0);
console.log(`${files.length} 个文件，${(bytes / 1024 / 1024).toFixed(1)} MB`);
if (process.argv.includes("--dry")) {
  for (const f of files) console.log("  " + relative(ROOT, f).split("\\").join("/"));
  process.exit(0);
}

let parent = null;
try {
  const ref = await api(`/git/ref/heads/${BRANCH}`);
  parent = ref.object.sha;
  console.log("已有 " + BRANCH + " 分支，parent " + parent.slice(0, 8));
} catch {
  console.log("新建 " + BRANCH + " 分支（root commit）");
}

const tree = [];
for (const f of files) {
  const blob = await api("/git/blobs", "POST", {
    content: readFileSync(f).toString("base64"),
    encoding: "base64"
  });
  tree.push({
    path: relative(ROOT, f).split("\\").join("/"),
    mode: "100644", type: "blob", sha: blob.sha
  });
}

const newTree = await api("/git/trees", "POST", { tree });
const commit = await api("/git/commits", "POST", {
  message: `chore: 源码同步 v${cfg.version}`,
  tree: newTree.sha,
  parents: parent ? [parent] : []
});

try {
  await api(`/git/refs/heads/${BRANCH}`, "PATCH", { sha: commit.sha, force: true });
} catch {
  await api("/git/refs", "POST", { ref: `refs/heads/${BRANCH}`, sha: commit.sha });
}

console.log(`已同步 ${files.length} 个文件 → ${pub.owner}/${pub.repo}@${BRANCH}`);
console.log("commit " + commit.sha.slice(0, 8));
console.log(`https://github.com/${pub.owner}/${pub.repo}/tree/${BRANCH}`);
