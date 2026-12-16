/* ============================================================
 * ART · 位图精灵 + 网格变形（2D 伪骨骼）
 * 思路：角色外观由 AI 原画承担（笔触/毛发/高光都在图里），
 *       运行时只做 drawImage 分列微变形（呼吸、前倾、尾巴弹动、
 *       挤压拉伸），所以四端表现一致，且没有 Spine/DragonBones
 *       运行时与体积成本。
 * ============================================================ */
var ART = (function () {
  var A = { inited: false, catOk: false, fishOk: false, on: true };
  var CAT_UNIT = 274 / 300;   /* 图集 300px 高 ↔ 场景 168 单位（约等于原矢量猫） */

  function mkImg(src) {
    var im = null;
    try {
      if (cv && cv.createImage) im = cv.createImage();
      else if (typeof Image !== "undefined") im = new Image();
    } catch (e) {}
    if (!im) return null;
    im.onload = function () {
      im.ok = true;
      if (im === A.catImg) A.catOk = true;
      if (im === A.fishImg) A.fishOk = true;
    };
    im.onerror = function () { im.err = true; };
    try { im.src = src; } catch (e) {}
    return im;
  }

  A.init = function () {
    if (A.inited) return;
    A.inited = true;
    /* 图集根目录：小游戏包内是 art/；网页/截图工具可用 ART_BASE 覆盖 */
    var base = (typeof ART_BASE === "string" && ART_BASE) ? ART_BASE : "art/";
    A.catImg = mkImg(base + "cat-atlas.png");
    A.fishImg = mkImg(base + "fish-atlas.png");
  };

  /* 分列网格变形：每列以自身底边为轴，做 rotate / scaleY / 平移 */
  function mesh(c, im, f, x0, y0, w, h, warp, cols) {
    cols = cols || 9;
    var cw = w / cols, sw = f.w / cols, ov = Math.max(1.5, cw * 0.16);
    for (var i = 0; i < cols; i++) {
      var u = (i + 0.5) / cols;
      var d = warp ? warp(u) : null;
      var ox = d && d.ox !== undefined ? d.ox * w : 0, oy = d && d.oy !== undefined ? d.oy * h : 0;
      var rot = d ? (d.rot || 0) : 0, sy = d && d.sy !== undefined ? d.sy : 1;
      c.save();
      c.translate(x0 + cw * (i + 0.5) + ox, y0 + h + oy);
      if (rot) c.rotate(rot);
      if (sy !== 1) c.scale(1, sy);
      c.drawImage(im, f.x + sw * i, f.y, sw, f.h, -cw * 0.5 - ov * 0.5, -h, cw + ov, h);
      c.restore();
    }
  }

  function frame(pose) {
    var F = ART_DATA.cat.frames;
    return F[pose] || F.idle;
  }

  /* 把游戏状态映射成姿势帧 */
  function catPose() {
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

  /* 猫：主入口。返回 true 表示已用位图绘制，false 交给原矢量兜底 */
  A.drawCat = function (S, skinId) {
    if (!A.on) return false;
    A.init();
    if (!(A.catImg && A.catImg.ok)) return false;
    if (skinId && skinId !== "orange" && skinId !== "hero" && skinId !== "tabby") return false;

    var t = Game.t || 0;
    var pose = catPose();
    var fr = frame(pose === "run" ? (((t * 9) | 0) % 2 ? "runA" : "runB") : pose);
    var w = fr.w * CAT_UNIT, h = fr.h * CAT_UNIT;
    var br = Math.sin(t * 2.0);            /* 呼吸 */
    var ph = S.tailPhase || 0;             /* 尾巴相位（沿用原系统） */
    var lean = S.lean || 0;
    var sq = S.squash || 1;
    var c = ctx;
    c.save();
    c.scale(1 / sq, sq);
    c.scale(-1, 1);            /* 面朝右：与原矢量猫的朝向一致 */

    var warp = function (u) {
      var rot = 0, sy = 1, ox = 0;
      /* 呼吸：从脚底向上放大，头随之上浮 */
      sy += (0.010 + (pose === "cheer" ? 0.006 : 0)) * br * (0.55 + 0.45 * u);
      /* 整体前倾：所有列同角度 = 剪切式倾斜，顶部移动更多 */
      rot += lean * 0.55;
      /* 尾巴：右侧 30% 做弹性摆动（惯性链在代码里，纹理不用变） */
      if (u > 0.70) {
        var k = (u - 0.70) / 0.30;
        ox += Math.sin(ph * 1.35 + 0.7) * 0.052 * k * k;
        rot += Math.sin(ph * 1.35) * 0.055 * k;
      }
      /* 腾空：整体轻微拉长，落地：压扁 */
      if (pose === "leap") { sy *= 1 + 0.02 * Math.sin(t * 6); }
      if (pose === "land") { sy *= 1 - 0.015 * Math.abs(Math.sin(t * 9)); }
      return { rot: rot, sy: sy, ox: ox };
    };

    mesh(c, A.catImg, fr, -w * 0.5 - w * 0.06, -h, w, h, warp, 9);
    c.restore();
    return true;
  };

  /* 鱼：单帧 + 尾鳍摆动（右侧列做横向波） */
  A.drawFood = function (x, y, type, r, rot, opt) {
    if (!A.on) return false;
    if (type === "can") return false;
    A.init();
    if (!(A.fishImg && A.fishImg.ok)) return false;
    var fr = ART_DATA.fish.frames.fish0;
    var k = (r * 3.05) / fr.w;
    var w = fr.w * k, h = fr.h * k;
    var c = ctx, t = Game.t || 0;
    var dir = opt && opt.dir ? opt.dir : 1;
    var ph = t * 7.4 + (x + y) * 0.03;
    c.save();
    c.translate(x, y);
    c.rotate(rot || 0);
    c.scale((opt && opt.sx ? opt.sx : 1) * dir, opt && opt.sy ? opt.sy : 1);
    var warp = function (u) {
      var ox = 0, rot = 0;
      if (u > 0.72) {
        var q = (u - 0.72) / 0.28;
        ox += Math.sin(ph) * 0.10 * q * q;
        rot += Math.sin(ph - 0.5) * 0.10 * q;
      }
      return { rot: rot, ox: ox };
    };
    mesh(c, A.fishImg, fr, -w * 0.5, -h * 0.5, w, h, warp, 6);
    c.restore();
    return true;
  };

  return A;
})();
