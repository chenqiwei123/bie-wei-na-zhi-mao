/* 一条命令把网页版发到 GitHub Pages：
     node tools/publish.mjs            # 用 platforms.json 里的版本号构建 + 发布
     node tools/publish.mjs --no-build # 只发布现有 pwa/ 目录
   依赖：本机 git 已存好 github.com 凭据（git credential fill 能取到 token）
   仓库：platforms.json -> targets.web.publish（owner/repo/branch）
*/
import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const cfg = JSON.parse(readFileSync(join(ROOT, "platforms.json"), "utf8"));
const pub = (cfg.targets.web && cfg.targets.web.publish) || {};
const owner = pub.owner;
const repo = pub.repo;
const branch = pub.branch || "main";
if (!owner || !repo) {
  console.error("platforms.json 里补上 targets.web.publish = { owner, repo, branch }");
  process.exit(1);
}

const dir = join(ROOT, "pwa");
if (!process.argv.includes("--no-build")) {
  console.log("构建网页版 v" + cfg.version + " ...");
  execFileSync(process.execPath, [join(ROOT, "build.mjs"), "--version", cfg.version, "--only", "web"], { stdio: "inherit", cwd: ROOT });
}

/* 取 token */
function token() {
  const out = execFileSync("git", ["credential", "fill"], {
    input: "protocol=https\nhost=github.com\n\n",
    encoding: "utf8"
  });
  const m = out.match(/^password=(.+)$/m);
  if (!m) throw new Error("没取到 github 凭据，先 git 登录一次");
  return m[1].trim();
}

const TK = token();
const API = `https://api.github.com/repos/${owner}/${repo}`;

async function api(path, method = "GET", body) {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${TK}`,
      Accept: "application/vnd.github+json",
      "User-Agent": "bfmcat-publish",
      "Content-Type": "application/json"
    },
    body: body ? JSON.stringify(body) : undefined
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${method} ${path} -> ${res.status} ${text.slice(0, 300)}`);
  return text ? JSON.parse(text) : {};
}

/* 走一遍目录，跳过 .git */
function walk(d, acc = []) {
  for (const name of readdirSync(d)) {
    if (name === ".git") continue;
    const p = join(d, name);
    if (statSync(p).isDirectory()) walk(p, acc);
    else acc.push(p);
  }
  return acc;
}

const files = walk(dir);
console.log("待发布 " + files.length + " 个文件");

/* 仓库为空时先落一个空提交，否则 blob 接口会报 409 */
let parent = null;
try {
  const ref = await api(`/git/ref/heads/${branch}`);
  parent = ref.object.sha;
} catch (e) {
  await api("/contents/.nojekyll", "PUT", {
    message: "chore: init",
    content: "",
    branch
  });
  const ref = await api(`/git/ref/heads/${branch}`);
  parent = ref.object.sha;
}

const tree = [];
for (const f of files) {
  const rel = relative(dir, f).split("\\").join("/");
  const blob = await api("/git/blobs", "POST", {
    content: readFileSync(f).toString("base64"),
    encoding: "base64"
  });
  tree.push({ path: rel, mode: "100644", type: "blob", sha: blob.sha });
}

const newTree = await api("/git/trees", "POST", { tree });
const commit = await api("/git/commits", "POST", {
  message: `chore: 网页版 v${cfg.version}`,
  tree: newTree.sha,
  parents: [parent]
});
await api(`/git/refs/heads/${branch}`, "PATCH", { sha: commit.sha, force: true });

const site = `https://${owner}.github.io/${repo}/`;
console.log("已发布 v" + cfg.version + " → " + site);
console.log("commit " + commit.sha.slice(0, 8) + "，Pages 一般 30–60 秒后更新");
