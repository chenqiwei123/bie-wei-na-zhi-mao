# -*- coding: utf-8 -*-
"""下架全部旧皮肤：猫/鱼只保留唯一外观，衣柜只卖"动作"，老存档自动迁移"""
import io
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
P = os.path.join(ROOT, "src", "game.js")
s = io.open(P, encoding="utf-8").read()


def sub1(pattern, repl, label, flags=0):
    global s
    new, n = re.subn(pattern, repl, s, count=1, flags=flags)
    if n != 1:
        raise SystemExit("锚点未命中: " + label)
    s = new
    print("· " + label)


# 1) 商品表：猫/鱼只剩默认款（不再售卖变体）
sub1(r"const CATS=\[[\s\S]*?\];", 'const CATS=[\n  {id:"orange",name:"橘猫",price:0,desc:"唯一外观，胖橘一只"}\n];', "CATS 单款")
sub1(r"const FOODS=\[[\s\S]*?\];", 'const FOODS=[\n  {id:"fish",name:"银鳞鱼",price:0,desc:"唯一外观，水里的标配"}\n];', "FOODS 单款")

# 2) 调色板：只留默认一套（矢量兜底用）
sub1(r"const SKIN=\{[\s\S]*?\n\};",
     'const SKIN={\n  orange:{fur:P.orange,shade:P.orangeD,light:P.orangeL,line:P.ink}\n};', "SKIN 单款")
sub1(r"const FISH_SKIN=\{[\s\S]*?\n\};",
     'const FISH_SKIN={\n  fish:{back:"#3F7186",body:"#8FB9C6",belly:"#EDF6F6",fin:"#6FA3B4",accent:"#2E5A6B"}\n};', "FISH_SKIN 单款")

# 3) 衣柜：只保留"猫动作"一栏
sub1(r"function ownedKey\(\)\{[^\n]*\}",
     'function ownedKey(){ return "act"; }', "ownedKey")
sub1(r"function shopList\(\)\{[^\n]*\}",
     'function shopList(){ return ACTIONS; }', "shopList")
sub1(r"function isUsing\(id\)\{[\s\S]*?\n\}",
     'function isUsing(id){\n  return save.catAct===id;\n}', "isUsing")
sub1(r"function equip\(id\)\{[\s\S]*?\n\}",
     'function equip(id){\n  save.catAct=id; playPerk(id);\n  persist();\n  Sfx.step();\n}', "equip")
sub1(r"function openShop\(\)\{[^\n]*\}",
     'function openShop(){ Scene="shop"; SHOP.tab=0; Sfx.openPanel(); }', "openShop")

# 4) 商城页签：一栏
sub1(r'  const tabs=\["猫皮肤","鱼皮肤","猫动作"\];',
     '  const tabs=["猫动作"];', "tabs")
sub1(r"  const tw=\(w-36-16\)/3;\n  for\(let i=0;i<3;i\+\+\)\{",
     "  const tw=w-36;\n  for(let i=0;i<1;i++){", "tab 布局")
sub1(r'    if\(SHOP\.tab===0\) drawCatChip\(px,py,it\.id\);\n    else if\(SHOP\.tab===1\) drawFood\(px,py,it\.id,17,0,\{\}\);\n    else drawActIcon\(px,py,it\.id\);',
     '    drawActIcon(px,py,it.id);', "商品图标")

# 5) 存档迁移：任何旧皮肤 id 一律回落默认款
sub1(r"  if\(save\.owned\.cat\.indexOf\(save\.catSkin\)<0\) save\.owned\.cat\.push\(save\.catSkin\);\n  if\(save\.owned\.fish\.indexOf\(save\.foodSkin\)<0\) save\.owned\.fish\.push\(save\.foodSkin\);",
     '  /* 旧皮肤已下架：统一迁移到唯一外观，避免出现不存在的 id */\n'
     '  if(save.catSkin!=="orange") save.catSkin="orange";\n'
     '  if(save.foodSkin!=="fish") save.foodSkin="fish";\n'
     '  save.owned.cat=["orange"];\n'
     '  save.owned.fish=["fish"];', "存档迁移")

io.open(P, "w", encoding="utf-8", newline="\n").write(s)
print("game.js", len(s), "B")
