# -*- coding: utf-8 -*-
"""鱼：先垫一层深色剪影（在深色水里更立体），并略微放大"""
import io, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
p = os.path.join(ROOT, "src", "art", "runtime.js")
s = io.open(p, encoding="utf-8").read()

s = s.replace('var k = (r * 2.7) / fr.w;', 'var k = (r * 3.05) / fr.w;')

anchor = '''    var warp = function (u) {
      var ox = 0, rot = 0;'''
add = '''    /* 深色剪影垫底：充当描边，避免在深青色水里"糊掉" */
    var ink = ART_DATA.fish.frames.fish0ink;
    if (ink) {
      c.save();
      c.globalAlpha = (c.globalAlpha === undefined ? 1 : c.globalAlpha) * 0.42;
      c.drawImage(A.fishImg, ink.x, ink.y, ink.w, ink.h,
        -w * 0.5 - w * 0.03, -h * 0.5 - h * 0.03, w * 1.06, h * 1.06);
      c.restore();
    }
    var warp = function (u) {
      var ox = 0, rot = 0;'''
assert anchor in s
s = s.replace(anchor, add, 1)
io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("drawFood 已加剪影 + 放大")
