# 全服排行榜后端（抖音 / 支付宝 / 网页）

微信端不用这个：微信走**云开发**（云函数 `rank` + `scores` 集合，已部署在 `cloud1-d7g53fxcufce26bb6`）。
抖音、支付宝、网页没有同款云开发，用这一个单文件服务即可，三端共用同一份数据。

## 文件

- `server/rank-api.mjs`：零依赖 Node 服务（Node 18+），JSON 落盘，内置限流
- 数据文件默认 `server/data/scores.json`（首次写入自动创建）

## 本机跑起来

```powershell
node server\rank-api.mjs 8787
# 另开窗口验证
curl.exe "http://127.0.0.1:8787/health"
curl.exe -X POST "http://127.0.0.1:8787/rank" -H "Content-Type: application/json" -d "{\"uid\":\"u_test\",\"name\":\"抓鱼小猫318\",\"score\":58,\"star\":13,\"fish\":58,\"combo\":12}"
curl.exe "http://127.0.0.1:8787/rank?limit=50&uid=u_test"
```

## 接口

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/health` | 健康检查，返回条数与是否开启密钥 |
| GET | `/rank?limit=50&uid=<uid>` | 榜单；自己那行带 `me:true`，并返回 `rank`（我的名次）、`mine`（我的最好成绩） |
| POST | `/rank` | 提交 `{uid,name,score,star,fish,combo}`；同 uid 一行、只升不降；设了 `RANK_KEY` 时需请求头 `x-rank-key` |

返回结构与微信云函数 `rank` 完全一致，客户端三种模式共用一套渲染：

```json
{ "ok": true,
  "list": [{ "id":"u_a","n":"橘座大人","s":214,"st":36,"f":214,"c":21,"t":1734300000000,"me":false }],
  "rank": 8,
  "mine": { "n":"抓鱼小猫318","s":58,"st":13,"c":12 },
  "total": 8 }
```

## 部署（三选一，都需要一个 **HTTPS 域名**，且域名要已备案 —— 抖音和支付宝都要求）

1. **云服务器 / 轻量应用服务器**（最省事）
   - 上传 `server/` 目录，`pm2 start server/rank-api.mjs -- 8787` 或写 systemd
   - Nginx 反代到 8787 并配好证书，例：`https://rank.example.com/rank`
   - 带密钥启动：`RANK_KEY=换成随机串 node server/rank-api.mjs 8787`
2. **平台官方云函数**（不想买服务器）
   - 抖音开发者平台 → 云服务 / 云函数，把这套逻辑搬进函数，入口用 HTTP 触发
   - 支付宝小程序 → 云开发 / 云函数，同上
   - 好处是走平台内网、免备案；坏处是两边各写一份
3. **任意 Node 托管**（Railway / Render / Zeabur 等）——仍受域名备案限制，国内平台白名单大概率不过

## 客户端接线（一步）

打开 `src/game.js`，找 `RANK_CFG`：

```js
http: { base: "https://rank.example.com", key: "" }   // key 与服务端 RANK_KEY 一致，没设就留空
```

填完重新构建：`node build.mjs --version x.y.z`。

微信端不受影响：`rankMode()` 优先级是 **cloud → http → lean**，微信里永远走云开发。

## 两个平台的后台白名单（必须做，否则真机直接失败）

- **抖音小游戏**：开发者平台 → 开发 → 开发设置 → 服务器域名 → `request` 合法域名，填 `https://rank.example.com`
- **支付宝小游戏**：开放平台 → 开发设置 → 服务器域名白名单 → `httpRequest`，同样填这个域名
- 两边都要求：HTTPS、域名已备案、不能带端口号、不能是 IP

## 已验证的行为

- 同一 uid 只保留一行；新分数更低时只更新昵称，不覆盖最高分
- 自己不在前 N 时，客户端会把「全服第 N + 我的昵称 + 鱼数」钉在列表底部（虚线下方）
- 每 IP 每分钟 60 次限流，超了返回 429；分数上限 2000000，昵称截断 10 字
