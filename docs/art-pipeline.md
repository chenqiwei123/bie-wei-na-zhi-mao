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

把一帧沿水平切成 N 列，每列只做 **平移 + 纵向缩放**，整只角色的前倾/后仰交给外层
一次**刚体 rotate**。于是：呼吸＝列向拉伸、前倾＝外层整体旋转、尾巴＝右侧若干列做
带相位的横向波、腾空＝整体拉长、落地＝整体压扁。参数都在 `RIG.define()` 里：

```js
RIG.define("cat", {
  cols: 18,           // 切几列（越细弯曲越平滑、阶梯越小）
  breath: 0.010,      // 呼吸幅度
  leanGain: 0.55,     // 前倾增益
  tailFrom: 0.70,     // 从 70% 位置开始摆尾巴
  tailSwing: 0.052,   // 尾巴横向摆幅
  tailRoll: 0.055     // 尾巴旋转摆幅
});
```

### 三条硬约束（都是踩过的坑）

1. **绝不逐列 rotate**。每列绕自身底边中点旋转时，相邻列的顶部会张开楔形缺口，
   加宽重叠去盖只能盖住一部分，剩下的就是画面上看到的"身体裂开"。旋转只允许发生在
   外层：`R.cat` 里 `c.rotate(lean*cfg.leanGain*0.5)`。
2. **列间零重叠**（`ov = 0`，源矩形宽严格等于 `sw`）。半透明角色（水里的鱼 `alpha .52`）
   一旦重叠，重叠区会被合成两次，接缝上出现一条条竖直亮纹。
3. **按地面线对齐，不按 bbox 底边**。各姿势帧的 bbox 高度不同（idle 300 / reach 337 /
   crouch 171），按底边对齐会让腾空、伸爪帧整只猫飘起来。`build-art.py` 的
   `ground_line()` 逐列找最低不透明像素、取 60 分位（忽略尾巴尖、单爪这类极端值），
   写进 manifest 每帧的 `gy`；`rig.js` 用
   `catShift(fr) = (fr.h - fr.gy) * unit` 把地面线对齐到 `baseY`。

## 姿势表

`catPose()` 是唯一的"游戏状态 → 帧名"映射，加姿势只改这张表：

| 状态 | 帧 |
|---|---|
| `Game.mode` 为 perform / clear | cheer |
| `Game.pounce.on`（扑鱼，见下节） | run → crouch → leap → land |
| `Game.paw.state` 为 slap / grip | reach |
| `Game.paw.state` 为 slapback | land |
| 有鱼跃出水面 | crouch（沉身蓄力） |
| 其它 | idle |

## 扑鱼：跑过去抓（`Game.pounce`）

纯视觉层，不改难度、不改判定。状态机 `startPounce / updatePounce / pounceHit`，
时间轴：`dash（距离/1350，0.10–0.26s）→ push 0.09 → air 0.26 → land 0.10 → back 0.30`，
总长约 0.85–1.0s。

- **冲刺段**用 `run` 帧、帧频 13（平时 9），`P.rot=-.055k`、`P.sx=1+.035sin(t*46)`，
  身后三条速度线 + 持续扬尘——"快速跑过去"的观感全靠这一段。
- **停位** `x1 = clamp(f.x - 132*cs, W*0.10, W*0.80)`。这个 132 是量出来的：猫的贴图
  半宽约 96px，再留出鱼身半宽 30px 与余量，猫的头才不会糊在鱼身上。
- **腾空** `P.x = x1 + 34*cs*arc` 前探、`P.y = y0 - up*arc`，`up = clamp(18*cs,12,26)`
  只做矮跳；扑到的那一刻爪子刚好压到鱼。
- **命中在 `k>=0.55`** 触发 `pounceHit`：火花/音效/飘字都从"点击瞬间"挪到"爪子碰到"。
- `catchFish` 里 `f.hold = pn.hitAt`，`updatePlay` 的 fly 分支
  `if(f.hold>0){ f.hold-=d; continue; }`——鱼先挂在跳出水面的位置，猫扑到位才起飞；
  `f.arcH=0` 让它直线射进鱼筐。
- `catXNow / catGround / mouthPos / SH` 全部 pounce-aware，影子跟着 `catXNow()` 并按
  腾空高度缩小变淡。

## 场景写实化

`drawBG`：四段天空渐变、三层软云、径向柔光太阳（**不要硬边圆盘**，会像水印）、
远岸草坡剪影 + 芦苇、地平线薄雾。`drawPond`：对岸倒影带、水面碎光、细光束焦散、
上浮微气泡、左右侧向暗角、水底暗部。

## 重新出图

```bash
python tools/build-art.py     # 切帧 / 抠白底 / 归一 / 装箱 / 生成 manifest.js
node  tools/art-skin-04.mjs   # 把 manifest.js + rig.js 注入 src/game.js（幂等）
node  build.mjs --version x.y.z
```

原画放在 `src/art/raw2/`（猫）与 `src/art/raw/`（鱼），不入库，避免仓库膨胀。
新增角色只要往 `build-art.py` 的帧表里加图，并在 `rig.js` 里 `RIG.define()` 一段配置。
