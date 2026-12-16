# -*- coding: utf-8 -*-
"""把 runtime.js 的姿势映射改成真实状态机（slap/grip/slapback/鱼跃出）"""
import io, os, re

p = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "src", "art", "runtime.js")
s = io.open(p, encoding="utf-8").read()

start = s.index("  function catPose() {")
end = s.index("  /* 猫：主入口", start)
new = '''  function catPose() {
    if (Game.mode === "perform" || Game.mode === "clear") return "cheer";
    var h = Game.hop;
    if (h && h.on) {
      var u = clamp(h.t / (h.dur || .62), 0, 1);
      if (u < .30) return "run";
      if (u < .42) return "crouch";
      if (u < .84) return "leap";
      return "land";
    }
    var p = Game.paw;
    if (p) {
      if (p.state === "slap" || p.state === "grip") return "reach";
      if (p.state === "slapback") return "land";
    }
    var F = Game.fish;
    if (F) {
      for (var i = 0; i < F.length; i++) {
        var st = F[i] && F[i].state;
        if (st === "jump" || st === "air" || st === "catch" || st === "hook") return "crouch";
      }
    }
    return "idle";
  }

'''
s = s[:start] + new + s[end:]
io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("catPose 已改为按 slap/grip/slapback/鱼跃出 映射")
