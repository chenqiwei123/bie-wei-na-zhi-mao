# -*- coding: utf-8 -*-
"""猫朝右：水平镜像（原矢量猫也是尾在左、面朝右），并同步位移量"""
import io, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
p = os.path.join(ROOT, "src", "art", "runtime.js")
s = io.open(p, encoding="utf-8").read()

old = """    c.save();
    c.scale(1 / sq, sq);
"""
new = """    c.save();
    c.scale(1 / sq, sq);
    c.scale(-1, 1);            /* 面朝右：与原矢量猫的朝向一致 */
"""
assert old in s
s = s.replace(old, new, 1)

old2 = "mesh(c, A.catImg, fr, -w * 0.5 + w * 0.05, -h, w, h, warp, 9);"
new2 = "mesh(c, A.catImg, fr, -w * 0.5 - w * 0.05, -h, w, h, warp, 9);"
assert old2 in s
s = s.replace(old2, new2)
io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("猫已水平镜像（面朝右）")
