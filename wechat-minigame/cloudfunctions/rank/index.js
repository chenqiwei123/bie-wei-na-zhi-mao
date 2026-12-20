/* 云函数 rank：全服排行榜的读写入口（v3）
   op = "list"   拉前 N 名（含我的名次）
   op = "submit" 提交成绩 + 昵称 + 头像（同一 openid 只留一行）
   排序口径：星星多者靠前；星星相同，用时短者靠前；再相同，鱼多者靠前。
   性能：list 只用 2 轮数据库请求（并发 count），并带 8 秒进程内缓存，
        反复进出排行榜不会重复打库，冷启动也不会因为多次串行查询把 3 秒超时耗光。
   集合 scores 首次调用自动创建；权限用云函数（管理员）绕过，客户端不直连数据库。 */
const cloud = require("wx-server-sdk");
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();
const _ = db.command;
const COL = "scores";

/* Node 15+ 默认把未处理的 Promise 拒绝当成致命错误，直接终止进程；
   云端看到的就是 "145 code exit unexpected" —— 函数根本没抛错，是进程被杀了。
   这里兜住：只记一行日志，绝不让进程退出。 */
process.on("unhandledRejection", function (e) {
  try { console.log("[rank] unhandledRejection " + String((e && (e.message || e.errMsg)) || e).slice(0, 200)); } catch (x) {}
});
process.on("uncaughtException", function (e) {
  try { console.log("[rank] uncaughtException " + String((e && (e.message || e.errMsg)) || e).slice(0, 200)); } catch (x) {}
});

let ready = false;
async function ensure() {
  if (ready) return;
  /* 集合通常早就存在。先用一次最轻的查询探一下，通了就直接标记就绪；
     以前每次冷启动都无条件 createCollection，集合已存在时那是个会抛错、
     又慢的重操作，白占前几秒的执行预算。 */
  try {
    await db.collection(COL).limit(1).get();
    ready = true;
    return;
  } catch (e) {
    /* 集合不存在，往下走创建流程 */
  }
  try { await db.createCollection(COL); } catch (e) { /* 已存在或权限不足，忽略 */ }
  ready = true;
}
function isNoCollection(e) {
  const s = JSON.stringify(e || {});
  return s.indexOf("502005") >= 0 || s.indexOf("collection not exists") >= 0 || s.indexOf("DATABASE_COLLECTION_NOT_EXIST") >= 0;
}
async function withRetry(fn) {
  try { return await fn(); } catch (e) {
    if (!isNoCollection(e)) throw e;
    ready = false;
    await ensure();
    return await fn();
  }
}
function int(v, max) { return Math.min(max, Math.max(0, Math.floor(Number(v) || 0))); }
function str(v, n) { return String(v == null ? "" : v).slice(0, n); }

/* 成绩是否更好：星多优先；同星比用时（0 视为未知，排后面） */
function better(a, b) {
  if ((a.star || 0) !== (b.star || 0)) return (a.star || 0) > (b.star || 0);
  const as = a.sec || 0, bs = b.sec || 0;
  if (as && bs && as !== bs) return as < bs;
  if (as && !bs) return true;
  if (!as && bs) return false;
  return (a.score || 0) > (b.score || 0);
}

/* 名次：比我强的有多少人 + 1（三次 count 并发，尽量少占用超时预算） */
async function rankOf(row) {
  const star = row.star || 0, sec = row.sec || 0, score = row.score || 0;
  /* 同星同用时的人才比鱼数；之前只按 star+score 会把"同星但更快"的人算两遍 */
  const tie = sec > 0 ? { star: star, sec: sec, score: _.gt(score) }
                      : { star: star, score: _.gt(score) };
  const jobs = [
    withRetry(() => db.collection(COL).where({ star: _.gt(star) }).count()),
    withRetry(() => db.collection(COL).where(tie).count())
  ];
  if (sec > 0) {
    jobs.push(withRetry(() => db.collection(COL).where({ star: star, sec: _.gt(0).and(_.lt(sec)) }).count()));
  }
  const res = await Promise.all(jobs);
  let n = (res[0].total || 0) + (res[1].total || 0);
  if (sec > 0) n += (res[2].total || 0);
  return n + 1;
}

