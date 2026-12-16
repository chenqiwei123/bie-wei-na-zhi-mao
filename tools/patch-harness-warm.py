# -*- coding: utf-8 -*-
"""截图脚手架支持 warm=N：先推进 N 步模拟再截图（用来出连续帧/GIF）"""
import io, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
p = os.path.join(ROOT, "tools", "shot-harness.html")
s = io.open(p, encoding="utf-8").read()

old = '[1200,2200,3200,4200].forEach(function(ms){ setTimeout(function(){ try{ if(typeof render==="function") render(0.016); }catch(e){} }, ms); });'
new = ('[1200,2200,3200,4200].forEach(function(ms){ setTimeout(function(){ '
       'try{ var w=+(new URLSearchParams(location.search).get("warm")||0);'
       ' for(var i=0;i<w;i++){ if(typeof update==="function") update(0.05); }'
       ' if(typeof render==="function") render(0.016); }catch(e){} }, ms); });')
if old in s:
    s = s.replace(old, new)
    io.open(p, "w", encoding="utf-8", newline="\n").write(s)
    print("已支持 warm=N")
else:
    print("未找到锚点")
