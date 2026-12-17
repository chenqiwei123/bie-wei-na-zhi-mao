/* 云函数 rank：全服排行榜的读写入口
   op = "list"   拉前 N 名（含我的名次）
   op = "submit" 提交成绩（同一 openid 只留一行，取最高分）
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

exports.main = async (event) => {
  await ensure();
  const { OPENID } = cloud.getWXContext();
  const op = (event && event.op) || "list";

  if (op === "submit") {
    const uid = String(event.uid || OPENID || "").slice(0, 40);
    const name = String(event.name || "抓鱼小猫").slice(0, 10);
    const score = Math.max(0, Math.floor(Number(event.score) || 0));
    const star = Math.max(0, Math.floor(Number(event.star) || 0));
    const fish = Math.max(0, Math.floor(Number(event.fish) || 0));
    const combo = Math.max(0, Math.floor(Number(event.combo) || 0));
    const at = Date.now();

    const mine = await withRetry(() => db.collection(COL).where({ openid: OPENID }).limit(1).get());
    if (mine.data && mine.data.length) {
      const old = mine.data[0];
      if (score >= (old.score || 0)) {
        await withRetry(() => db.collection(COL).doc(old._id).update({ data: { uid, name, score, star, fish, combo, at } }));
      }
      return { ok: true, best: Math.max(score, old.score || 0) };
    }
    await withRetry(() => db.collection(COL).add({ data: { openid: OPENID, uid, name, score, star, fish, combo, at } }));
    return { ok: true, best: score };
  }

  const limit = Math.min(Math.max(1, Math.floor(Number(event.limit) || 30)), 100);
  const res = await withRetry(() =>
    db.collection(COL).orderBy("score", "desc").orderBy("star", "desc").limit(limit).get());
  const rows = (res.data || []).map((r) => ({
    id: r.uid || r.openid || r._id,
    n: r.name || "神秘玩家",
    s: r.score || 0, st: r.star || 0, f: r.fish || 0, c: r.combo || 0, t: r.at || 0,
    me: r.openid === OPENID          /* 自己那行：客户端据此高亮 + 打「我」标 */
  }));

  let rank = 0, mine = null;
  const own = await withRetry(() => db.collection(COL).where({ openid: OPENID }).limit(1).get());
  if (own.data && own.data.length) {
    const my = own.data[0];
    const cnt = await db.collection(COL).where({ score: _.gt(my.score || 0) }).count();
    rank = (cnt.total || 0) + 1;
    /* 我的最好成绩（可能不在前 N，客户端用它钉在列表底部） */
    mine = { n: my.name || "抓鱼小猫", s: my.score || 0, st: my.star || 0, c: my.combo || 0 };
  }
  return { ok: true, list: rows, rank, mine };
};
