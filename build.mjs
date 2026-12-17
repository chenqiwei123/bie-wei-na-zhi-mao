/* 三端打包：一份 src/game.js → 微信 / 抖音 / 支付宝 三个小游戏工程
   用法：
     node build.mjs                 用 platforms.json 里的版本号
     node build.mjs --version 1.0.4 顺便改版本号
     node build.mjs --only alipay   只出某一端
*/
import { readFileSync, writeFileSync, mkdirSync, copyFileSync, readdirSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const ROOT = dirname(fileURLToPath(import.meta.url));
const cfgPath = join(ROOT, "platforms.json");
const cfg = JSON.parse(readFileSync(cfgPath, "utf8"));

const args = process.argv.slice(2);
const vIdx = args.indexOf("--version");
if (vIdx >= 0 && args[vIdx + 1]) {
  cfg.version = args[vIdx + 1];
  writeFileSync(cfgPath, JSON.stringify(cfg, null, 2) + "\n", "utf8");
}
const onlyIdx = args.indexOf("--only");
const only = onlyIdx >= 0 ? args[onlyIdx + 1] : null;

const core = readFileSync(join(ROOT, "src", "game.js"), "utf8").replace(/__BUILD_VER__/g, cfg.version);
const audioDir = join(ROOT, "src", "audio");
const audioFiles = existsSync(audioDir) ? readdirSync(audioDir).filter((f) => f.endsWith(".mp3")) : [];

const GAME_JSON_BASE = { deviceOrientation: "portrait", showStatusBar: false, networkTimeout: { request: 8000 } };

function writeJson(p, obj) {
  writeFileSync(p, JSON.stringify(obj, null, 2) + "\n", "utf8");
}

function copyDir(from, to) {
  if (!existsSync(from)) return;
  mkdirSync(to, { recursive: true });
  for (const ent of readdirSync(from, { withFileTypes: true })) {
    const s = join(from, ent.name), d = join(to, ent.name);
    if (ent.isDirectory()) copyDir(s, d);
    else copyFileSync(s, d);
  }
}

function buildOne(key) {
  const t = cfg.targets[key];
  if (!t) throw new Error("未知平台：" + key);
  const dir = join(ROOT, t.dir);
  mkdirSync(dir, { recursive: true });

  // 1. 入口
  writeFileSync(join(dir, "game.js"), core, "utf8");

  // 2. 语音资源
  if (audioFiles.length) {
    mkdirSync(join(dir, "audio"), { recursive: true });
    for (const f of audioFiles) copyFileSync(join(audioDir, f), join(dir, "audio", f));
  }

  // 2.5 位图精灵图集（猫 / 鱼）：只带 png，运行时按帧切片
  const artDir = join(ROOT, "src", "art");
  if (existsSync(artDir)) {
    mkdirSync(join(dir, "art"), { recursive: true });
    for (const f of readdirSync(artDir)) {
      if (f.endsWith(".png")) copyFileSync(join(artDir, f), join(dir, "art", f));
    }
  }

  // 3. 开放数据域（支付宝没有）
  if (t.openData) {
    const srcOd = join(ROOT, "src", "open-data", key + ".js");
    if (existsSync(srcOd)) {
      mkdirSync(join(dir, "open-data"), { recursive: true });
      copyFileSync(srcOd, join(dir, "open-data", "index.js"));
    }
  }

  // 4. game.json
  const isPortal = key === "portal";
  if (key !== "web" && !isPortal) {
    const gj = { ...GAME_JSON_BASE };
    if (t.openData) gj.openDataContext = "open-data";
    writeJson(join(dir, "game.json"), gj);
  } else if (key === "web") {
    copyDir(join(ROOT, "src", "pwa"), dir);
    // Service Worker 缓存名带上版本号：发新版自动作废旧缓存，用户不会卡在旧 game.js
    const swPath = join(dir, "sw.js");
    writeFileSync(
      swPath,
      readFileSync(swPath, "utf8").replace(/const CACHE = "[^"]*";/, `const CACHE = "bfmcat-v${cfg.version.replace(/\./g, "")}";`),
      "utf8"
    );
    // index.html 里的脚本/manifest 地址带上版本号，绕过 CDN 与浏览器的十分钟强缓存
    const idxPath = join(dir, "index.html");
    const tag = "?v=" + cfg.version;
    writeFileSync(
      idxPath,
      readFileSync(idxPath, "utf8")
        .replace('src="game.js"', `src="game.js${tag}"`)
        .replace('href="manifest.webmanifest"', `href="manifest.webmanifest${tag}"`),
      "utf8"
    );
  } else if (isPortal) {
    // 网页平台提交包：只要 index.html + game.js + audio + icons，不带 SW、不带 manifest
    copyDir(join(ROOT, "src", "portal"), dir);
    mkdirSync(join(dir, "icons"), { recursive: true });
    const iconDir = join(ROOT, "src", "pwa", "icons");
    if (existsSync(iconDir)) {
      for (const f of readdirSync(iconDir)) {
        if (/^icon-(192|512)\.png$/.test(f)) copyFileSync(join(iconDir, f), join(dir, "icons", f));
      }
    }
    const idxPath = join(dir, "index.html");
    writeFileSync(
      idxPath,
      readFileSync(idxPath, "utf8").replace('src="game.js"', `src="game.js?v=${cfg.version}"`),
      "utf8"
    );
  }

  // 5. 工程配置
  if (key === "wechat") {
    writeJson(join(dir, "project.config.json"), {
      description: t.desc,
      appid: t.appid,
      projectname: "bie-wei-na-zhi-mao",
      compileType: "game",
      libVersion: "3.5.6",
      cloudfunctionRoot: "cloudfunctions/",
      setting: { es6: false, enhance: false, minified: false, urlCheck: false, postcss: false, ignoreUploadUnusedFiles: false },
      packOptions: { ignore: [{ type: "folder", value: "dev" }, { type: "folder", value: "cloudfunctions" }] }
    });
  } else if (key === "douyin") {
    writeJson(join(dir, "project.config.json"), {
      description: t.desc,
      appid: t.appid,
      projectname: "bie-wei-na-zhi-mao",
      compileType: "game",
      libVersion: "3.5.6",
      setting: { urlCheck: false, es6: true, minifyJS: false, minifyWXML: false, minifyWXSS: false },
      packOptions: { ignore: [] }
    });
  } else if (key === "alipay") {
    writeJson(join(dir, "mini.project.json"), {
      appId: t.appid || "",
      format: 2,
      compileOptions: { component2: false, enableParallelLoader: true },
      developOptions: { hotReload: false },
      scripts: {}
    });
  }

  // 6. 构建信息（不参与上传，仅本地留痕）
  writeJson(join(dir, "build-info.json"), {
    version: cfg.version,
    platform: key,
    builtAt: new Date().toISOString(),
    sourceBytes: Buffer.byteLength(core)
  });

  const kb = (Buffer.byteLength(core) / 1024).toFixed(1);
  console.log("[ok] " + key.padEnd(7) + " " + t.dir.padEnd(18) + " game.js " + kb + " KB  v" + cfg.version + "  appid=" + (t.appid || "(待填)"));
}

const keys = Object.keys(cfg.targets).filter((k) => !only || k === only);
for (const k of keys) buildOne(k);
console.log("完成：v" + cfg.version + " · " + keys.join(" / "));
