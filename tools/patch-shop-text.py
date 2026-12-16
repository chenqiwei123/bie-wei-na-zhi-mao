# -*- coding: utf-8 -*-
"""衣柜只剩动作后，文案与页签形态跟着改"""
import io
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
P = os.path.join(ROOT, "src", "game.js")
s = io.open(P, encoding="utf-8").read()


def sub1(pattern, repl, label):
    global s
    new, n = re.subn(pattern, repl, s, count=1)
    if n != 1:
        raise SystemExit("锚点未命中: " + label)
    s = new
    print("· " + label)


# 标题与入口改名：现在只卖动作
sub1(r'sticker\("猫咪衣柜",W\*\.5,86', 'sticker("猫咪小动作",W*.5,86', "商城标题")
sub1(r'uiBtn\("猫咪衣柜",cx-bw/2', 'uiBtn("猫咪动作",cx-bw/2', "首页入口")

# 页签不再铺满整行（只剩一个时像横幅），改成左侧小胶囊
sub1(r"  const tw=w-36;", "  const tw=Math.min(104,w-36);", "页签宽度")

io.open(P, "w", encoding="utf-8", newline="\n").write(s)
print("done")
