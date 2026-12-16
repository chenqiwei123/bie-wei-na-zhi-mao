# -*- coding: utf-8 -*-
"""收尾：去掉调试字段、取消猫的额外右移"""
import io, os, re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
p = os.path.join(ROOT, "src", "art", "runtime.js")
s = io.open(p, encoding="utf-8").read()

# 1. 去掉 mesh 里的 A._dbg
s = re.sub(r"\n\s*A\._dbg = \{[\s\S]*?\};\n", "\n", s, count=1)
# 2. 去掉 drawCat 里的 A._catDbg
s = re.sub(r"\n\s*A\._catDbg = \{[\s\S]*?c\.getTransform\(\)\) : null \};\n", "\n", s, count=1)
# 3. 取消额外位移
s = s.replace("mesh(c, A.catImg, fr, -w * 0.5 - w * 0.05, -h, w, h, warp, 9);",
              "mesh(c, A.catImg, fr, -w * 0.5, -h, w, h, warp, 9);")

io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("调试字段:", "仍有" if "_dbg" in s else "已清空")
