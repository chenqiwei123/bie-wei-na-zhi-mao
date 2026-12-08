# 不许抢我的鱼 · 水面抢鱼 —— 四端同源工程

一份源码，同时产出微信 / 抖音 / 支付宝三个小游戏包，外加一个可直接装到桌面的网页版（PWA）。

## 目录

```
src/game.js              唯一主源码（改这个）
src/adapter-head.js      平台适配层（三家 API 差异收敛，一般不用改）
src/open-data/           开放数据域：wechat.js / douyin.js（支付宝没有）
src/audio/               教学配音 tut_t1..t4.mp3
src/pwa/                 网页版外壳：index.html（浏览器 wx 兼容层）/ privacy.html / manifest / sw.js / icons
native/                  iOS 壳工程（Capacitor），编译需 macOS + Xcode
platforms.json           四端目录、AppID、版本号、网页版发布配置
build.mjs                打包脚本
tools/make-src.mjs       一次性迁移脚本（把旧微信单端 game.js 转成 src/game.js）
tools/verify.mjs         三端冒烟验证（node vm + 假宿主）
tools/serve.mjs          本地预览服务器（默认 127.0.0.1:8123，指向 pwa/）
tools/publish.mjs        构建 + 推送网页版到 GitHub Pages
tools/make-native.mjs    把 pwa/ 同步进 native/www

wechat-minigame/         构建产物：微信工程
douyin-minigame/         构建产物：抖音工程
alipay-minigame/         构建产物：支付宝工程
pwa/                     构建产物：网页可安装版
```

`*-minigame/` 里的文件都是生成的，别直接改，会被下一次 build 覆盖。

## 改内容的标准流程

```powershell
cd C:\Users\35365\Doubao\games\bie-wei-na-zhi-mao
# 1. 改 src/game.js
# 2. 三端冒烟自测（必须全 ok:true）
node tools/verify.mjs wx
node tools/verify.mjs tt
node tools/verify.mjs my
# 3. 出三端包，顺手把版本号往前推
node build.mjs --version 1.0.5
# 4. 分别上传
```

只出一端：`node build.mjs --only alipay`。

## 网页版（PWA）预览

```powershell
node tools/serve.mjs 8123          # 起本地服务，目录默认 pwa/
# 浏览器打开 http://127.0.0.1:8123/
```

手机和电脑都能玩，Chrome / Edge 地址栏会出现「安装」按钮，iOS Safari 用「添加到主屏幕」。
`sw.js` 做了离线缓存（页面和 game.js 先网络后缓存，图标音频先缓存），断网也能进游戏。

**线上地址（GitHub Pages）**：https://chenqiwei123.github.io/bie-wei-na-zhi-mao/

一条命令重新构建并发布（凭据走本机已存的 github.com 凭据，不需要额外 token）：

```powershell
node tools/publish.mjs            # 构建 web 端 + 推到 GitHub Pages
node tools/publish.mjs --no-build # 只发布现有 pwa/
```

仓库是 `chenqiwei123/bie-wei-na-zhi-mao`，Pages 源就是 `main` 根目录，30–60 秒生效。

## 上传

- 微信：`& "D:\Program Files (x86)\Tencent\微信web开发者工具\cli.bat" upload --project .\wechat-minigame -v 1.0.5 -d "说明"`
- 抖音：抖音开发者工具里打开 `douyin-minigame`，点「上传」（命令行 `tmg upload` 也可，但需先 `tmg login`）
- 支付宝：支付宝开发者工具打开 `alipay-minigame`，填 AppID 后上传

## 三端能力差异（已在代码里降级处理）

| 能力 | 微信 | 抖音 | 支付宝 | 网页版 |
| --- | --- | --- | --- | --- |
| 画布 / 触摸 | 支持 | 支持 | 支持 | 支持（窗口变化自动重排，点击坐标换算） |
| 本地存档 | `getStorageSync(key)` | 同左 | `getStorageSync({key}).data`（适配层已转换） | `localStorage` |
| 实时合成音效 | 支持（WebAudio） | 无 WebAudio，走静音 | 无 WebAudio，走静音 | 支持（首次点击解锁） |
| 教学语音 mp3 | 支持 | 支持 | 支持（路径加了前导 `/`，需真机确认） | 支持 |
| 好友排行榜 | 开放数据域 | 开放数据域 | 无，页面显示「本端暂不支持好友榜」 | 无，显示「网页版没有好友榜」 |
| 分享 | `shareAppMessage` | 同左 | 无接口，提示用右上角菜单 | `navigator.share`，不支持则复制链接 |
| 激励视频续时 | 已接流量主 `adunit-895fb314628131c2`（看完发 15 秒） | 待填抖音广告位 ID | 未接，直接送续时 | PWA 直接送；portal 包走 CrazyGames rewarded，失败也放行 |

