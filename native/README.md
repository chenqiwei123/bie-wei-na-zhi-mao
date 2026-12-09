# iOS 壳工程（Capacitor）

网页版 `pwa/` 原样塞进 WKWebView，不重写游戏逻辑。**编译必须在 macOS + Xcode 上做**，Windows 只能准备到这一步。

## 需要的东西

- 一台 Mac（或云 Mac：MacinCloud、AWS EC2 mac、GitHub Actions 的 macos runner）
- Xcode 15 以上（App Store 提交要求 Xcode 15+ / iOS 17 SDK）
- Apple Developer Program 会员：99 美元/年

## 三步跑起来（在 Mac 上）

```bash
cd native
npm install            # 首次
npm run add-ios        # 首次：生成 ios/ 原生工程（要装 CocoaPods）
npm run sync           # 每次改完游戏：同步 pwa/ 到 www/ 并 cap sync
npm run open           # 打开 Xcode
```

Xcode 里：Signing & Capabilities 选自己的 Team，Bundle Identifier 保持 `com.chenqiwei.bfmcat`，
模拟器先跑通，再 Archive 上传 App Store Connect。

## 云 Mac 怎么选（按推荐顺序）

| 方案 | 价格 | 适合 | 坑 |
| --- | --- | --- | --- |
| MacinCloud（Pay-As-You-Go） | 约 1 美元/小时 | 第一次跑通、调试签名 | 按小时计费，记得关机；上传大包慢 |
| MacStadium / AWS EC2 mac | 约 0.65–1.1 美元/小时（24 小时起租） | 要长时间跑 CI | 最低租期 24 小时，不划算 |
| GitHub Actions macos runner | public 仓库免费 | 后面做自动化打包 | 首次生成 ios/ 工程仍需图形界面，证书要用 base64 secrets 注入 |

建议：先用 MacinCloud 按小时跑通一次（预计 2–3 小时、约 3 美元），拿到能上传 TestFlight 的包；之后再决定要不要上 Actions 自动化。

云 Mac 上线后要做的事，按顺序：

1. 装 Xcode（MacinCloud 一般预装，没有就 App Store 更新到 15+）
2. 装 Node 18+、CocoaPods（`sudo gem install cocoapods`）
3. 把本工程 `native/` 目录传上去（或用 git clone 仓库）
4. `cd native && npm install && npm run add-ios` → 生成 `ios/` 目录
5. Xcode 打开 `ios/App/App.xcworkspace`，Signing 选 Team，Bundle ID 用 `com.chenqiwei.bfmcat`
6. 把 `ios-extras/` 里三样东西装进去（见下）
7. 真机或模拟器跑一遍，Archive → Distribute → App Store Connect → TestFlight

## ios-extras 里有什么

| 文件 | 放哪 | 作用 |
| --- | --- | --- |
| `GameCenterPlugin.swift` | 拖进 `ios/App/App`（Target 勾 App） | 排行榜：`showLeaderboard` / `submitScore`，前端已接好 |
| `PrivacyInfo.xcprivacy` | `ios/App/App/`，勾进 Copy Bundle Resources | 隐私清单，缺了上传会被拒 |
| `Info.plist.snippet.xml` | 合并进 `ios/App/App/Info.plist` | 竖屏锁、隐藏状态栏、出口合规声明 |

排行榜要在 App Store Connect → App → 服务 → Game Center 里先建一个 Leaderboard：
ID 填 `bfmcat_catches`，格式 Integer，排序 High to Low，分数越高越好（前端提交的是「累计抢鱼条数」）。

游戏里已经接好的原生增强（浏览器和小游戏里自动静默跳过，不影响三端）：

- 抢到鱼 → 中等震动；拔河挣脱 → 重震动；鱼被吓跑 → 轻震动（`@capacitor/haptics`，已加进 `package.json`）
- 通关 / 失败 → 自动提交成绩到 Game Center
- 排行榜页 → 点中间的框直接打开 Game Center 榜单

## 中国区能不能上架

关键不是软著（Apple 不要），而是两条硬门槛：

1. **游戏版号**：中国区 App Store 上架游戏必须提交「国家新闻出版署」版号，免费无内购也躲不开。
2. **App 备案**：2023 年起所有在中国区可下载的 App 都要在工信部完成备案，主体一般是企业。

个人开发者拿版号基本不可能（要出版单位申报，6–12 个月、数万元级费用）。所以务实的三条路：

- **TestFlight 内测**：不需要版号，可以给 100 个外部测试员装，适合先收集手感反馈。
- **海外区上架**：账号注册地/税务不在中国大陆的开发者账号，挂到美区等区域，不需要版号。
- **就留在 PWA**：`https://chenqiwei123.github.io/bie-wei-na-zhi-mao/` 加主屏幕，体验和壳包几乎一样，零审核成本。

## 审核 4.2 风险（Minimum Functionality）

纯网页套壳容易被拒「没有原生能力」。要过的话，壳里得加 2–3 个真原生功能，本作可选的：

- Game Center 排行榜（替代微信好友榜，`@capacitor-community/game-center` 或原生 GKLeaderboard）
- 触感反馈：抢到鱼 / 拔河时 `UIImpactFeedbackGenerator`
- iCloud KVS 存档（替代 localStorage，换设备接着玩）
- 本地通知：猫饿了提醒回来抢鱼（每日一次，别滥用）

## 不建议现在做的

- 直接冲中国区正式上架（版号 + 备案，投入远超游戏本身）
- 用 Cordova 老模板（Capacitor 对新 iOS SDK 兼容更好）
