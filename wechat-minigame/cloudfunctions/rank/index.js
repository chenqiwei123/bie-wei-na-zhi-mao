/* 云函数 rank：全服排行榜的读写入口（v2，双维度）
   op = "list"   拉前 N 名（含我的名次与"我离上一名差多少"）
   op = "submit" 提交成绩（同一 openid 只留一行）
   排序口径：星星多者靠前；星星相同，用时短者靠前；再相同，鱼多者靠前。
   集合 scores 首次调用自动创建；权限用云函数（管理员）绕过，客户端不直连数据库。 */
const cloud = require("wx-server-sdk");
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();
const _ = db.command;
const COL = "scores";

let ready = false;
async function ensure() {
  if (ready) return;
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

/* 成绩是否更好：星多优先；同星比用时（0 视为未知，排后面） */
function better(a, b) {
  if ((a.star || 0) !== (b.star || 0)) return (a.star || 0) > (b.star || 0);
  const as = a.sec || 0, bs = b.sec || 0;
  if (as && bs && as !== bs) return as < bs;
  if (as && !bs) return true;
  if (!as && bs) return false;
  return (a.score || 0) > (b.score || 0);
}

/* 名次：比我强的有多少人 + 1 */
async function rankOf(row) {
  const star = row.star || 0, sec = row.sec || 0, score = row.score || 0;
  let n = 0;
  const c1 = await withRetry(() => db.collection(COL).where({ star: _.gt(star) }).count());
  n += c1.total || 0;
  if (sec > 0) {
    const c2 = await withRetry(() => db.collection(COL).where({ star: star, sec: _.gt(0).and(_.lt(sec)) }).count());
    n += c2.total || 0;
  }
  const c3 = await withRetry(() => db.collection(COL).where({ star: star, sec: sec, score: _.gt(score) }).count());
  n += c3.total || 0;
  return n + 1;
}

exports.main = async (event) => {
  await ensure();
  const { OPENID } = cloud.getWXContext();
  const op = (event && event.op) || "list";

  if (op === "submit") {
    const uid = String(event.uid || OPENID || "").slice(0, 40);
    const name = String(event.name || "抓鱼小猫").slice(0, 10);
    const star = int(event.star, 100000);
    const sec = int(event.sec, 10000000);        /* 各关最快用时之和（秒），越小越强 */
    const fish = int(event.fish, 100000000);
    const combo = int(event.combo, 100000);
    const score = int(event.score != null ? event.score : fish, 100000000); /* 兼容旧字段 */
    const at = Date.now();

    const mine = await withRetry(() => db.collection(COL).where({ openid: OPENID }).limit(1).get());
    if (mine.data && mine.data.length) {
      const old = mine.data[0];
      const cand = { star, sec, score };
      if (better(cand, old)) {
        await withRetry(() => db.collection(COL).doc(old._id).update({ data: { uid, name, star, sec, fish, combo, score, at } }));
      } else {
        /* 成绩没进步也要同步昵称，改名能立刻体现在榜上 */
        await withRetry(() => db.collection(COL).doc(old._id).update({ data: { uid, name } }));
      }
      const merged = better(cand, old) ? cand : old;
      const rank = await rankOf(merged);
      return { ok: true, rank, star: merged.star || 0, sec: merged.sec || 0, best: merged.score || 0 };
    }
    await withRetry(() => db.collection(COL).add({ data: { openid: OPENID, uid, name, star, sec, fish, combo, score, at } }));
    const rank = await rankOf({ star, sec, score });
    return { ok: true, rank, star, sec, best: score };
  }

  const limit = Math.min(Math.max(1, Math.floor(Number(event.limit) || 30)), 100);
  const res = await withRetry(() =>
    db.collection(COL).orderBy("star", "desc").orderBy("sec", "asc").orderBy("score", "desc").limit(limit).get());
  const rows = (res.data || []).map((r) => ({
    id: r.uid || r.openid || r._id,
    n: r.name || "神秘玩家",
    st: r.star || 0,        /* 星星 */
    sec: r.sec || 0,        /* 累计最快用时（秒） */
    s: r.score || 0,        /* 抓鱼总数 */
    f: r.fish || 0,
    c: r.combo || 0,
    t: r.at || 0,
    me: r.openid === OPENID          /* 自己那行：客户端据此高亮 + 打「我」标 */
  }));

  let rank = 0, mine = null, gap = 0;
  const own = await withRetry(() => db.collection(COL).where({ openid: OPENID }).limit(1).get());
  if (own.data && own.data.length) {
    const my = own.data[0];
    rank = await rankOf(my);
    mine = { n: my.name || "抓鱼小猫", s: my.score || 0, st: my.star || 0, sec: my.sec || 0, c: my.combo || 0 };
    if (rank > 1) {
      /* 上一名是谁、差几颗星：给"再打一关就能反超"的具体目标 */
      const up = await withRetry(() =>
        db.collection(COL).where({ star: _.gte(my.star || 0) })
          .orderBy("star", "asc").orderBy("sec", "asc").limit(50).get());
      const list = (up.data || []).filter((r) => r.openid !== OPENID);
      const target = list.find((r) => (r.star || 0) > (my.star || 0) || ((r.star || 0) === (my.star || 0) && (r.sec || 0) < (my.sec || 0)));
      if (target) gap = Math.max(0, (target.star || 0) - (my.star || 0));
      mine.upName = target ? (target.name || "神秘玩家") : "";
    }
  }
  return { ok: true, list: rows, rank, mine, gap };
};
