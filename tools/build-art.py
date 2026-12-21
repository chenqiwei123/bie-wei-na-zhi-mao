# -*- coding: utf-8 -*-
"""图集构建管线（唯一入口）

输入：src/art/raw2/*.png（猫，AI 原画）+ src/art/raw/fish0.png（鱼）
输出：src/art/cat-atlas.png|json、src/art/fish-atlas.png|json、src/art/manifest.js

规则：
  1) 整张不透明（alpha 全 255）= 白底原画，先做与边缘连通的近白抠图；
  2) 同一角色共用一个缩放系数（以第一帧高度为基准），保留各姿势真实大小关系；
  3) 鱼额外烘一层深色描边环带，深青色水里才立得住；
  4) 帧表内联成 JS（小游戏读不了本地 json）。
"""
import colorsys
import json
import math
import os
from collections import deque

from PIL import Image, ImageChops, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ART = os.path.join(ROOT, "src", "art")
RAW_CAT = os.path.join(ART, "raw2")
RAW_FISH = os.path.join(ART, "raw")

CAT_FRAMES = ["idle", "crouch", "leap", "reach", "land", "cheer", "runA", "runB", "yawn"]
CAT_FLIP = {"crouch"}          # 原画朝左的帧，入图集前镜像成朝右
FISH_FRAMES = ["fish0", "fish1", "fish2", "fish3"]   # 0 蓝鳞 1 青鳞 2 粉鳞 3 金鳞
# 各鱼种的目标色相（0-1），从 base 的平均色相旋转过去
FISH_HUE = {1: 0.44, 2: 0.90, 3: 0.09}
FISH_TONE = {1: (1.02, 0.98), 2: (1.05, 1.04), 3: (1.10, 1.06)}  # (饱和度, 明度)
CAT_H = 294          # 猫：idle 帧在图集里的像素高（约 2x 屏幕显示尺寸）
# 少数帧用固定脚底间距（占帧高的比例），值是 idle 实测的 45/294
CAT_FOOT_RATIO = {"yawn": 45 / 294}
FISH_H = 96


def cutout_white(im, tol=238):
    """把与画布边缘连通的近白底变透明；被描边围住的白色（肚子/爪尖）不会被动到"""
    im = im.convert("RGBA")
    px = im.load()
    W, H = im.size
    seen = bytearray(W * H)
    q = deque()

    def bg(x, y):
        r, g, b, a = px[x, y]
        return a > 8 and r >= tol and g >= tol and b >= tol and (max(r, g, b) - min(r, g, b)) <= 14

    for x in range(W):
        for y in (0, H - 1):
            if not seen[y * W + x] and bg(x, y):
                seen[y * W + x] = 1
                q.append((x, y))
    for y in range(H):
        for x in (0, W - 1):
            if not seen[y * W + x] and bg(x, y):
                seen[y * W + x] = 1
                q.append((x, y))
    while q:
        x, y = q.popleft()
        px[x, y] = (255, 255, 255, 0)
        for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
            if 0 <= nx < W and 0 <= ny < H and not seen[ny * W + nx] and bg(nx, ny):
                seen[ny * W + nx] = 1
                q.append((nx, ny))
    return im


def load(rawdir, name):
    im = Image.open(os.path.join(rawdir, name + ".png")).convert("RGBA")
    if im.split()[3].getextrema()[0] == 255:
        im = cutout_white(im)
    bb = im.split()[3].getbbox()
    return im.crop(bb)


def mean_hue(im):
    """取饱和像素的圆周平均色相，用来决定往哪个方向换色。"""
    hsv = im.convert("RGB").convert("HSV")
    h, s, v = hsv.split()
    hp, sp = h.load(), s.load()
    sx = sy = 0.0
    n = 0
    for y in range(0, im.height, 2):
        for x in range(0, im.width, 2):
            if sp[x, y] > 60:
                a = hp[x, y] / 255.0 * 2 * math.pi
                sx += math.cos(a); sy += math.sin(a); n += 1
    if not n:
        return 0.55
    return (math.atan2(sy, sx) / (2 * math.pi)) % 1.0


