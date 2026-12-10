import fs from "node:fs";
const file = "D:/AI/game/bie-wei-na-zhi-mao-source/README.md";
let t = fs.readFileSync(file, "utf8");
const log = []; let bad = 0;
function rep(name, a, b, all = false) {
  const n = t.split(a).length - 1;
  if (n === 0) { log.push("FAIL " + name); bad++; return; }
  if (!all && n !== 1) { log.push("FAIL " + name + " 命中" + n); bad++; return; }
  t = t.split(a).join(b); log.push("ok   " + name + " ×" + n);
}
rep("ver-head", "**v1.2.2**（2026-12）", "**v1.2.3**（2026-12）");
rep("ver-list", "## 功能清单（v1.2.2）", "## 功能清单（v1.2.3）");
rep("ver-cmd", "node build.mjs --version 1.2.2", "node build.mjs --version 1.2.3", true);
rep("ver-upload", "-v 1.2.2 -d", "-v 1.2.3 -d", true);
rep("ver-zip", "bfmcat-portal-v1.2.2.zip", "bfmcat-portal-v1.2.3.zip", true);
rep("art-line",
"v1.2.2 的猫脸按**矢量卡通猫**的通用画法重做（不是临摹任何一张图）：白眼球 19.6×20.4 配大圆黑瞳和双高光、一对拱形浓眉、粉色圆角三角鼻、上下两瓣白吻 + 下巴、人中线与微笑嘴线；身体上加绿底菱形铆钉项圈 + 带高光金铃铛、前后脚奶白「白袜子」、尾根加粗并在尾尖接浅奶油色。",
`v1.2.2 的猫脸按**矢量卡通猫**的通用画法重做（不是临摹任何一张图）：白眼球 19.6×20.4 配大圆黑瞳和双高光、一对拱形浓眉、粉色圆角三角鼻、上下两瓣白吻 + 下巴、人中线与微笑嘴线；身体上加绿底菱形铆钉项圈 + 带高光金铃铛、前后脚奶白「白袜子」、尾根加粗并在尾尖接浅奶油色。

v1.2.3 收口：项圈带加粗到 12 px 并下移 6 px（游戏实际尺寸下能看清绿带 + 4 颗菱形铆钉 + r12.4 金铃铛）；躯干轮廓改成「肩宽 - 腰收 - 臀圆」（左肩 -38、右肩 42、腰 42、底 29，底部加宽到 5 px 收口），胸毛块跟随新轮廓；删掉会和眉毛连成一条的额头竖纹，改为头顶三根短呆毛；腮红从白色口鼻上挪到两颊毛面。`);
fs.writeFileSync(file, t, "utf8");
console.log(log.join("\n"));
if (bad) { console.error(bad + " 条失败"); process.exit(1); }
console.log("README updated");
