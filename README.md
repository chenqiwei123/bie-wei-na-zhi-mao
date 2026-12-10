# 不许抢我的鱼 · 水面抢鱼 —— 四端同源工程

一份源码，同时产出微信 / 抖音 / 支付宝三个小游戏包，外加一个可直接装到桌面的网页版（PWA）。

- 当前版本：**v1.2.5**（2026-12，微信包已加固）
- 线上网页版：https://chenqiwei123.github.io/bie-wei-na-zhi-mao/
- 微信小游戏 AppID：`wx75e45c204e4b3cae`
- 源码分支 `source`，发布分支 `main`（GitHub Pages 根）

## 目录

```
src/game.js              唯一主源码（改这个）
src/adapter-head.js      平台适配层（三家 API 差异收敛，一般不用改）
src/open-data/           开放数据域：wechat.js / douyin.js（支付宝没有）
src/audio/               教学配音 tut_t1..t4.mp3
src/pwa/                 网页版外壳：index.html（浏览器 wx 兼容层）/ privacy.html / manifest / sw.js / icons
src/portal/index.html    网页平台提交包外壳（CrazyGames SDK）
native/                  iOS 壳工程（Capacitor），编译需 macOS + Xcode
platforms.json           四端目录、AppID、版本号、网页版发布配置
build.mjs                打包脚本
tools/verify.mjs         三端冒烟验证（node vm + 假宿主）
tools/serve.mjs          本地预览服务器（默认 127.0.0.1:8123，指向 pwa/）
tools/publish.mjs        构建 + 推送网页版到 GitHub Pages
tools/sync-source.mjs    把源码推送到 GitHub source 分支
tools/make-native.mjs    把 pwa/ 同步进 native/www
tools/shot-harness.html  截图/调试面板（见「截图与调试」）

wechat-minigame/         构建产物：微信工程
douyin-minigame/         构建产物：抖音工程
alipay-minigame/         构建产物：支付宝工程
pwa/                     构建产物：网页可安装版
portal/                  构建产物：网页平台提交包
```

`*-minigame/`、`pwa/`、`portal/` 里的文件都是生成的，别直接改，会被下一次 build 覆盖。

---

## 功能清单（v1.2.5）

### 一、核心玩法

- 竖屏单手操作，猫在岸上、鱼在水里，玩家只做一件事：**等鱼跃出水面，点中它**。
- 水里的鱼点不得，点一下只会把鱼吓跑（游得更快），逼玩家等「跃出」窗口。
- 每条跃出的鱼身上有**收缩绿环**，环缩完＝落回水里，抢在缩完前点头部才计数。
- 猫会锁定某条鱼（虚线从猫爪连到鱼），线头碰到鱼＝被猫抢走，连击清零并扣时间。
- **临界挣脱**：猫爪快碰到的最后 0.15 s 内点中会进入拔河，再点一下挣脱，额外 +2 连击（三星条件之一）。
- 连击系统：连续抢到不断则连击数累加，断一次清零；连击数直接进结算与星级评价。
- 抢够本关 `target` 条即过关（0.55 s 延迟播完猫崩溃动画），倒计时归零则按目标判定胜负。

### 二、关卡与难度曲线（12 关，4 个章节）

| 章 | 关卡 | 主题 | 关卡名 | 本关新东西 |
| --- | --- | --- | --- | --- |
| 浅滩 | 1 | 点中第一条跳出来的鱼 | 试水 | 基础点鱼 + 绿环 |
| 浅滩 | 2 | 绿环缩完之前出手 | 顺流 | 绿环收得更快 |
| 浅滩 | 3 | 水里的鱼点不得 | 浪头 | 误点惩罚明确化 |
| 急流 | 4 | 鱼游得更快了 | 抢食 | 游速提升 |
| 急流 | 5 | 水面响了，鱼没出来 | 假动作 | 假跳出（`fakeP` 30%） |
| 急流 | 6 | 猫爪开始抢鱼 | 猫上桌 | 猫爪介入抢鱼 |
| 漩涡 | 7 | 两条鱼错开 0.2–0.6 秒跳 | 双鱼出水 | 双鱼同场（`doubleP` 40%） |
| 漩涡 | 8 | 先抢先出来的那条 | 夹击 | 双鱼 + 猫爪夹击 |
| 漩涡 | 9 | 两条都别放走 | 手忙脚乱 | 双鱼高密度 |
| 猫窝 | 10 | 猫爪落空是假动作 | 虚晃一爪 | 猫咪 feint（`feintP` 32%） |
| 猫窝 | 11 | 猫抢得更狠了 | 贴身 | 猫爪更快更近 |
| 猫窝 | 12 | 12 关全押在这一局 | 决战 | 全部机制叠加 |

