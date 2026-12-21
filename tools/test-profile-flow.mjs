/* 真跑 wxProfileFlow 的分支：把函数从 game.js 抽出来，喂不同的 mock 微信接口，
   检查每条平台路径都给出预期的 {ok,why}。不带 GUI，但确实执行了真实代码。 */
import fs from "node:fs";
import path from "node:path";

const root = process.argv[2] || process.cwd();
const src = fs.readFileSync(path.join(root, "src", "game.js"), "utf8");

const start = src.indexOf("function wxProfileFlow(");
const end = src.indexOf("/* 已授权后的静默刷新");
if (start < 0 || end < 0) { console.log("EXTRACT FAIL", start, end); process.exit(1); }
const code = src.slice(start, end);
const factory = new Function(code + "\nreturn wxProfileFlow;");
const wxProfileFlow = factory();

const mk = (o) => {
  const api = {};
  if (o.privacy !== undefined) api.requirePrivacyAuthorize = (c) => setTimeout(() => o.privacy ? c.success() : c.fail({ errMsg: "requirePrivacyAuthorize:fail privacy not agreed" }), 0);
  if (o.setting !== undefined) api.getSetting = (c) => setTimeout(() => o.setting === null ? c.fail({ errMsg: "getSetting:fail" }) : c.success({ authSetting: o.setting }), 0);
  if (o.userInfo !== undefined) api.getUserInfo = (c) => setTimeout(() => o.userInfo ? c.success({ userInfo: o.userInfo }) : c.fail({ errMsg: "getUserInfo:fail auth deny" }), 0);
  if (o.btn) api.createUserInfoButton = () => ({ destroy() {}, onTap() {} });
  return api;
};

const run = (api) => new Promise((res) => wxProfileFlow(api, res));

const cases = [
  ["已授权 + 真资料", mk({ setting: { "scope.userInfo": true }, userInfo: { nickName: "阿橘", avatarUrl: "https://x/a.png" } }), { ok: true, nick: "阿橘" }],
  ["已授权但匿名", mk({ setting: { "scope.userInfo": true }, userInfo: { nickName: "微信用户", avatarUrl: "" } }), { ok: false, why: "anon" }],
  ["已授权但取资料失败", mk({ setting: { "scope.userInfo": true }, userInfo: null }), { ok: false, why: "deny" }],
  ["未授权 + 有原生按钮", mk({ setting: {}, userInfo: null, btn: true }), { ok: false, why: "needbtn" }],
  ["未授权 + 没按钮", mk({ setting: {}, userInfo: null }), { ok: false, why: "nobtn" }],
  ["隐私未同意", mk({ privacy: false, setting: { "scope.userInfo": true }, userInfo: { nickName: "阿橘" } }), { ok: false, why: "privacy" }],
  ["隐私同意后已授权", mk({ privacy: true, setting: { "scope.userInfo": true }, userInfo: { nickName: "小橘", avatarUrl: "https://x/b.png" } }), { ok: true, nick: "小橘" }],
  ["隐私同意后未授权", mk({ privacy: true, setting: {}, btn: true }), { ok: false, why: "needbtn" }],
  ["完全没有 api", null, { ok: false, why: "noapi" }],
  ["getSetting 报错", mk({ setting: null, btn: true }), { ok: false, why: "needbtn" }],
];

let bad = 0;
for (const [name, api, want] of cases) {
  const got = await run(api);
  const okWhy = want.ok ? (got.ok === true && got.nick === want.nick) : (got.ok === false && got.why === want.why);
  if (!okWhy) bad++;
  console.log((okWhy ? "PASS " : "FAIL ") + name.padEnd(18, " ") + " => " + JSON.stringify(got));
}
console.log(bad === 0 ? "\nALL PASS (" + cases.length + ")" : "\n" + bad + " FAILED");
process.exit(bad === 0 ? 0 : 1);
