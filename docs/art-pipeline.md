# 角色美术管线（RIG）

角色外观不再用 Canvas 矢量逐笔画出，而是**预渲染原画 + 运行时网格变形**。

## 为什么

矢量逐笔绘制能画的上限很低：毛发层次、湿润眼球高光、体积光、布料边缘都画不出来，
所以反复调参数仍然"丑"。改成位图后，外观由美术承担，运行时只做 `drawImage` 切片，
微信 / 抖音 / 支付宝 / 网页四端像素一致，且不需要 Spine / DragonBones / WASM 运行时。

## 结构

```
src/art/
  manifest.js     ← tools/build-art.py 生成，帧表 + 角色表（勿手改）
  rig.js          ← 框架：注册角色、加载图集、网格变形、绘制 API
  cat-atlas.png   ← 8 帧猫（idle crouch leap reach land cheer runA runB）
  fish-atlas.png  ← 1 帧鱼（尾鳍靠网格变形摆动）
```

`game.js` 里只有三个钩子，位图没就绪时自动回落旧的矢量绘制：

| 位置 | 钩子 |
|---|---|
| `drawCat()` 首行 | `if(RIG.cat(S)) return;` |
| `drawFood()` 首行 | `if(RIG.food(x,y,type,r,rot,opt)) return;` |
| `drawPawLayer()` 首行 | `if(RIG.catReady()) return;`（位图猫自带伸爪） |

## 网格变形怎么做出"骨骼感"

把一帧沿水平切成 N 列，每列以**自身底边**为轴做 `rotate / scaleY / 平移`，
于是：呼吸＝列向拉伸、前倾＝所有列同角度旋转（等效剪切）、尾巴＝右侧若干列做
带相位的横向波、腾空＝整体拉长、落地＝整体压扁。参数都在 `RIG.define()` 里：

```js
RIG.define("cat", {
  cols: 9,            // 切几列
  breath: 0.010,      // 呼吸幅度
  leanGain: 0.55,     // 前倾增益
  tailFrom: 0.70,     // 从 70% 位置开始摆尾巴
  tailSwing: 0.052,   // 尾巴横向摆幅
  tailRoll: 0.055     // 尾巴旋转摆幅
});
```

## 姿势表

`catPose()` 是唯一的"游戏状态 → 帧名"映射，加姿势只改这张表：

| 状态 | 帧 |
|---|---|
| `Game.mode` 为 perform / clear | cheer |
| `Game.hop.on`（跃起，1.3.x） | run → crouch → leap → land |
| `Game.paw.state` 为 slap / grip | reach |
| `Game.paw.state` 为 slapback | land |
| 有鱼跃出水面 | crouch（沉身蓄力） |
| 其它 | idle |

## 重新出图

```bash
python tools/build-art.py     # 切帧 / 抠白底 / 归一 / 装箱 / 生成 manifest.js
node  tools/art-skin-04.mjs   # 把 manifest.js + rig.js 注入 src/game.js（幂等）
node  build.mjs --version x.y.z
```

原画放在 `src/art/raw2/`（猫）与 `src/art/raw/`（鱼），不入库，避免仓库膨胀。
新增角色只要往 `build-art.py` 的帧表里加图，并在 `rig.js` 里 `RIG.define()` 一段配置。