- 章节名与关卡名体现在三处：路线图左侧竖排章节名、开局横幅（章节 mark + 关卡名 + 一句提示）、结算页的「下一关」预告。
- 路线图 `drawMap()` 3 列 4 行蛇形排布，按 `save.maxLevel` 解锁、按 `save.stars` 画星，顶部常驻「通关 x/12 ★N · 下一站 第N关 <名字>」。

### 三、双鱼出水机制（v1.1.9 重点调整）

- 第 7 关起 `doubleP=40%` 概率一局里出现两条鱼同时在场。
- 两条鱼**不再几乎同时出水**：`scheduleJump()` 给第一只 `0–0.05 s` 延迟、第二只再叠 `0.20–0.55 s`，实测出水间隔落在 **0.2–0.6 秒**。
- 两条鱼分配左右两个跳点（`lane` 交替 `.57 / .82`），落点横向拉开，不再挤在一处。
- 双鱼的滞空时间被托底到 **≥0.64 s**，保证人类来得及反应；对应文案在玩法页第 6 条、第 7 关横幅、关卡名提示里三处同步。
- 目标就是「先冒头的那条先抢」：制造紧张感，而不是同时点两下的手忙脚乱。

### 四、成长与奖励

- **鱼骨货币**：抢到鱼即累积，用于商店解锁皮肤。
- **首通奖励**：某关第一次通关额外 +20 鱼骨（`save.stars[lv]` 由 0 变非 0 时触发）。
- **章节宝箱**：每 3 关（第 3/6/9/12 关）首次达成即 +50 鱼骨，用 `save.chapterGift` 记账，只发一次。
- **星级**：过关 1 星；猫吃到 ≤2 条 2 星；猫一条没吃到且至少 1 次临界挣脱 3 星。
- **结算页**给出下一关的具体预告（关卡名 + 一句新机制提示），把「再来一局」变成「想知道下一关什么样」。
- 结算页三小按钮：`刷三星/重打本关`、`晒成绩`、`路线`。

### 五、皮肤（8 猫 × 7 鱼）

猫皮肤（`CATS`）：

| 皮肤 | 价格 | 设定 |
| --- | --- | --- |
| 橘猫 | 0 | 标准款：圆眼浓眉 + 粉鼻 + 绿钉项圈金铃 + 白袜 + 浅色尾尖 |
| 秃头猫 | 120 | 头顶反光，越急越亮 |
| 方块猫 | 180 | 追尾巴是直角转弯，同样配绿钉项圈金铃 |
| 肌肉猫 | 240 | 爪比脑袋还大 |
| 樱花猫 | 300 | 猫耳发箍 + 呆毛 + 腮红 + 紫披风 + 铃铛 |
| 电玩猫 | 360 | 耳机 + 耳罩灯 + 深蓝披风 + 粉铃铛 |
| 机甲猫 | 420 | 银蓝装甲 + 侧板 + 天线 + 橙铃铛 |
| 爆弹猫 | 480 | 白色猫耳头巾 + 金护目镜 + 火焰刘海 + 棕红皮夹克 + 虎斑尾 + 皮靴 |

> 造型说明：全部为 Canvas 手绘的**原创「元气猫」结构语言**（发箍/呆毛/腮红/披风/铃铛/耳机/护目镜），不复制任何商业游戏角色，避免 IP 与审核风险。

v1.2.2 的猫脸按**矢量卡通猫**的通用画法重做（不是临摹任何一张图）：白眼球 19.6×20.4 配大圆黑瞳和双高光、一对拱形浓眉、粉色圆角三角鼻、上下两瓣白吻 + 下巴、人中线与微笑嘴线；身体上加绿底菱形铆钉项圈 + 带高光金铃铛、前后脚奶白「白袜子」、尾根加粗并在尾尖接浅奶油色。