/* 列表短缓存：同一实例内 8 秒复用，挡住"切页签/反复返回"造成的重复查询 */
let listCache = { key: "", at: 0, data: null };

/* ---------- 内容安全（审核硬要求） ----------
   用户自定义的昵称、头像都属于 UGC，必须过滤政治有害 / 色情 / 赌博 / 违法信息。
   用微信官方内容安全云调用，不需要自己管 access_token：
     msgSecCheck v2  → 文本（昵称）
     imgSecCheck     → 图片（头像，≤1MB，png/jpg）
   判定 risky / review 一律拦；接口自身异常返回 suggest=error，由调用方决定放行
   （客户端还有本地词根表兜底，避免接口抖动时误伤正常玩家）。 */
const secCache = new Map();
const SEC_TTL = 10 * 60 * 1000;

function secHit(key) {
  const h = secCache.get(key);
  return (h && Date.now() - h.at < SEC_TTL) ? h.v : null;
}
function secRemember(key, v) {
  if (secCache.size > 500) secCache.clear();
  secCache.set(key, { at: Date.now(), v: v });
  return v;
}

async function secTextOf(text, openid) {
  const t = String(text == null ? "" : text).trim();
  if (!t) return { pass: true, suggest: "pass" };
  const key = "t:" + t;
  const hit = secHit(key);
  if (hit) return hit;
  try {
    const r = await cloud.openapi.security.msgSecCheck({
      version: 2, scene: 1, openid: openid || "unknown", content: t.slice(0, 500)
    });
    const sug = (r && r.result && r.result.suggest) || "pass";
    const label = (r && r.result && r.result.label) || 100;
    return secRemember(key, { pass: sug === "pass", suggest: sug, label: label });
  } catch (e) {
    const code = e && (e.errCode || e.errcode);
    if (code === 87014) return secRemember(key, { pass: false, suggest: "risky", label: 20001 });
    return secRemember(key, { pass: true, suggest: "error",
      msg: String((e && (e.errMsg || e.message)) || e).slice(0, 120) });
  }
}

async function secImageOf(buf, ct) {
  try {
    await cloud.openapi.security.imgSecCheck({ media: { contentType: ct || "image/png", value: buf } });
    return { pass: true, suggest: "pass" };
  } catch (e) {
    const code = e && (e.errCode || e.errcode);
    if (code === 87014) return { pass: false, suggest: "risky" };
    return { pass: true, suggest: "error",
      msg: String((e && (e.errMsg || e.message)) || e).slice(0, 120) };
  }
}

/* 头像 fileID 兜底：客户端上传云存储后若改包，直接提交一个没查过的 fileID，
   这里把图拉下来再查一遍。查过 10 分钟内复用结果，避免每关结算都下载。 */
async function secAvatarFileID(fileID) {
  if (!fileID || String(fileID).slice(0, 8) !== "cloud://") return { pass: true, suggest: "pass" };
  const key = "f:" + fileID;
  const hit = secHit(key);
  if (hit) return hit;
  let v = { pass: true, suggest: "pass" };
  try {
    const f = await cloud.downloadFile({ fileID: fileID });
    const buf = f && f.fileContent;
    if (!buf || !buf.length || buf.length > 1024 * 1024) v = { pass: true, suggest: "skip" };
    else v = await secImageOf(buf, "image/png");
  } catch (e) {
    v = { pass: true, suggest: "error" };
  }
  return secRemember(key, v);
}

/* 出口统一兜底：云函数内部抛错时，callFunction 的 success 里拿到的是
   {errCode,errMsg}，客户端原来只看 res.ok 就报"云函数返回异常"，真实原因全丢了。
   这里一律转成 {ok:false,msg}，让客户端能把原因显示出来。 */
