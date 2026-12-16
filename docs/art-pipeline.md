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

## 骨骼感从哪来（v3：整图刚体 + 连续仿射）

**一个角色一帧只允许一次 `drawImage`**，位图不可再分割。骨骼感全部来自对整张图的
仿射变换，因此数学上不可能"散开"：

| 观感 | 实现 |
|---|---|
| 呼吸 | 整体 `scaleY` 正弦，±0.6% |
| 前倾 / 甩尾 | 绕**前爪支点**旋转（`pivotX≈0.12w`），尾巴在远端自然扫动，头不跟着甩 |
| 尾巴 S 形 | 整图 `transform(1,0,skew,1,0,0)` 微剪切（脚底不动） |
| 腾空 | `scaleY 1.02 / scaleX 0.988` |
| 落地 | `scaleY 0.975 / scaleX 1.018` |
| 跑动 | `runA / runB` 帧交替，帧频 9（冲刺 13） |
| 鱼摆尾 | 绕**鱼头支点**（`pivotX≈-0.24w`）旋转 ±0.05rad + 轻微剪切 |

```js
RIG.define("cat", { anchor:"feet", leanGain:0.55, tailSwing:0.022, pivotX:0.12 });
RIG.define("fish",{ anchor:"center", tailSwing:0.055, pivotX:-0.24 });
```

### 为什么废掉"分列网格"（v2 的教训，别再走回去）

v2 把一帧切成 18 列分别 `drawImage` 再错位。这条路必然失败，原因有三，且互相叠加：

1. **列间距不等于零就一定有台阶**：相邻两列做不同位移，边界上必然错开；加宽重叠去盖，
   结果是重叠区被合成两次——半透明的鱼就在每条接缝上亮出一条竖线。
2. **源矩形取到小数像素**：`fr.w/cols` 通常不是整数，缩放后每列采样点落在像素之间，
   边缘被插值成灰边，鱼身上就出现等距的"切条"。
3. **两列各自 `rotate`** 时，列与列之间会在远端张开楔形缺口，这是"猫一半一半分开"的
   直接来源。

结论：**只要切图，就迟早会裂**。要形变就换 WebGL 三角网格（本项目不用，四端兼容成本高）；
留在 Canvas 2D 就必须走"整图 + 支点"。

### 仍然保留的一条约束

**按地面线对齐，不按 bbox 底边**。各姿势帧 bbox 高度不同（idle 300 / reach 337 /
crouch 171），按底边对齐会让腾空、伸爪帧整只猫飘起来。`build-art.py` 的
`ground_line()` 取每帧**60 分位最低不透明像素**（忽略尾巴尖、单爪这类极端值）写进
manifest 的 `gy`，`rig.js` 用 `(fr.h - fr.gy) * unit` 把脚底对到 baseY。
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
上浮微气泡、左右侧向暗角、水底暗部、**河底礁石**（底边压沙、顶面受光、苔藓）与
**成丛水草**（叶片填充、根粗梢细、按 `Game.t` 摆动）。

## 鱼种（4 色 1 图集）

`build-art.py` 从 `raw/fish0.png` 派生出 3 个换色版本一起打包进 `fish-atlas.png`：

| 帧 | 鱼种 | 权重 | 体型 | 泳速 | 水层 band | 鱼骨 |
|---|---|---|---|---|---|---|
| fish0 | 蓝鳞 | 44 | 1.00 | 1.00 | .55–.95 | 1 |
| fish1 | 青鳞 | 28 | 0.94 | 1.12 | .38–.72 | 1 |
| fish2 | 粉鳞 | 20 | 1.06 | 0.90 | .26–.58 | 1 |
| fish3 | 金鳞（稀有） | 8 | 0.86 | 1.26 | .20–.42 | **2** |

换色的关键约束：**只转身体主色相附近的像素**（色相圆周距离 ≤0.11 全转，超出按距离衰减），
否则腮红/嘴/鳍尖会被一起转成绿色，鱼看着像生病。见 `recolor()`。

渲染侧 `RIG.food(x,y,type,r,rot,{sp})` 按 `sp` 选帧；`sp` 由鱼对象携带，绘制处统一传
`{sp:f.sp}`（水里游、跳出水面、飞行、被抢、鱼筐里都要传，否则会退回蓝鳞）。

## 抓鱼不做"指示线"

早期用虚线把猫爪和鱼连起来、再叠一个爪影和一个红圈提示"这一下能抓到"。现在猫是
**真的跑过去扑**，这套预测层全部删掉（`drawShadowLayer()` 变成空函数），画面干净，
反馈靠"爪子碰到鱼"那一下的火花和音效。

## 重新出图

```bash
python tools/build-art.py     # 切帧 / 抠白底 / 归一 / 装箱 / 生成 manifest.js
node  tools/art-skin-04.mjs   # 把 manifest.js + rig.js 注入 src/game.js（幂等）
node  build.mjs --version x.y.z
```

原画放在 `src/art/raw2/`（猫）与 `src/art/raw/`（鱼），不入库，避免仓库膨胀。
新增角色只要往 `build-art.py` 的帧表里加图，并在 `rig.js` 里 `RIG.define()` 一段配置。
