/* 微信资料门禁（1.8.0）：没有微信昵称头像不许开局，且只允许「一键授权」这一条路。
   把 game.js 里的门禁段和 applyWxProfile 抽出来，喂 mock 微信接口跑真实代码。 */
import fs from "node:fs";
import path from "node:path";

const root = process.argv[2] || process.cwd();
const src = fs.readFileSync(path.join(root, "src", "game.js"), "utf8");

const gateStart = src.indexOf("/* ===================== 微信资料门禁");
const gateEnd = src.indexOf("/* ===================== 资料面板");
const applyStart = src.indexOf("function applyWxProfile(");
const applyEnd = src.indexOf("/* 已授权后的静默刷新");
if (gateStart < 0 || gateEnd < 0 || applyStart < 0 || applyEnd < 0) {
  console.log("EXTRACT FAIL", gateStart, gateEnd, applyStart, applyEnd);
  process.exit(1);
}

const code = src.slice(gateStart, gateEnd) + "\n" + src.slice(applyStart, applyEnd);

const env = {
  save: { uid: "u7fa2c1de", nick: "", avatar: "", avatarPath: "", nickSet: 0, authWx: 0, tut: 0 },
  Scene: "home",
  IS_WECHAT: true,
  HOST: { api: {} },
  gateMsg: "",
  tutStarted: 0,
  toasted: [],
  persisted: 0,
  submitted: 0,
  fetched: 0,
  netAvatars: [],
  destroyed: 0,
};

const sandbox = `
const save = env.save;
let Scene = env.Scene;
let IS_WECHAT = env.IS_WECHAT;
const HOST = env.HOST;
const Sfx = { openPanel(){}, unlock(){}, step(){}, back(){} };
function destroyProfBtn(){ env.destroyed++; }
function startTut(){ env.tutStarted++; Scene = "tut"; }
function persist(){ env.persisted++; }
function toast(t){ env.toasted.push(String(t)); }
function rankSubmit(){ env.submitted++; }
function rankFetch(){ env.fetched++; }
function uploadScore(){ env.uploaded = (env.uploaded || 0) + 1; }
function netAvatarImg(u){ env.netAvatars.push(String(u)); }
function secNick(v, cb){ cb(true, v); }
${code}
return { hasWxProfile, canWxBtn, wxAnonNick, openGate, leaveGate, applyWxProfile,
  getScene: () => Scene, setScene: (s) => { Scene = s; }, getGateMsg: () => gateMsg,
  setWechat: (v) => { IS_WECHAT = v; } };
`;

const api = new Function("env", sandbox)(env);

let pass = 0, fail = 0;
const ok = (name, cond, extra) => {
  if (cond) { pass++; console.log("PASS " + name + (extra ? "  => " + extra : "")); }
  else { fail++; console.log("FAIL " + name + (extra ? "  => " + extra : "")); }
};

/* 1. 门禁判定 */
ok("没授权时门禁拦住", api.hasWxProfile() === false);
env.save.authWx = 1; env.save.nick = "林小满";
ok("授权后门禁放行", api.hasWxProfile() === true);
env.save.authWx = 0; env.save.nick = "";

/* 2. 非微信端不设门禁 */
api.setScene("home");
api.setWechat(false);
api.openGate();
ok("抖音/网页不弹门禁", api.getScene() === "home", api.getScene());
api.setWechat(true);

/* 3. 微信端没资料就弹门禁 */
env.HOST.api = {};
api.openGate();
ok("微信端没资料 → gate", api.getScene() === "gate", api.getScene());

/* 4. 真资料落库：昵称头像都进来，authWx=1，门禁自动放行 */
env.save.tut = 1;
api.applyWxProfile({ nickName: "林小满", avatarUrl: "https://mmbiz.qpic.cn/mmbiz/abc/0" }, false, true);
ok("真昵称落库", env.save.nick === "林小满", env.save.nick);
ok("头像存 https", env.save.avatar === "https://mmbiz.qpic.cn/mmbiz/abc/0", env.save.avatar);
ok("标记微信授权", env.save.authWx === 1);
ok("头像图开始加载", env.netAvatars.length === 1);
ok("门禁放行回首页", api.getScene() === "home", api.getScene());
ok("放行后资料已持久化", env.persisted > 0);

/* 5. 再次进入资料面板也不能自定义：手改 save.nick 后再授权会被微信资料覆盖 */
env.save.nick = "自己起的名";
api.applyWxProfile({ nickName: "林小满", avatarUrl: "https://mmbiz.qpic.cn/mmbiz/abc/0" }, false, true);
ok("自定义昵称被微信昵称覆盖", env.save.nick === "林小满", env.save.nick);

/* 6. 微信只回匿名资料：不卡人，用「微信用户+尾号」 */
env.save.authWx = 0; env.save.nick = "";
api.applyWxProfile({ nickName: "微信用户", avatarUrl: "" }, false, true);
ok("匿名资料也能进游戏", env.save.authWx === 1 && /^微信用户/.test(env.save.nick), env.save.nick);
ok("匿名昵称带 uid 尾号", /^微信用户[0-9a-z]{4}$/.test(env.save.nick), env.save.nick);

/* 7. 微信什么都没回：原地等待，不写脏数据 */
env.save.authWx = 0; env.save.nick = "";
api.applyWxProfile(null, false, true);
ok("空回调不写资料", env.save.nick === "" && env.save.authWx === 0);
ok("空回调给出重试提示", /再点一次/.test(api.getGateMsg()), api.getGateMsg());

/* 8. 新人授权完直接进教学 */
env.save.tut = 0; env.save.authWx = 0; env.save.nick = "";
api.setScene("gate");
api.applyWxProfile({ nickName: "小橘", avatarUrl: "https://x/b.png" }, false, true);
ok("新人授权后进新手教学", api.getScene() === "tut", api.getScene());

/* 9. 面板里不该再有自定义入口的调用 */
const panel = src.slice(src.indexOf("function drawProfile("), src.indexOf("/* 一键重置"));
ok("资料面板没有相册入口", !/pickAvatar\(/.test(panel));
ok("资料面板没有预设头像", !/setPresetAvatar\(/.test(panel));
ok("资料面板没有改昵称", !/rankRename\(/.test(panel));
ok("资料面板没有保存并上榜", !/保存并上榜/.test(panel));
ok("资料面板只留一键更新", /一键更新微信昵称和头像/.test(panel));

/* 10. 门禁面板不可关闭（没有 × / 遮罩关闭 / 先不设了） */
const gate = src.slice(gateStart, gateEnd);
ok("门禁没有关闭按钮", !/closeProfile|先不设了/.test(gate));
ok("门禁按钮文案是一键授权", /一键使用微信昵称和头像/.test(gate));

console.log("\n" + (fail ? "FAILED " + fail : "ALL PASS") + " (" + pass + ")");
process.exit(fail ? 1 : 0);
