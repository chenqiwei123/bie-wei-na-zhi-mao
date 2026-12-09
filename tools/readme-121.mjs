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

rep("ver-head", "- 当前版本：**v1.2.0**（2026-12）", "- 当前版本：**v1.2.1**（2026-12）");
rep("ver-list", "## 功能清单（v1.2.0）", "## 功能清单（v1.2.1）");
rep("ver-cmd", "node build.mjs --version 1.2.0", "node build.mjs --version 1.2.1", true);
rep("ver-upload", '-v 1.2.0 -d "说明"', '-v 1.2.1 -d "说明"', true);
rep("ver-zip", "bfmcat-portal-v1.2.0.zip", "bfmcat-portal-v1.2.1.zip", true);

/* 排行榜能力说明，替换原来那一行表格 */
rep("rank-row",
"| 好友排行榜 | 开放数据域 | 开放数据域 | 无，显示「本端暂不支持好友榜」 | 无，显示「网页版没有好友榜」 |",
"| 好友排行榜 | 开放数据域（好友榜 + 自己成绩高亮） | 开放数据域 | 无，显示「本端暂不支持好友榜」 | 无，显示「网页版没有好友榜」 |");

/* 在平台能力表后补排行榜机制小节 */
rep("rank-block",
"| 激励视频续时 | 已接流量主 `adunit-895fb314628131c2`（看完 +15 s） | 待填广告位 ID | 未接，直接送续时 | PWA 直接送；portal 走 CrazyGames rewarded，失败也放行 |",
`| 激励视频续时 | 已接流量主 \`adunit-895fb314628131c2\`（看完 +15 s） | 待填广告位 ID | 未接，直接送续时 | PWA 直接送；portal 走 CrazyGames rewarded，失败也放行 |

### 好友排行榜怎么用（v1.2.1 修正）

- **上传时机**：每次开局进榜先上传一次，每局结束（不管输赢）再上传一次，所以失败局也会留成绩，自己不会「榜上无名」。
- **上传字段**：KV 双键 —— \`best\`（\`{wxgame:{score,update_time}}\`，score = 累计星数）与 \`fish\`（累计抢到的鱼数）。榜单按 \`fish\` 排序，名次口径＝**抢到鱼越多越靠前**，和文案一致。
- **开放数据域**：\`getFriendCloudStorage({keyList:['best','fish']})\` 拉好友 + \`getUserCloudStorage\` 拉自己，两路都回来后统一渲染；自己在榜上那一行用橙色底高亮，昵称下面加一行「鱼 N」。
- **刷新按钮**：排行榜右上角圆形 \`↻\`，点一下重新上传 + 重新拉取，用来解决「拉取失败/数据没同步」。
- **真机限制**：微信开发者工具里 \`getFriendCloudStorage\` 经常返回空数组（官方限制），必须真机 + 有玩过的好友才会出现数据；空态文案已区分「正在拉取…」「只有玩过的好友才会出现在这里」「拉取失败，点 ↻ 重试」。`);

/* 文末补代码加固章节 */
t = t.replace(/\n---\n/, "\n---\n");
rep("fortify-anchor",
"## 对局规则（数值表）",
`## 代码加固（微信小游戏）

微信后台会提示「代码未加固」，走官方 \`minigame-code-fortify-cli\`（Node ≥ 17.5）即可，配置与密钥都放 \`_fortify/\`，不塞进小游戏包。

1. 生成密钥对：\`ssh-keygen -t rsa -b 2048 -f id_rsa\`，再 \`ssh-keygen -f id_rsa.pub -e -m PKCS8 > pub.pem\`。
2. \`id_rsa.conf\`：\`[appid]\` + \`[private_key]\`（PEM 私钥全文）。
3. \`code.fortify.config.json\`：\`watermark.files\` 与 \`obfuscation.tasks[{level:3, files}]\` 都只针对 \`game.js\`。
4. 管理员在 MP 后台「开发支持 → 研发工具箱 → 密钥管理」登记 \`pub.pem\` 公钥，未登记会报 \`-10000404 没有配置公钥\`。
5. \`node run_fortify.js\` 调 \`protect(WORK, OUT, {secretConfigPath, protectConfigPath})\`，产物在 \`_fortify/output/\`。
6. 加固包与 \`game.js.map\` 一起提审；**加固后的代码不能再改**，以后每改一次源码都要重新构建 + 重新加固。

## 对局规则（数值表）`);

fs.writeFileSync(file, t, "utf8");
console.log(log.join("\n"));
if (bad) { console.error(bad + " 条失败"); process.exit(1); }
console.log("README updated");
