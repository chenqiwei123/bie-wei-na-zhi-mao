# -*- coding: utf-8 -*-
"""给鱼加一版深色剪影帧（运行时垫在精灵下面当描边/投影），并只保留 fish0"""
import io, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
p = os.path.join(ROOT, "tools", "build-art.py")
s = io.open(p, encoding="utf-8").read()

s = s.replace('FISH = ["fish0", "fishUp", "fishDn"]', 'FISH = ["fish0"]')

# 在 pack 之后、保存前，为 fish 图集追加剪影帧
anchor = """    atlas, placed = pack(frames)
    atlas.save(os.path.join(OUT, out_name + ".png"), optimize=True)"""
add = """    # 追加剪影帧（深色描边/投影，让角色在深色水面里"浮"出来）
    if kind == "fish":
        src = frames[0]["im"]
        sil = Image.new("RGBA", src.size, (0, 0, 0, 0))
        sil.putalpha(src.split()[3])
        dark = Image.new("RGBA", src.size, (11, 46, 56, 255))
        sil = Image.composite(dark, sil, src.split()[3])
        frames.append({"name": "fish0ink", "im": sil})
        atlas, placed = pack(frames)
    else:
        atlas, placed = pack(frames)
    atlas.save(os.path.join(OUT, out_name + ".png"), optimize=True)"""
assert anchor in s
s = s.replace(anchor, add)
io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("build-art.py 已加入剪影帧")