v1.2.3 收口：项圈带加粗到 12 px 并下移 6 px（游戏实际尺寸下能看清绿带 + 4 颗菱形铆钉 + r12.4 金铃铛）；躯干轮廓改成「肩宽 - 腰收 - 臀圆」（左肩 -38、右肩 42、腰 42、底 29，底部加宽到 5 px 收口），胸毛块跟随新轮廓；删掉会和眉毛连成一条的额头竖纹，改为头顶三根短呆毛；腮红从白色口鼻上挪到两颊毛面。
v1.2.4：猫爪爪面补三趾分缝与粉色肉垫（抢鱼时能看出是爪不是圆头）；鱼出水的水花加强——水珠数量 ×1.6、每 4 颗一颗大白沫泡、涟漪由 1 圈改 2 圈（11 px 与 6 px 同发）。
v1.2.5：微信包走官方代码加固（水印 + 混淆 level 3），wechat-minigame/game.js 由 145 KB 变为 256 KB 混淆体，明文源仍在 src/game.js。

鱼皮肤（`FOODS`）：

| 皮肤 | 价格 | 设定 |
| --- | --- | --- |
| 银鳞鱼 | 0 | 最常见的河鱼 |
| 珊瑚鱼 | 60 | 尾鳍偏红 |
| 金鳞鱼 | 90 | 光一照就发亮 |
| 锦鲤 | 120 | 抢到它算运气 |
| 星空鱼 | 180 | 深蓝鳞片，冷青瞳孔 |
| 糖果鱼 | 240 | 粉白相间，像颗软糖 |
| 青花鱼 | 300 | 白底青纹，尾鳍描边 |

- 商店 `drawShop()` 自适应行高（>5 件走 58 px 紧凑行），7 件商品在 500×932 内完整显示，无需滚动。
- 皮肤只改颜色/配件，**不改碰撞与判定**，避免影响手感与关卡平衡。

### 六、表现层

- 全 Canvas 手绘：猫（尾巴/腿/身体/头/耳/口鼻/胡须 + 皮肤配件）、鱼（背/腹/鳍/瞳孔）、猫爪影、水花、涟漪。
- 猫的待机动画：呼吸整体浮动（±1.9 px）、随机眨眼（3.1–5.8 s 一次，0.13 s）、耳朵随机抽动、尾巴摆动（含虎斑分节）。表演动作期间自动关闭眨眼与浮动，避免抖动。
- 音效：WebAudio 实时合成（点中、连击、猫抢、挣脱、过关、点击），微信端可用；抖音/支付宝降级静音。
- 教学配音：`tut_t1..t4.mp3` 四段引导语音 + 图文引导页（`HOW_RULES` 7 条规则）。
- 开局横幅：每关进关 1.5 s 冻结水面，居中偏上（HUD 下方 104 px）显示「第 N 关 · 章节 / 关卡名 / 一句新机制提示」，不遮挡猫脸。
- 结算卡片：三星动画（末星带缩放）、评价文案、4 行明细、下一关预告、主按钮 + 三小按钮。
- 失败页：可「看广告/直接续 15 秒」，整局一次，续时不清空已抢的鱼骨。

### 七、平台能力

| 能力 | 微信 | 抖音 | 支付宝 | 网页版 |
| --- | --- | --- | --- | --- |
| 画布 / 触摸 | 支持 | 支持 | 支持 | 支持（窗口变化自动重排） |
| 本地存档 | `getStorageSync(key)` | 同左 | `getStorageSync({key}).data`（适配层已转换） | `localStorage` |
| 实时合成音效 | 支持（WebAudio） | 无 WebAudio，走静音 | 无 WebAudio，走静音 | 支持（首次点击解锁） |
| 教学语音 mp3 | 支持 | 支持 | 支持（路径加了前导 `/`，需真机确认） | 支持 |
| 好友排行榜 | 开放数据域（好友榜 + 自己成绩高亮） | 开放数据域 | 无，显示「本端暂不支持好友榜」 | 无，显示「网页版没有好友榜」 |
| 分享 | `shareAppMessage` | 同左 | 无接口，提示用右上角菜单 | `navigator.share`，不支持则复制链接 |
| 激励视频续时 | 已接流量主 `adunit-895fb314628131c2`（看完 +15 s） | 待填广告位 ID | 未接，直接送续时 | PWA 直接送；portal 走 CrazyGames rewarded，失败也放行 |

### 好友排行榜怎么用（v1.2.1 修正）

