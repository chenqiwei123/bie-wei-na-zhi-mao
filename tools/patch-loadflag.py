# -*- coding: utf-8 -*-
"""图片加载完成后同步 catOk/fishOk，避免位图猫和矢量爪同时出现"""
import io, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
p = os.path.join(ROOT, "src", "art", "runtime.js")
s = io.open(p, encoding="utf-8").read()

old = '    im.onload = function () { im.ok = true; };'
new = ('    im.onload = function () {\n'
       '      im.ok = true;\n'
       '      if (im === A.catImg) A.catOk = true;\n'
       '      if (im === A.fishImg) A.fishOk = true;\n'
       '    };')
assert old in s, "锚点未命中"
s = s.replace(old, new)
io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("已同步 catOk/fishOk")