def recolor(im, target_hue, ds=1.0, dv=1.0, keep=0.11):
    """换鳞色但保住五官：只有身体主色相附近的像素才转色相，
    腮红、嘴、鳍尖这些偏色区域按色相距离加权保留原色。
    """
    base = mean_hue(im)
    dh = (target_hue - base) % 1.0
    hsv = im.convert("RGB").convert("HSV")
    hp, sp, vp = hsv.split()
    h, s, v = hp.load(), sp.load(), vp.load()
    out = im.convert("RGB").copy()
    op = out.load()
    w, hh = im.size
    for y in range(hh):
        for x in range(w):
            hi = h[x, y] / 255.0
            d = abs(((hi - base + 0.5) % 1.0) - 0.5)      # 色相圆周距离
            wt = 1.0 if d <= keep else max(0.0, 1.0 - (d - keep) / keep)
            if wt <= 0.01:
                continue
            nh = (hi + dh * wt) % 1.0
            ns = min(1.0, s[x, y] / 255.0 * (1 + (ds - 1) * wt))
            nv = min(1.0, v[x, y] / 255.0 * (1 + (dv - 1) * wt))
            rr, gg, bb = colorsys.hsv_to_rgb(nh, ns, nv)
            op[x, y] = (int(rr * 255), int(gg * 255), int(bb * 255))
    out = out.convert("RGBA")
    out.putalpha(im.split()[3])
    return out


def bake_outline(im, color=(12, 44, 58), width=9, strength=0.85):
    """膨胀 alpha 取环带，烘成深色描边"""
    a = im.split()[3]
    ring = ImageChops.subtract(a.filter(ImageFilter.MaxFilter(width)), a)
    ring = ring.point(lambda v: int(min(255, v * strength)))
    ink = Image.new("RGBA", im.size, color + (255,))
    ink.putalpha(ring)
    return Image.alpha_composite(ink, im)


def ground_line(im):
    """估算这一帧踩地的那一行：逐列找最低的不透明像素，取 60 分位，
    忽略尾巴尖、单只前爪这种极端值。有它之后，腾空/伸爪帧不会整只猫浮起来。"""
    a = im.split()[3].point(lambda v: 255 if v > 24 else 0)
    w, h = im.size
    bottoms = []
    for x in range(w):
        bb = a.crop((x, 0, x + 1, h)).getbbox()
        if bb:
            bottoms.append(bb[3])
    if not bottoms:
        return h
    bottoms.sort()
    return bottoms[min(len(bottoms) - 1, int(len(bottoms) * 0.6))]


def pack(frames, width=1024, pad=8):
    frames = sorted(frames, key=lambda f: -f["im"].height)
    x = y = pad
    rowh = 0
    placed = []
    for f in frames:
        im = f["im"]
        if x + im.width + pad > width:
            x = pad
            y += rowh + pad
            rowh = 0
        f["x"], f["y"] = x, y
        placed.append(f)
        x += im.width + pad
        rowh = max(rowh, im.height)
    H = 1 << (y + rowh + pad - 1).bit_length()
    atlas = Image.new("RGBA", (width, H), (0, 0, 0, 0))
    for f in placed:
        atlas.paste(f["im"], (f["x"], f["y"]))
    return atlas, placed


