/* 云端存档逻辑测试：把 src/game.js 里的云端存档代码块原样抽出来，
   在 vm 里跑真实的 pull / push，而不是另写一份"看起来一样"的伪代码。
   跑法：node tools/test-cloud-save.mjs */
import fs from "node:fs";
import vm from "node:vm";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const src = fs.readFileSync(path.join(root, "src/game.js"), "utf8");

const startTag = 'const SAVE_DB_COL="saves";';
const endTag = "function starSumOf(s){";
const i = src.indexOf(startTag);
const j = src.indexOf(endTag);
if (i < 0 || j < 0 || j < i) { console.error("抽取失败：找不到云端存档代码块"); process.exit(1); }
const block = src.slice(i, j).trim();

let pass = 0, fail = 0;
function ok(name, cond, extra) {
  if (cond) { pass++; console.log("PASS  " + name); }
  else { fail++; console.log("FAIL  " + name + (extra ? "  -> " + JSON.stringify(extra) : "")); }
}

function makeCtx(rows, opts) {
  opts = opts || {};
  const state = {
    rows,
    getFail: !!opts.getFail,
    localWrites: 0,
    updateCalls: 0,
    addCalls: 0,
  };
  const db = {
    collection() {
      return {
        limit() { return this; },
        get({ success, fail }) {
          if (state.getFail) { fail && fail({ errMsg: "database collection not exists" }); return; }
          success({ data: state.rows.slice(0, 1) });
        },
        add({ data, success, fail }) {
          state.addCalls++;
          if (opts.addFail) { fail && fail({ errMsg: "add failed" }); return; }
          const r = Object.assign({ _id: "row" + (state.rows.length + 1) }, data);
          state.rows.push(r);
          success && success({ _id: r._id });
        },
        doc(id) {
          return {
            update({ data, success, fail }) {
              state.updateCalls++;
              if (opts.updateFail) { fail && fail({ errMsg: "update failed" }); return; }
              const r = state.rows.find((x) => x._id === id);
              if (!r) { fail && fail({ errMsg: "no doc" }); return; }
              Object.assign(r, data);
              success && success({});
            },
          };
        },
      };
    },
  };
  const sandbox = {
    console,
    setTimeout,
    Date,
    JSON,
    Object,
    String,
    IS_WECHAT: true,
    RANK_CFG: { env: "cloud1-test" },
    cloudDb: () => (opts.noDb ? null : db),
    persistLocal() { state.localWrites++; },
    LEVEL_N: 30,
    /* cloudSaveBody 里用到的统计函数：这里给一份等价实现，保证抽出来的代码能跑 */
    saveRecText() {
      const st = (sandbox.save && sandbox.save.stars) || {};
      const tm = (sandbox.save && sandbox.save.times) || {};
      let done = 0, starSum = 0, timeSum = 0;
      for (let n = 1; n <= 30; n++) {
        if (st[n] > 0) { done++; starSum += st[n]; if (tm[n] > 0) timeSum += tm[n]; }
      }
      const s = sandbox.save || {};
      return { done, starSum, timeSum, plays: s.plays || 0, wins: s.wins || 0, catches: s.catches || 0, combo: s.bestCombo || 0 };
    },
    save: undefined,
    saveHadLocal: false,
  };
  vm.createContext(sandbox);
  /* 追加导出：cloudDocId / cloudSaving 在源码里是 let（词法作用域），
     只挂在 vm 的顶层词法环境里，sandbox 上读不到，必须用 getter 桥接出去。
     所以这段导出必须和源码块拼在**同一次** runInContext 里跑。 */
  vm.runInContext(
    block +
    "\nfunction starSumOf(s){let n=0;const st=(s&&s.stars)||{};for(const k in st)n+=(st[k]||0);return n;}" +
    "\nglobalThis.__s={get docId(){return cloudDocId;},set docId(v){cloudDocId=v;}," +
    "get saving(){return cloudSaving;},set saving(v){cloudSaving=v;}};",
    sandbox
  );
  return { sandbox, state };
}

/* 1. 本地无存档 + 云端有存档 → 必须采纳 */
{
  const remote = { uid: "r-uid", maxLevel: 5, stars: { 1: 3, 2: 2 }, bones: 30, nick: "老王" };
  const rows = [{ _id: "doc1", data: JSON.stringify(remote), at: 1000 }];
  const { sandbox, state } = makeCtx(rows);
  sandbox.save = { uid: "", maxLevel: 1, stars: {}, bones: 20 };
  sandbox.saveHadLocal = false;
  let took = null;
  sandbox.cloudSavePull((t) => (took = t));
  ok("本地无存档时采纳云端", took === true && sandbox.save.maxLevel === 5 && sandbox.save.stars[2] === 2, sandbox.save);
  ok("采纳后写了本地存档", state.localWrites === 1, state.localWrites);
  ok("记住云端文档 _id 供后续 update", sandbox.__s.docId === "doc1", sandbox.__s.docId);
}

