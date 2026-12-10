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

rep("ver-head", "**v1.2.1**（2026-12）", "**v1.2.2**（2026-12）");
rep("ver-list", "## 功能清单（v1.2.1）", "## 功能清单（v1.2.2）");
rep("ver-cmd", "node build.mjs --version 1.2.1", "node build.mjs --version 1.2.2", true);
rep("ver-upload", "-v 1.2.1 -d", "-v 1.2.2 -d", true);
rep("ver-zip", "bfmcat-portal-v1.2.1.zip", "bfmcat-portal-v1.2.2.zip", true);

rep("cat-row", "| 橘猫 | 0 | 标准款，尾巴像弹簧 |",
 "| 橘猫 | 0 | 标准款：圆眼浓眉 + 粉鼻 + 绿钉项圈金铃 + 白袜 + 浅色尾尖 |");
rep("blocky-row", "| 方块猫 | 180 | 追尾巴是直角转弯 |",
 "| 方块猫 | 180 | 追尾巴是直角转弯，同样配绿钉项圈金铃 |");

rep("art-note",
"> 造型说明：全部为 Canvas 手绘的**原创「元气猫」结构语言**（发箍/呆毛/腮红/披风/铃铛/耳机/护目镜），不复制任何商业游戏角色，避免 IP 与审核风险。",
`> 造型说明：全部为 Canvas 手绘的**原创「元气猫」结构语言**（发箍/呆毛/腮红/披风/铃铛/耳机/护目镜），不复制任何商业游戏角色，避免 IP 与审核风险。

v1.2.2 的猫脸按**矢量卡通猫**的通用画法重做（不是临摹任何一张图）：白眼球 19.6×20.4 配大圆黑瞳和双高光、一对拱形浓眉、粉色圆角三角鼻、上下两瓣白吻 + 下巴、人中线与微笑嘴线；身体上加绿底菱形铆钉项圈 + 带高光金铃铛、前后脚奶白「白袜子」、尾根加粗并在尾尖接浅奶油色。`);

fs.writeFileSync(file, t, "utf8");
console.log(log.join("\n"));
if (bad) { console.error(bad + " 条失败"); process.exit(1); }
console.log("README updated");
