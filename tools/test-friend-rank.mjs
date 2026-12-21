/* 好友榜数据通道（1.8.1）：好友明明玩过，榜上却只有自己 + 头像全是首字。
   这里把两条链路的硬要求钉成断言，避免以后再退回去：
     1) 主域必须勤写托管数据（进游戏/每局结束/打开好友榜），否则好友榜没原料
     2) 托管数据的 meta.av 必须能带 https 微信头像（以前只放内置预设，恒为空）
     3) 开放数据域画头像必须先看 meta.av，再看 avatarUrl，最后才是首字
     4) 关系链接口失败要能说清原因，不能只剩"空位" */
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

/* 1. uploadScore 写 meta.av 时走 avatarValue，而不是只认预设 */
const up = pick(main, "function uploadScore(", "const UP_MIN_GAP");
ok("uploadScore 存在", !!up);
ok("meta.av 用 avatarValue", /av:\s*avatarValue\(save\.avatar\)/.test(up));
ok("不再只认内置预设", !/av:\(presetId\(save\.avatar\)>=0/.test(up));

/* 2. avatarValue 认 https / 预设 / 云 fileID */
const avv = pick(main, "function avatarValue(", "/* 提交：");
ok("avatarValue 放行 https", /https\?:\\\/\\\//.test(avv) || /https\?/.test(avv), avv.replace(/\s+/g, " ").slice(0, 70));

/* 3. 勤写托管数据：节流函数 + 三个调用点 */
ok("有 uploadScoreSoon 节流", /function uploadScoreSoon\(\)/.test(main));
ok("节流有间隔判断", /const UP_MIN_GAP=2000;/.test(main) && /gap>=UP_MIN_GAP/.test(main), "1.9.4 起改成 2 秒最小间隔 + 排队补写");
ok("失败局也写托管数据", /function endMatch[\s\S]{0,400}uploadScoreSoon\(\)/.test(main));
ok("打开好友榜前补写", /function openRank[\s\S]{0,400}uploadScoreSoon\(\)/.test(main));
ok("启动时补写（有资料才写）", /hasWxProfile\(\)\) uploadScoreSoon\(\)/.test(main));
ok("授权落地立刻写", /function applyWxProfile[\s\S]{0,900}uploadScore\(\)/.test(main));

/* 4. 主域把自己的头像/昵称塞给开放数据域时也要带 https */
ok("me.a 用 avatarValue", /a:avatarValue\(save\.avatar\)/.test(main));

/* 5. 开放数据域：头像优先级 */
const av = pick(odc, "function drawAvatar(", "/* 主域拿不到真实微信头像");
ok("取 meta.av", /const avStr = String\(p\.av \|\| ''\)/.test(av));
ok("预设仍认", /const pid = presetId\(avStr\)/.test(av));
ok("https 头优先于 avatarUrl", /const url = \/\^https\?:\\\/\\\/\/i\.test\(avStr\) \? avStr : String\(p\.avatar \|\| ''\)/.test(av),
  av.split("\n").find(l => l.includes("const url"))?.trim());
ok("自己那行也走网络图", !/p\.self \? null : getAvatar/.test(av));

/* 6. 关系链失败要说原因，不能只剩空位 */
ok("记录 loadErr", /let loadErr = ''/.test(odc));
ok("fail 回填 loadErr", /loadErr = String\(\(e && \(e\.errMsg/.test(odc));
ok("空态区分失败", /好友数据没取到/.test(odc));
ok("空态带上原因", /drawText\(loadErr\.slice\(0, 40\)/.test(odc));

/* 7. 刚加入的好友不要显示"用时 --:--" */
ok("新好友有专属文案", /刚加入，还没开抢/.test(odc) && /const fresh = /.test(odc));

console.log("\n" + (fail ? "FAILED " + fail : "ALL PASS") + " (" + pass + ")");
process.exit(fail ? 1 : 0);