/* 2. 本地进度更高 → 不吃掉本地进度，但云端独有的关卡要合并进来 */
{
  const remote = { uid: "r-uid", maxLevel: 3, stars: { 1: 1, 2: 2 }, bones: 99, times: { 2: 40 } };
  const rows = [{ _id: "doc2", data: JSON.stringify(remote) }];
  const { sandbox } = makeCtx(rows);
  sandbox.save = { uid: "me", maxLevel: 8, stars: { 1: 3 }, bones: 10, times: { 2: 33 } };
  sandbox.saveHadLocal = true;
  let took = null;
  sandbox.cloudSavePull((t) => (took = t));
  ok("本地进度更高时按关卡合并、不丢本地星级",
     sandbox.save.maxLevel === 8 && sandbox.save.stars[1] === 3 && sandbox.save.uid === "me", sandbox.save);
  ok("云端独有的关卡并进来", sandbox.save.stars[2] === 2, sandbox.save.stars);
  ok("同关用时取更快的那个", sandbox.save.times[2] === 33, sandbox.save.times);
  ok("鱼干只增不减", sandbox.save.bones === 99, sandbox.save.bones);
}

/* 3. 云端进度更高 → 采纳，但鱼干只增不减、本机 uid 不漂移 */
{
  const remote = { uid: "r-uid", maxLevel: 9, stars: { 1: 3 }, bones: 5 };
  const rows = [{ _id: "doc3", data: JSON.stringify(remote) }];
  const { sandbox } = makeCtx(rows);
  sandbox.save = { uid: "me", maxLevel: 4, stars: { 1: 1 }, bones: 88 };
  sandbox.saveHadLocal = true;
  let took = null;
  sandbox.cloudSavePull((t) => (took = t));
  ok("云端进度更高时采纳", took === true && sandbox.save.maxLevel === 9, sandbox.save);
  ok("鱼干取两者较大值", sandbox.save.bones === 88, sandbox.save.bones);
  ok("uid 保持本机值，排行榜不漂移", sandbox.save.uid === "me", sandbox.save.uid);
}

/* 4. 集合不存在 / 没开云开发 → 静默失败，不抛错、不动存档 */
{
  const { sandbox } = makeCtx([], { getFail: true });
  sandbox.save = { uid: "me", maxLevel: 7, stars: {} };
  sandbox.saveHadLocal = true;
  let threw = false, took = null;
  try { sandbox.cloudSavePull((t) => (took = t)); } catch (e) { threw = true; }
  ok("集合不存在时不抛错", !threw);
  ok("集合不存在时判定不采纳", took === false && sandbox.save.maxLevel === 7, sandbox.save);

  const c2 = makeCtx([], { noDb: true });
  c2.sandbox.save = { uid: "me", maxLevel: 2, stars: {} };
  let t2 = null;
  c2.sandbox.cloudSavePull((t) => (t2 = t));
  ok("没有云开发时安全退出", t2 === false, t2);
}

/* 5. push：第一次 add，之后 update 同一行 */
{
  const rows = [];
  const { sandbox, state } = makeCtx(rows);
  sandbox.save = { uid: "me", maxLevel: 2, stars: { 1: 2 }, bones: 20, nick: "阿伟" };
  sandbox.cloudSavePush();
  ok("首次推送走 add", state.addCalls === 1 && rows.length === 1 && !!sandbox.__s.docId, { add: state.addCalls, doc: sandbox.__s.docId });
  ok("push 写入了进度字段", rows[0].lv === 2 && rows[0].star === 2 && rows[0].uid === "me", rows[0]);

  sandbox.save = { uid: "me", maxLevel: 4, stars: { 1: 3 }, bones: 50, nick: "阿伟" };
  sandbox.cloudSavePush();
  ok("二次推送走 update 而非新增行", state.updateCalls === 1 && state.addCalls === 1 && rows.length === 1, { up: state.updateCalls, add: state.addCalls });
  ok("update 刷新了进度", rows[0].lv === 4 && rows[0].star === 3, rows[0]);
}

/* 6. update 失败（记录被删）→ 清掉 _id，下次重新 add，不卡死 */
{
  const { sandbox, state } = makeCtx([], { updateFail: true });
  sandbox.save = { uid: "me", maxLevel: 1, stars: {} };
  sandbox.__s.docId = "gone";
  sandbox.cloudSavePush();
  ok("update 失败后清空 _id", sandbox.__s.docId === "", sandbox.__s.docId);
  ok("update 失败后解除写锁", sandbox.__s.saving === false, sandbox.__s.saving);
  sandbox.cloudSavePush();
  ok("下一轮改走 add 补回", state.addCalls === 1, state.addCalls);
}

/* 7. 并发保护：正在写的时候不叠加第二次 */
{
  const { sandbox, state } = makeCtx([]);
  sandbox.save = { uid: "me", maxLevel: 1, stars: {} };
  sandbox.__s.saving = true;
  sandbox.cloudSavePush();
  ok("写锁生效，不重复提交", state.addCalls === 0, state.addCalls);
}

console.log("\n" + (fail === 0 ? "全部通过" : "有失败") + "：" + pass + " PASS / " + fail + " FAIL");
process.exit(fail === 0 ? 0 : 1);
