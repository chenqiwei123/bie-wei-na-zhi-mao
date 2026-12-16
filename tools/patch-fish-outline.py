# -*- coding: utf-8 -*-
"""把鱼的深色描边直接烘进帧里（比运行时垫剪影更贴合网格变形）"""
import io, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
p = os.path.join(ROOT, "tools", "build-art.py")
s = io.open(p, encoding="utf-8").read()

old_start = s.index("    # 追加剪影帧")
old_end = s.index("    atlas.save(os.path.join(OUT, out_name", old_start)
new = '''    # 鱼：把深色描边烘进帧（膨胀 alpha 取环带），在深青色水里才立得住
    if kind == "fish":
        for f in frames:
            im = f["im"]
            a = im.split()[3]
            grown = a.filter(ImageFilter.MaxFilter(9))
            ring = ImageChops.subtract(grown, a)
            ring = ring.point(lambda v: int(min(255, v * 0.85)))
            ink = Image.new("RGBA", im.size, (12, 44, 58, 255))
            ink.putalpha(ring)
            f["im"] = Image.alpha_composite(ink, im)
'''
s = s[:old_start] + new + s[old_end:]
s = s.replace("from PIL import Image, ImageFilter",
              "from PIL import Image, ImageFilter, ImageChops")
io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("改为烘焙描边")