def build(name, names, rawdir, target_h, outline=False, flip=None, ims=None):
    if ims is None:
        ims = {n: load(rawdir, n) for n in names}
    flip = flip or set()
    for n in flip:
        if n in ims:
            ims[n] = ims[n].transpose(Image.FLIP_LEFT_RIGHT)
    k = target_h / ims[names[0]].height
    frames = []
    for n in names:
        im = ims[n]
        w = max(1, int(round(im.width * k)))
        h = max(1, int(round(im.height * k)))
        s = im.resize((w, h), Image.LANCZOS)
        baked = bake_outline(s) if outline else s
        gy = ground_line(baked)
        # 60 分位对"身体更宽的帧"会算得偏低（脚在更多列上都压到底边），
        # yawn 是重绘帧，钉住它与 idle 相同的脚底间距，免得切帧时整只猫上下跳
        if n in CAT_FOOT_RATIO:
            gy = int(round(baked.height * (1 - CAT_FOOT_RATIO[n])))
        frames.append({"name": n, "im": baked, "gy": gy})
    atlas, placed = pack(frames)
    png = name + "-atlas.png"
    atlas.save(os.path.join(ART, png), optimize=True)
    data = {
        "meta": {"image": png, "size": [atlas.width, atlas.height], "scaleRef": target_h},
        "frames": {f["name"]: {"x": f["x"], "y": f["y"], "w": f["im"].width, "h": f["im"].height,
                                 "gy": f["gy"]} for f in placed},
    }
    with open(os.path.join(ART, name + "-atlas.json"), "w", encoding="utf-8") as fp:
        json.dump(data, fp, ensure_ascii=False, indent=1)
    print("%-10s %s %d KB" % (name + "-atlas", atlas.size, os.path.getsize(os.path.join(ART, png)) // 1024))
    return data["frames"], data["meta"]


cat_frames, cat_meta = build("cat", CAT_FRAMES, RAW_CAT, CAT_H, flip=CAT_FLIP)
fish_base = load(RAW_FISH, "fish0")
fish_ims = {"fish0": fish_base}
for _i, _hue in FISH_HUE.items():
    _ds, _dv = FISH_TONE[_i]
    fish_ims["fish%d" % _i] = recolor(fish_base, _hue, _ds, _dv)
fish_frames, fish_meta = build("fish", FISH_FRAMES, RAW_FISH, FISH_H, outline=True, ims=fish_ims)

manifest = {
    "version": 2,
    # 图集版本戳：build.mjs 打包时替换成真实版本号，网页端据此给 png 加 ?v=，
    # 避免「新 game.js + 浏览器缓存里的旧图集」导致帧坐标落到空白区、角色消失
    "assetVer": "__BUILD_VER__",
    "characters": {
        "cat": {"atlas": cat_meta["image"], "size": cat_meta["size"],
                "cols": 18, "unit": round(203 / CAT_H, 4)},
        "fish": {"atlas": fish_meta["image"], "size": fish_meta["size"],
                 "cols": 14, "unit": 0.0},
    },
    "frames": {"cat": cat_frames, "fish": fish_frames},
}
js = "/* 由 tools/build-art.py 生成，勿手改 */\nvar ART_DATA=" + json.dumps(
    manifest, ensure_ascii=False, separators=(",", ":")) + ";\n"
with open(os.path.join(ART, "manifest.js"), "w", encoding="utf-8") as fp:
    fp.write(js)
print("manifest.js", len(js), "B")

# 主逻辑里的 ART_DATA 是内联副本（小游戏运行时不读 manifest.js），
# 每次重建都必须同步，否则新帧（如 yawn）在产物里取不到坐标、回退成 idle
import re
game_js = os.path.join(ROOT, "src", "game.js")
with open(game_js, encoding="utf-8") as fp:
    src = fp.read()
body = js.split("var ART_DATA=", 1)[1].rstrip().rstrip(";")
new_src, n = re.subn(r"var ART_DATA=\{.*?\};", "var ART_DATA=" + body + ";", src, count=1)
if n == 1:
    with open(game_js, "w", encoding="utf-8", newline="") as fp:
        fp.write(new_src)
    print("sync src/game.js ART_DATA ok")
else:
    print("!! sync src/game.js ART_DATA FAILED (anchor not found)")