## 对局规则（v1.1.6 起）

每关由 `levelCfg(lv)` 给出三个数：`target` 目标条数、`time` 初始秒数、`penalty` 猫每抢走一条扣的秒数。

| 关卡 | 目标 | 初始秒 | 每条扣 |
| --- | --- | --- | --- |
| 1–3 | 6 | 40 | 3 s |
| 4–6 | 7 | 40 | 4 s |
| 7–9 | 8 | 42 | 4 s |
| 10–12 | 9 | 44 | 5 s |
| 12+ | 10 | 46 | 6 s |

- 猫抢鱼不再直接判负，而是 `Game.tLeft -= penalty`，时间条闪红并飘 `-N 秒`。
- 时间归零 → `onTimeUp()`：`caught >= target` 过关，否则 `endMatch("time")` 结算失败。
- 抢够 `target` 也可以提前过关（0.55 s 延迟，播完猫崩溃动画）。
- 星级：过关 1 星；猫吃 ≤2 条 2 星；猫一条没吃且至少 1 次临界挣脱 3 星。
- 失败后仍可续 15 秒，续时不清空 `catBones`（只加时间）。

## 网页平台提交包（CrazyGames / itch.io）

```powershell
node build.mjs --only portal          # 产出 portal/（index.html 在根，无 SW、无 manifest）
node tools/serve.mjs 8124 portal      # 本地预览 http://127.0.0.1:8124/
Compress-Archive -Path portal\* -DestinationPath dist\bfmcat-portal-v1.1.7.zip -Force
```

`src/portal/index.html` 与 PWA 外壳同源，区别是：不注册 Service Worker、不带 manifest、加 CrazyGames SDK v3。`src/game.js` 里的 `Portal` 模块只在 `window.__BFM_PORTAL__` 存在时生效，接的是 `loadingStart/Stop`、`gameplayStart/Stop`、`happytime`、`midgame`（120 秒节流）、`rewarded`（失败续时）；SDK 缺失或被拦时全部静默降级。

## 大屏 / 横版适配

`layout()` 会把最长边超过 1440 CSS px 的逻辑画布等比缩到 1440（`LOGICAL_MAX`），画布后备分辨率仍是「CSS 尺寸 × DPR」，所以桌面网页和大屏横版里 13px 的 HUD 不会被拉成蚂蚁字，小游戏竖屏尺寸完全不受影响。横版下额外把水面线降到 `H*.525`、猫的缩放上限收到 `(waterY-150)/214`，避免猫头压住顶部倒计时条。

截图工具：`node tools/serve.mjs 8125 "C:\绝对路径\bie-wei-na-zhi-mao"` 后开 `http://127.0.0.1:8125/tools/shot-harness.html?lv=1&pose=air`，配合无头 Chrome 出 1920×1080 横版截图（`pose` 支持 `air/clear/play/catch/over/win`，`scene` 可直切 `home/how/map/rank/shop`，`tleft=N` 强制剩余秒数，`probe=1&sim=N` 在页面 title 里打印对局状态，用来无头验规则）。

## 源码同步到 GitHub

仓库 `chenqiwei123/bie-wei-na-zhi-mao` 用两个分支分开：

- `main` — GitHub Pages 线上产物，只放 `pwa/` 构建结果。`node tools/publish.mjs` 每次发布会**整树替换**，别往里放源码。
- `source` — 整个工程源码（`src/`、`tools/`、`build.mjs`、`platforms.json`、`native/`、提审素材、README）。

```powershell
node tools/sync-source.mjs        # 全量同步到 source 分支
node tools/sync-source.mjs --dry  # 只看会传哪些文件
```

同步会自动跳过 `.git`、`node_modules`、`dist`；每次用完整文件列表建 tree，本地删掉的文件远端也会跟着消失。

## 已知待办

- `douyin.appid` 目前是 `tt9031e68c0e41798601`，该 ID 被抖音判为小程序 AppID，需换小游戏 AppID。
- `AD_UNIT_ID` 未配置，各端续时都是直接赠送。
- 网页版只在桌面 Chrome 内核验过，iOS Safari 的音频自动播放与「添加到主屏幕」还需真机确认。
