/* 好友榜"好友互相看不到"（1.9.2）：根因是没申请 scope.WxFriendInteraction。
   官方文档两条硬规则：
     1) wx.getFriendCloudStorage 需要 scope.WxFriendInteraction（"使用你的微信朋友信息"）授权；
     2) 该接口只在开放数据域可用，而开放数据域没有 UI，授权框弹不出来 —— 必须主域先要。
   这份脚本把授权链路的每一环钉住，避免以后又退回"榜上只有自己"。 */
import fs from "node:fs";
import path from "node:path";

const root = process.argv[2] || process.cwd();
const main = fs.readFileSync(path.join(root, "src", "game.js"), "utf8");
const odc = fs.readFileSync(path.join(root, "src", "open-data", "wechat.js"), "utf8");

let pass = 0, fail = 0;
const ok = (name, cond, extra) => {
  if (cond) { pass++; console.log("PASS " + name + (extra ? "  => " + extra : "")); }
  else { fail++; console.log("FAIL " + name + (extra ? "  => " + extra : "")); }
};
const pick = (src, from, to) => {
  const a = src.indexOf(from);
  const b = src.indexOf(to, a + 1);
  return a < 0 ? "" : src.slice(a, b < 0 ? src.length : b);
};

/* 1. 主域必须主动申请 scope.WxFriendInteraction */
ok("声明 FR_SCOPE", /const FR_SCOPE\s*=\s*"scope\.WxFriendInteraction"/.test(main));
const state = pick(main, "function frAuthState(", "function openFriendSetting(");
const auth = pick(main, "function askFriendAuth(", "function openFriendSetting(");
ok("askFriendAuth 存在", !!auth);
ok("先读 getSetting 授权状态", /api\.getSetting\(/.test(state));
ok("已授权直接放行", /v===true[\s\S]{0,120}frAuth="ok"/.test(auth));
ok("调用 wx.authorize 要授权", /api\.authorize\(\{\s*scope:FR_SCOPE/.test(auth));
ok("拒绝要落到 deny", /frAuth=ok\?"ok":\(why\?"deny":"unknown"\)/.test(auth));
ok("有防抖，不会连弹", /frAskBusy\|\|Date\.now\(\)-\(frAuthAt\|\|0\)<3000/.test(auth));
ok("工具/老库没有 scope 不算用户拒绝", /not support\|unsupported\|invalid scope/.test(auth));

/* 2. 拒绝后只能去设置页拉回来 */
const oset = pick(main, "function openFriendSetting(", "function openRank(");
ok("openFriendSetting 存在", !!oset);
ok("用 wx.openSetting 引导", /api\.openSetting\(/.test(oset));
ok("回来检查授权并刷新榜", /s\[FR_SCOPE\]===true[\s\S]{0,160}rankSent=false/.test(oset));

/* 3. 进榜/切好友榜这两个时机都要触发授权 */
const orank = pick(main, "function openRank(", "/* ===================== 微信资料门禁");
ok("打开排行榜就申请授权", /askFriendAuth\(/.test(orank));
ok("切到好友榜 tab 也申请", /Rank\.tab=1; rankSent=false;[\s\S]{0,240}askFriendAuth\(/.test(main));

/* 4. 授权状态必须传给开放数据域，且变化要触发重发 */
ok("postMessage 带 auth", /nick:String\(save\.nick\|\|""\),auth:frAuth/.test(main));
ok("auth 参与重发指纹", /String\(save\.avatar\|\|""\),frAuth\]\.join/.test(main));

/* 5. 空榜要有一条能点的出路，不能只留空位 */
ok("面板有授权提示条", /frAuth==="deny" \|\| frErr/.test(main));
ok("提示条可点击拉起设置", /openFriendSetting\(function\(\)\{ frErr=""; rankSent=false/.test(main));

/* 6. 子域把失败原因回传主域（只有主域能弹授权/拉设置） */
ok("子域 fail 回传 frerr", /wx\.postMessage\(\{ type: 'frerr', msg: loadErr \}\)/.test(odc));
ok("子域成功回传 frok", /wx\.postMessage\(\{ type: 'frok' \}\)/.test(odc));
ok("主域收 frerr/frok", /m\.type==="frerr"[\s\S]{0,200}m\.type==="frok"/.test(main));
ok("子域保存 view.auth", /view\.auth = msg\.auth/.test(odc));

/* 7. 空态文案要把"没授权"和"真没好友"说开 */
const empty = pick(odc, "if (!list.length) {", "const footer = 26");
ok("空态区分授权问题", /view\.auth === 'deny'/.test(empty));
ok("空态给出去开启的指引", /使用你的微信朋友信息/.test(empty));
ok("真没好友时说清为什么", /也玩过本游戏|已读到 0 位好友/.test(empty));
ok("空态仍给出拉人进来的路", /分享|卡片发过去/.test(empty));

/* 8. 写托管数据要留下线索：失败记 errLog + 补写一次，成功要记状态（好友榜诊断条靠它） */
ok("setUserCloudStorage 失败记 errLog", /setUserCloudStorage\(\{[\s\S]{0,200}fail:function\(e\)\{[\s\S]{0,160}errLog\(/.test(main));
ok("setUserCloudStorage 成功记 upScoreState", /success:function\(\)\{\s*upScoreState="ok"/.test(main));
ok("托管状态变量已声明", /let frSelfKv = -1;/.test(main) && /let upScoreState = "unknown";/.test(main));
ok("主域收 selfkv 回传", /m\.type==="selfkv"[\s\S]{0,80}frSelfKv/.test(main));
ok("好友榜给出重传入口", /你的成绩还没传到微信/.test(main));
/* 官方硬限制：开放数据域不能向主域发送消息。所以既不能加回传，也不能靠回传做判断 */
ok("子域没有依赖回传上报自己", !/reportSelf/.test(odc));
ok("主域记录了官方单向通道限制", /开放数据域不能向主域发送消息/.test(main));

/* 9. 隐私指引口径：好友信息只用于排行榜，且只来自微信 */
ok("仍不允许自定义昵称头像", /只使用微信昵称和头像/.test(main));

/* 10. 取不到数据不能永远停在"正在取成绩…"：子域超时兜底 + 主域卡住兜底 */
ok("子域 load 有超时兜底", /setTimeout\(function \(\) \{\s*if \(settled\) return/.test(odc), "2600ms");
ok("子域超时说清原因", /没等到好友数据/.test(odc));
ok("主域不再用超时假警报", !/const frStuck = frWaitT>3\.2/.test(main));
ok("兜底计时不被尺寸重置清掉", /frWaitT\+=dt/.test(main) && /rankEmpty=0; frWaitT=0;/.test(main));
ok("只有拒过才弹授权条", /if\(IS_WECHAT && \(frAuth==="deny" \|\| frErr\)\)/.test(main));
ok("unknown 时不再挂'好友成绩还没回来'", !/fillText\("好友成绩还没回来"/.test(main));
ok("托管写入失败才提示重传", /upScoreState==="fail"/.test(main));
ok("子域能取到数据即视为已授权", /m\.type==="frok"\)\{ frErr=""; frAuth="ok"; \}/.test(main));
ok("未问过时点提示先弹授权再兜设置页", /askFriendAuth\(function\(ok\)\{[\s\S]{0,220}openFriendSetting/.test(main));

console.log(`\n${pass} PASS / ${fail} FAIL`);
process.exit(fail ? 1 : 0);
