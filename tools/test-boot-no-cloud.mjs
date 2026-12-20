/* 首页启动路径的"零云函数"契约测试。
   报错 cloud.callFunction:fail ... 145 code exit unexpected 是云函数 3 秒超时，
   只要启动路径上还有一次 callFunction，冷启动必胜，控制台必红。
   所以这里直接对源码做静态断言：boot() 里不许出现 cloudCall / rankWarm。
   跑法：node tools/test-boot-no-cloud.mjs */
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const src = fs.readFileSync(path.join(root, "src/game.js"), "utf8");

/* 从 function boot(){ 起按大括号配平，截出整个函数体 */
function sliceFn(text, sig) {
  const i = text.indexOf(sig);
  if (i < 0) return "";
  let depth = 0, started = false;
  for (let k = i; k < text.length; k++) {
    const c = text[k];
    if (c === "{") { depth++; started = true; }
    else if (c === "}") { depth--; if (started && depth === 0) return text.slice(i, k + 1); }
  }
  return "";
}

let pass = 0, fail = 0;
const chk = (n, c, extra) => {
  if (c) { pass++; console.log("PASS  " + n); }
  else { fail++; console.log("FAIL  " + n + (extra !== undefined ? "  -> " + String(extra).slice(0, 300) : "")); }
};

const boot = sliceFn(src, "function boot(){");
chk("能定位到 boot()", boot.length > 200, boot.length);
chk("boot() 里不调云函数", !/cloudCall\s*\(/.test(boot));
chk("boot() 里不再预热云函数", !/rankWarm/.test(boot));
chk("boot() 里不直接 callFunction", !/callFunction\s*\(/.test(boot));

/* 启动时真正执行到的几个函数也不许碰云函数 */
for (const sig of ["function rankInit(){", "function rankSubmit(force){"]) {
  const body = sliceFn(src, sig);
  if (sig.indexOf("rankSubmit") >= 0) {
    /* rankSubmit 允许保留 cloud 回落分支（mode==="cloud" 时才走），
       但 db 分支本身不许再触发云函数 */
    const dbPart = body.slice(body.indexOf('if(mode==="db")'), body.indexOf('if(mode==="cloud")'));
    chk("rankSubmit 的 db 分支不调云函数", dbPart.length > 0 && !/cloudCall\s*\(/.test(dbPart));
  } else {
    chk("rankInit 不调云函数", !/cloudCall\s*\(/.test(body));
  }
}

/* 读榜 db 失败时不许再回落云函数（那等于再撞一次 3 秒必超） */
const fetchGo = sliceFn(src, "function rankFetchGo(mode,attempt){");
chk("rankFetchGo 存在", fetchGo.length > 500, fetchGo.length);
chk("读榜 db 失败不再回落云函数", !/rankFetchGo\("cloud"/.test(fetchGo));

/* 整个仓库不应再有 callFunction 出现在启动相关函数里 */
chk("全文件只剩内容安全和 db 回落两处 callFunction 入口",
  (src.match(/callFunction\s*\(/g) || []).length <= 2,
  (src.match(/callFunction\s*\(/g) || []).length);

console.log("\n" + (fail === 0 ? "全部通过" : "有失败") + "：" + pass + " PASS / " + fail + " FAIL");
process.exit(fail === 0 ? 0 : 1);
