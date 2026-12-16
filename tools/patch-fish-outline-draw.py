# -*- coding: utf-8 -*-
"""移除运行时剪影垫底（描边已烘进图集）"""
import io, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
p = os.path.join(ROOT, "src", "art", "runtime.js")
s = io.open(p, encoding="utf-8").read()

start = s.find("    /* 深色剪影垫底")
end = s.find("    var warp = function (u) {", start)
if start > 0 and end > start:
    s = s[:start] + s[end:]
    io.open(p, "w", encoding="utf-8", newline="\n").write(s)
    print("运行时剪影已移除")
else:
    print("未找到剪影块，跳过")