- **上传时机**：每次开局进榜先上传一次，每局结束（不管输赢）再上传一次，所以失败局也会留成绩，自己不会「榜上无名」。
- **上传字段**：KV 双键 —— `best`（`{wxgame:{score,update_time}}`，score = 累计星数）与 `fish`（累计抢到的鱼数）。榜单按 `fish` 排序，名次口径＝**抢到鱼越多越靠前**，和文案一致。
- **开放数据域**：`getFriendCloudStorage({keyList:['best','fish']})` 拉好友 + `getUserCloudStorage` 拉自己，两路都回来后统一渲染；自己在榜上那一行用橙色底高亮，昵称下面加一行「鱼 N」。
- **刷新按钮**：排行榜右上角圆形 `↻`，点一下重新上传 + 重新拉取，用来解决「拉取失败/数据没同步」。
- **真机限制**：微信开发者工具里 `getFriendCloudStorage` 经常返回空数组（官方限制），必须真机 + 有玩过的好友才会出现数据；空态文案已区分「正在拉取…」「只有玩过的好友才会出现在这里」「拉取失败，点 ↻ 重试」。

---

## 代码加固（微信小游戏）

微信后台会提示「代码未加固」，走官方 `minigame-code-fortify-cli`（Node ≥ 17.5）即可，配置与密钥都放 `_fortify/`，不塞进小游戏包。

1. 生成密钥对：`ssh-keygen -t rsa -b 2048 -f id_rsa`，再 `ssh-keygen -f id_rsa.pub -e -m PKCS8 > pub.pem`。
2. `id_rsa.conf`：`[appid]` + `[private_key]`（PEM 私钥全文）。
3. `code.fortify.config.json`：`watermark.files` 与 `obfuscation.tasks[{level:3, files}]` 都只针对 `game.js`。
4. 管理员在 MP 后台「开发支持 → 研发工具箱 → 密钥管理」登记 `pub.pem` 公钥，未登记会报 `-10000404 没有配置公钥`。
5. `node run_fortify.js` 调 `protect(WORK, OUT, {secretConfigPath, protectConfigPath})`，产物在 `_fortify/output/`。
6. 加固包与 `game.js.map` 一起提审；**加固后的代码不能再改**，以后每改一次源码都要重新构建 + 重新加固。

## 对局规则（数值表）

每关由 `levelCfg(lv)` 给出三个数：`target` 目标条数、`time` 初始秒数、`penalty` 猫每抢走一条扣的秒数。

| 关卡 | 目标 | 初始秒 | 每条扣 |
| --- | --- | --- | --- |
| 1–3 | 6 | 40 | 3 s |
| 4–6 | 7 | 40 | 4 s |
| 7–9 | 8 | 42 | 4 s |
| 10–12 | 9 | 44 | 5 s |
| 12+ | 10 | 46 | 6 s |

其余隐含参数：`itv` 出鱼间隔、`airT` 滞空、`lockP` 猫锁定概率、`pawSp` 猫爪速度、`fakeP` 假跳出（≥5 关 30%）、`doubleP` 双鱼（≥7 关 40%）、`feintP` 猫爪虚晃（≥10 关 32%）。

- 猫抢鱼不再直接判负，而是 `Game.tLeft -= penalty`，时间条闪红并飘 `-N 秒`。
- 时间归零 → `onTimeUp()`：`caught >= target` 过关，否则 `endMatch("time")` 结算失败。
- 抢够 `target` 也可提前过关（0.55 s 延迟，播完猫崩溃动画）。

---

## 改内容的标准流程

```powershell
cd D:\AI\game\bie-wei-na-zhi-mao-source
# 1. 改 src/game.js
# 2. 三端冒烟自测（必须全 ok:true）
node tools/verify.mjs wx
node tools/verify.mjs tt
node tools/verify.mjs my
# 3. 出五端包，顺手把版本号往前推
node build.mjs --version 1.2.5
# 4. 分别上传
```

只出一端：`node build.mjs --only alipay`。可出端：`wechat / douyin / alipay / web / portal`。

## 网页版（PWA）预览

```powershell
node tools/serve.mjs 8123          # 起本地服务，目录默认 pwa/
# 浏览器打开 http://127.0.0.1:8123/
```

手机和电脑都能玩，Chrome / Edge 地址栏会出现「安装」按钮，iOS Safari 用「添加到主屏幕」。
`sw.js` 做了离线缓存（页面和 game.js 先网络后缓存，图标音频先缓存），断网也能进游戏。

一条命令重新构建并发布（凭据走本机已存的 github.com 凭据）：

```powershell
node tools/publish.mjs            # 构建 web 端 + 推到 GitHub Pages
node tools/publish.mjs --no-build # 只发布现有 pwa/
```

仓库 `chenqiwei123/bie-wei-na-zhi-mao`，Pages 源是 `main` 根目录，30–60 秒生效；浏览器缓存 `max-age=600`，验证新版要带 `?cb=时间戳`。