exports.main = async (event) => {
  try {
    return await handle(event || {});
  } catch (e) {
    return { ok: false, msg: String((e && (e.errMsg || e.message)) || e).slice(0, 180) };
  }
};

async function handle(event) {
  const op = (event && event.op) || "list";

  /* 预热：只回一个 pong，不碰数据库。
     上一版在这里异步起了 ensure() 就 return，进程随即被回收，
     挂着的建集合请求被硬切，云端直接判 "code exit unexpected"——自己造的崩。 */
  if (op === "ping") return { ok: true, pong: 1, at: Date.now() };

  /* 不再在入口无条件 await ensure()：那是一次白花的数据库往返，
     而微信云函数默认超时只有 3 秒，省一次是一次。
     集合真不存在时，下面的 withRetry 会兜住并补建。 */
  const { OPENID } = cloud.getWXContext();

  /* 文本内容安全：昵称保存前先查一次 */
  if (op === "secText") {
    const r = await secTextOf(event && event.text, OPENID);
    return { ok: true, pass: r.pass !== false, suggest: r.suggest || "pass", label: r.label || 0 };
  }

  /* 图片内容安全：头像压缩到 160×160 png 后以 base64 传上来查 */
  if (op === "secImage") {
    const b64 = String((event && event.b64) || "");
    if (!b64) return { ok: true, pass: false, suggest: "empty" };
    if (b64.length > 1400000) return { ok: true, pass: true, suggest: "skip" };
    const r = await secImageOf(Buffer.from(b64, "base64"), (event && event.ct) || "image/png");
    return { ok: true, pass: r.pass !== false, suggest: r.suggest || "pass" };
  }

  if (op === "submit") {
    const uid = str(event.uid || OPENID, 40);
    let name = str(event.name || "抓鱼小猫", 10) || "抓鱼小猫";
    /* 服务端再验一次昵称：客户端被改包绕过也拦得住 */
    const nsec = await secTextOf(name, OPENID);
    let nameReset = false;
    if (nsec.pass === false && nsec.suggest !== "error") {
      name = "抓鱼小猫" + String(OPENID || "00").slice(-3);
      nameReset = true;
    }
    let avatar = str(event.avatar, 200);
    if (avatar) {
      const asec = await secAvatarFileID(avatar);
      if (asec.pass === false && asec.suggest !== "error") avatar = "";
    }
    const star = int(event.star, 100000);
    const sec = int(event.sec, 10000000);        /* 各关最快用时之和（秒），越小越强 */
    const fish = int(event.fish, 1000000);
    const combo = int(event.combo, 10000);
    const score = int(event.score != null ? event.score : fish, 10000000); /* 兼容旧字段 */
    const at = Date.now();

    const mine = await withRetry(() => db.collection(COL).where({ openid: OPENID }).limit(1).get());
    if (mine.data && mine.data.length) {
      const old = mine.data[0];
      const cand = { star, sec, score };
      const won = better(cand, old);
      if (won) {
        const patch = { uid, name, star, sec, fish, combo, score, at };
        if (avatar) patch.avatar = avatar;
        await withRetry(() => db.collection(COL).doc(old._id).update({ data: patch }));
      } else {
        /* 成绩没进步也要同步昵称/头像，改名换头像能立刻体现在榜上 */
        const patch = { uid, name };
        if (avatar) patch.avatar = avatar;
        await withRetry(() => db.collection(COL).doc(old._id).update({ data: patch }));
      }
      const merged = won ? cand : old;
      /* 提交路径同样不再算名次：那要再打 2~3 次串行 count，3 秒预算扛不住，
         一旦被云端掐掉，这次成绩就白提交了。名次由榜单页自己算。 */
      const rank = 0;
      listCache.at = 0;
      return { ok: true, rank, star: merged.star || 0, sec: merged.sec || 0, best: merged.score || 0, name: name, nameReset: nameReset };
    }
    const doc = { openid: OPENID, uid, name, star, sec, fish, combo, score, at };
    if (avatar) doc.avatar = avatar;
    await withRetry(() => db.collection(COL).add({ data: doc }));
    const rank = 0;
    listCache.at = 0;
    return { ok: true, rank, star, sec, best: score, name: name, nameReset: nameReset };
  }

  const limit = Math.min(Math.max(1, Math.floor(Number(event.limit) || 30)), 100);
  const ckey = limit + "|" + OPENID;
  if (listCache.data && listCache.key === ckey && Date.now() - listCache.at < 8000) return listCache.data;

  /* 只按 star 排序：多字段 orderBy 在没有复合索引时容易直接报错，
     名次的先后在内存里按同一套 better() 规则重排，结果一致且不依赖索引。
     只取上榜要用的字段、最多 120 行：以前整行 300 条（含用不到的大字段），
     序列化体积大，是云函数被拖到 6 秒后进程退出（145）的可疑来源之一。 */
  const FIELDS = { _id: true, openid: true, uid: true, name: true, star: true,
                   sec: true, score: true, fish: true, combo: true, avatar: true, at: true };
  const [topRes, ownRes] = await Promise.all([
    withRetry(() => db.collection(COL).orderBy("star", "desc").field(FIELDS).limit(120).get()),
    withRetry(() => db.collection(COL).where({ openid: OPENID }).field(FIELDS).limit(1).get())
  ]);

  const all = (topRes.data || []).slice().sort((a, b) => {
    const as = a.star || 0, bs = b.star || 0;
    if (as !== bs) return bs - as;
    const ax = a.sec || 0, bx = b.sec || 0;
    if (ax && bx && ax !== bx) return ax - bx;
    if (ax && !bx) return -1;
    if (!ax && bx) return 1;
    return (b.score || 0) - (a.score || 0);
  });

  const rows = all.slice(0, limit).map((r) => ({
    id: r.uid || r.openid || r._id,
    n: r.name || "神秘玩家",
    st: r.star || 0,        /* 星星 */
    sec: r.sec || 0,        /* 累计最快用时（秒） */
    s: r.score || 0,        /* 抓鱼总数 */
    f: r.fish || 0,
    c: r.combo || 0,
    a: r.avatar || "",      /* 自定义头像（云存储 fileID） */
    t: r.at || 0,
    me: r.openid === OPENID          /* 自己那行：客户端据此高亮 + 打「我」标 */
  }));

  let rank = 0, mine = null, gap = 0;
  const own = (ownRes.data || [])[0];
  if (own) {
    /* 名次不再单独 count 一遍。
       rankOf 要再打 2~3 次数据库（串行），微信云函数默认超时只有 3 秒，
       这段是最容易把预算吃穿的一步，一旦跑过点云端就直接杀进程（145 code exit unexpected）。
       榜单里能看到自己就用榜内位置；看不到就先给 0，名次缺一个不影响榜单展示。 */
    for (let i = 0; i < rows.length; i++) {
      if (rows[i].me) { rank = i + 1; break; }
    }
    mine = { n: own.name || "抓鱼小猫", s: own.score || 0, st: own.star || 0, sec: own.sec || 0, c: own.combo || 0, a: own.avatar || "" };
    /* 差距：取列表里第一个比我强的人（也就是紧邻我上方的那位） */
    if (rank > 1) {
      let up = null;
      for (let i = 0; i < rows.length; i++) {
        const r = rows[i];
        if (r.me) continue;
        const stronger = (r.st > mine.st) || (r.st === mine.st && mine.sec && r.sec && r.sec < mine.sec);
        if (stronger) { up = r; break; }
      }
      if (up) { gap = Math.max(0, up.st - mine.st); mine.upName = up.n; }
    }
  }

  const data = { ok: true, list: rows, rank, mine, gap };
  listCache = { key: ckey, at: Date.now(), data };
  return data;
};
