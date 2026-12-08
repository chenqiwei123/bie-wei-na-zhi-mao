# 不许抢我的鱼 · 水面抢鱼（微信小游戏项目）

把浏览器原型 `../不许抢我的鱼.html` 的玩法、绘制、音效整套搬进小游戏。**没有任何图片/音频资源**，鱼、水面、猫、UI 全是 Canvas 现画，音效是 WebAudio 实时合成，所以包体极小（≈86 KB）。

## 目录

```
wechat-minigame/
├── game.js              入口：状态机 + 全部绘制 + 玩法 + 场景 UI + 主循环
├── game.json            竖屏、关闭状态栏、声明开放数据域 open-data
├── project.config.json  开发者工具工程配置（compileType: game）
├── open-data/
│   └── index.js         开放数据域：好友排行榜（画在 sharedCanvas 上）
├── dev/
│   └── preview.html     本地浏览器预览（可选，上传时已忽略）
└── README.md
```

## 一分钟跑起来

1. 打开微信开发者工具 → **导入项目** → 目录选 `wechat-minigame`。
2. AppID 先选「测试号/游客」即可进游戏（此时排行榜不可用，见下）。
3. 编译后直接玩：点「开始抢鱼」→ 地图选第 1 关。

页面结构：首页 → 抢鱼路线（12 关地图）→ 对局 → 结算（星级）→ 下一关。
失败页有「看广告 · 再加 15 秒」，整局一次。

## 记录与爽感（已实现）

| 存的东西 | 位置 | 用途 |
|---|---|---|
| 关卡星级 `stars{1..12}` | 本地 Storage `bfmcat_v1` | 地图上画 ★，控制解锁 |
| 最高关 `maxLevel` | 同上 | 「继续抢鱼 · 第 N 关」 |
| 累计抢鱼 `catches` / 局数 `plays` / 胜场 `wins` / 最高连击 `bestCombo` | 同上 | 首页记录条、结算页对比 |
| 最好成绩 `best`（★ 总数） | `wx.setUserCloudStorage` | 好友排行榜 |

爽感设计保留：连击叠字、临界拔河（+2 连击）、猫吃饱翻车的「表演」镜头、三星目标（猫零进食 + 至少一次临界挣脱）。

## 好友排行榜怎么开

1. `project.config.json` 里把 `"appid": "touristappid"` 换成你自己的小游戏 AppID。
2. `game.json` 已声明 `"openDataContext": "open-data"`，不用改。
3. 上传一版**体验版并让自己和好友都打开过**，`wx.getFriendCloudStorage` 才有数据（开发工具里是空的，属正常）。
4. 成绩键名固定为 `best`，值是 `{wxgame:{score,update_time}}`，`score` = 12 关星星总数（满分 36）。要改成「抢鱼总数」只需改 `uploadScore()` 里的取值。

## 广告位

`game.js` 里（源码 `src/game.js` 同一处）：

```js
const AD_UNIT_ID = IS_WECHAT ? "adunit-895fb314628131c2" : "";
```

已填微信流量主激励视频广告位 `adunit-895fb314628131c2`：失败页「看广告 · 再加 15 秒」→ 看完发 15 秒，中途关掉不给，整局一次；广告加载失败时这次直接免费给 15 秒（不卡玩家）。抖音/支付宝的广告位 ID 与微信不通用，申请后各自填。

## 上线前 checklist

- [ ] 换真实 AppID（`project.config.json`）
- [x] 填 `AD_UNIT_ID`（微信 `adunit-895fb314628131c2`）
- [ ] 准备分享封面 5:4（现在 `onShareAppMessage` 没传 imageUrl，会用页面截图）
- [ ] 体验版真机过一遍：iOS 静音键、刘海屏安全区、切后台回来计时是否正常
- [ ] 后台「小游戏 → 设置 → 服务类目」选休闲游戏，隐私协议里写明「本地存档 + 好友排行榜」
- [ ] 包体上限 4 MB：当前 86 KB，随便加

## 与 HTML 原型的关系

`game.js` 里的绘制函数（`drawPond` / `drawFishArt` / `drawCat` / `drawCatScene` …）与逻辑函数（`levelCfg` / `updateSwim` / `catchFish` / `startTug` / `resolveTug` …）**是从 HTML 原型按函数整块抽出来的同一份代码**，所以两边画面、手感完全一致。

后续改玩法建议：**先改 HTML 原型验证手感 → 再把改动同步到 `game.js` 对应函数**，不要两边各写一套。

区别只在「外壳」：HTML 用 DOM（按钮、弹层、HUD）→ 小游戏改成 Canvas 画按钮 + 命中矩形（`HITS` + `uiBtn`）；`showScreen / bindButtons / init` 这类 DOM 引导代码在 `game.js` 里被 `Scene` 状态机和 `boot()` 替代。

## 已知限制

- 开放数据域拿不到主域 Canvas，排行榜靠 `postMessage` 传视口尺寸、画在 sharedCanvas 上再贴回来。
- 好友榜只显示「也玩过这个小游戏」的微信好友，不是全服榜；要全服榜需自建后端（云开发数据库 + 定时榜）。
- 抖音小游戏不能复用开放数据域机制，需换成抖音的排行榜 SDK；玩法与绘制代码可直接复用。