## 上传

- 微信：`& "路径\微信web开发者工具\cli.bat" upload --project .\wechat-minigame -v 1.2.5 -d "说明"`
- 抖音：抖音开发者工具打开 `douyin-minigame` 点「上传」（命令行 `tmg upload`，需先 `tmg login`）
- 支付宝：支付宝开发者工具打开 `alipay-minigame`，填 AppID 后上传

## 截图与调试

```powershell
node tools/serve.mjs 8131 .
# then Chrome headless
chrome --headless=new --window-size=500,932 --virtual-time-budget=4500 `
  --screenshot=D:\AI\game\shot.png `
  "http://127.0.0.1:8131/tools/shot-harness.html?lv=7&pose=play&at=250"
```

harness 参数：`lv` 关卡、`pose`（`play/air/clear/catch/over/win`）、`scene`（`home/how/map/rank/shop`）、`tleft=N` 强制剩余秒、`cat=` 猫皮肤、`fish=` 鱼皮肤、`at=` 截图时刻（ms）、`probe=1&sim=N` 在页面 title 打印对局状态做无头规则验证。

> 坑：headless Chrome 窗口最小宽度是 500 px，用 `--window-size=430,932` 实际渲染 500×837 并裁右侧；不传 `--virtual-time-budget` 会截到首页。

## 网页平台提交包（CrazyGames / itch.io）

```powershell
node build.mjs --only portal          # 产出 portal/（index.html 在根，无 SW、无 manifest）
node tools/serve.mjs 8124 portal      # 本地预览 http://127.0.0.1:8124/
Compress-Archive -Path portal\* -DestinationPath dist\bfmcat-portal-v1.2.5.zip -Force
```

`src/portal/index.html` 与 PWA 外壳同源，区别是：不注册 Service Worker、不带 manifest、加 CrazyGames SDK v3。`src/game.js` 里的 `Portal` 模块只在 `window.__BFM_PORTAL__` 存在时生效，接 `loadingStart/Stop`、`gameplayStart/Stop`、`happytime`、`midgame`（120 秒节流）、`rewarded`（失败续时）；SDK 缺失或被拦时全部静默降级。

## 大屏 / 横版适配

`layout()` 把最长边超过 1440 CSS px 的逻辑画布等比缩到 1440（`LOGICAL_MAX`），画布后备分辨率仍是「CSS 尺寸 × DPR」，所以桌面网页和大屏横版里 13 px 的 HUD 不会被拉成蚂蚁字，小游戏竖屏尺寸完全不受影响。横版下额外把水面线降到 `H*.525`、猫的缩放上限收到 `(waterY-150)/214`，避免猫头压住顶部倒计时条。

## 源码同步到 GitHub

仓库 `chenqiwei123/bie-wei-na-zhi-mao` 用两个分支分开：

- `main` — GitHub Pages 线上产物，只放 `pwa/` 构建结果。`node tools/publish.mjs` 每次发布**整树替换**，别往里放源码。
- `source` — 整个工程源码（`src/`、`tools/`、`build.mjs`、`platforms.json`、`native/`、提审素材、README）。

```powershell
node tools/sync-source.mjs        # 全量同步到 source 分支
node tools/sync-source.mjs --dry  # 只看会传哪些文件
```

同步会自动跳过 `.git`、`node_modules`、`dist`；每次用完整文件列表建 tree，本地删掉的文件远端也会跟着消失。

## 存档

单个 key `bfmcat_v1`，字段：

```
bones 鱼骨 / catSkin 猫皮肤 / foodSkin 鱼皮肤 / catAct 猫动作
stars{lv:n} 星级 / chapterGift{lv:1} 章节宝箱已领 / maxLevel 解锁进度 / level 当前关
muted 静音 / places 上榜次数 / tut 引导状态
owned{cat[],fish[],act[]} 已解锁 / plays wins catches bestCombo totalHits 统计
```

## 已知待办

- `douyin.appid` 目前是 `tt9031e68c0e41798601`，该 ID 被抖音判为小程序 AppID，需换小游戏 AppID。
- 抖音、支付宝广告位 ID 未填，这两端失败续时直接赠送。
- 网页版只在桌面 Chrome 内核验过，iOS Safari 的音频自动播放与「添加到主屏幕」还需真机确认。
- 微信小游戏备案被驳回（名称与小程序名不一致），需按「不许抢我的鱼」重新提交；小程序备案未提交。
