
/* ============================================================
 * RIG · 角色渲染框架（位图图集 + 网格变形）
 * ------------------------------------------------------------
 * 设计目标：
 *   1) 外观由预渲染原画承担，运行时只有 drawImage，四端像素一致；
 *   2) 骨骼感来自"分列网格变形"：每列以自身底边为轴，按配置做
 *      缩放 / 旋转 / 横移，可组合出呼吸、前倾、尾巴摆动、腾空、压扁；
 *   3) 角色配置与游戏逻辑解耦：新增角色只需在 define() 里加一段配置
 *      并往图集管线里加图，不进 game.js 改绘制代码；
 *   4) 图集缺失/加载失败 ⇒ 静默返回 false，调用方回落到旧的矢量绘制。
 *
 * 依赖（由 tools/build-art.py 生成）：window.ART_DATA
 *   ART_DATA.characters[id] = { atlas, size, cols, unit }
 *   ART_DATA.frames[id]     = { frameName: {x,y,w,h} }
 * ============================================================ */
var RIG = (function () {
  var R = { version: 2, ok: false, inited: false };
  var chars = {};                 /* id -> {cfg, img, frames} */
  var base = (typeof ART_BASE === "string") ? ART_BASE : "art/";

  /* ---------- 基础 ---------- */

  function mkImg(src) {
    var im = null;
    try {
      if (cv && cv.createImage) im = cv.createImage();
      else if (typeof Image !== "undefined") im = new Image();
    } catch (e) {}
    if (!im) return null;
    im.onload = function () { im.ok = true; R.ok = R.ready("cat") || R.ready("fish"); };
    im.onerror = function () { im.err = true; };
    try { im.src = src; } catch (e) {}
    return im;
  }

  /* 注册一个角色；cfg 里的数值都能被单独调，不用改框架代码 */
  R.define = function (id, cfg) {
    var meta = ART_DATA && ART_DATA.characters && ART_DATA.characters[id];
    if (!meta) return false;
    cfg = cfg || {};
    chars[id] = {
      cfg: {
        cols: cfg.cols || meta.cols || 9,
        unit: cfg.unit !== undefined ? cfg.unit : meta.unit,   /* 图集像素 → 场景单位 */
        anchor: cfg.anchor || "feet",                          /* feet | center */
        flip: !!cfg.flip,
        breath: cfg.breath || 0,        /* 呼吸幅度（列向拉伸） */
        leanGain: cfg.leanGain || 0,    /* 前倾增益 */
        tailFrom: cfg.tailFrom || 0.70, /* 尾巴起效的列位置 */
        tailSwing: cfg.tailSwing || 0,  /* 尾巴横向摆幅 */
        tailRoll: cfg.tailRoll || 0,    /* 尾巴旋转摆幅 */
        wobble: cfg.wobble || 0         /* 高频抖动（蓄力发抖） */
      },
      frames: (ART_DATA.frames && ART_DATA.frames[id]) || {},
      img: null,
      src: base + meta.atlas
    };
    return true;
  };

  R.prepare = function () {
    if (R.inited) return;
    R.inited = true;
    for (var id in chars) {
      if (chars.hasOwnProperty(id)) chars[id].img = mkImg(chars[id].src);
    }
  };

  R.ready = function (id) {
    var c = chars[id];
    return !!(c && c.img && c.img.ok);
  };

  R.frame = function (id, key) {
    var c = chars[id];
    if (!c) return null;
    return c.frames[key] || c.frames.idle || c.frames[Object.keys(c.frames)[0]];
  };

  /* ---------- 网格变形 ---------- */
  /* warp(u) ⇒ {sy,ox,oy}：u 是该列在角色上的横向位置 0..1
     坐标约定：x0 是角色左边界，baseY 是"列底边"在局部坐标里的 y；
     每列从 baseY 向上画 h 高。

     【为什么不再逐列旋转】
     逐列 rotate 时，每一列绕自己底边中点转，列与列之间会在顶部张开楔形缺口，
     缺口靠"加宽重叠"只能盖住一部分，盖不住的就是用户看到的"画面分开"。
     所以这里只做"平移 + 纵向缩放"：列宽不变、左右邻列贴合，
     弯曲感来自 ox 沿 u 的连续函数，永远不会有缝。整只角色的前倾/后仰
     交给外层一次 rotate（刚体旋转，天然无缝）。 */
  function deform(c, img, fr, x0, baseY, w, h, cols, warp, shiftY) {
    baseY += shiftY || 0;
    var cw = w / cols;
    var sw = fr.w / cols;
    /* 列之间绝对不能重叠：半透明角色（水里的鱼是 alpha 0.52）叠一条边就会
       双重合成出一条亮纹，看起来就是"画面被切成一条一条"。这里严格首尾相接。 */
    var ov = 0;
    for (var i = 0; i < cols; i++) {
      var u = (i + 0.5) / cols;
      var d = warp ? warp(u) : null;
      var sy = d && d.sy !== undefined ? d.sy : 1;
      var ox = d && d.ox !== undefined ? d.ox * w : 0;
      var oy = d && d.oy !== undefined ? d.oy * h : 0;
      c.save();
      c.translate(x0 + cw * i + ox, baseY + oy);
      if (sy !== 1) c.scale(1, sy);
      c.drawImage(img, fr.x + sw * i, fr.y, sw, fr.h, 0, -h, cw + ov, h);
      c.restore();
    }
  }

  /* ---------- 通用绘制 ---------- */
  /* st: {frame, w, h, flip, warp} —— 锚点由角色 cfg.anchor 决定 */
  R.draw = function (id, st) {
    var c0 = chars[id];
    if (!c0 || !c0.img || !c0.img.ok) return false;
    var fr = R.frame(id, st.frame);
    if (!fr) return false;
    var c = ctx;
    var baseY = c0.cfg.anchor === "center" ? st.h * 0.5 : 0;
    c.save();
    if (st.flip) c.scale(-1, 1);
    deform(c, c0.img, fr, -st.w * 0.5, baseY, st.w, st.h, c0.cfg.cols, st.warp);
    c.restore();
    return true;
  };

  /* ---------- 猫 ---------- */

  R.define("cat", {
    cols: 18, anchor: "feet",
    breath: 0.010, leanGain: 0.55, tailFrom: 0.70, tailSwing: 0.052, tailRoll: 0.055
  });

  /* 姿势表：把游戏状态翻成帧名。加姿势只改这张表 */
  function catPose() {
    if (Game.mode === "perform" || Game.mode === "clear") return "cheer";
    var P = Game.pounce;
    if (P && P.on) return P.pose || "run";       /* 扑鱼：跑 → 蹲 → 腾空 → 落地 → 跑回 */
    var p = Game.paw;
    if (p) {
      if (p.state === "slap" || p.state === "grip") return "reach";
      if (p.state === "slapback") return "land";
    }
    var F = Game.fish;
    if (F) {
      for (var i = 0; i < F.length; i++) {
        var s = F[i] && F[i].state;
        if (s === "jump" || s === "air" || s === "catch" || s === "hook") return "crouch";
      }
    }
    return "idle";
  }

  /* 每帧地面线换算成场景单位：让脚始终踩在 baseY 上，而不是每帧 bbox 的底边 */
  function catShift(fr) {
    if (!fr || fr.gy === undefined) return 0;
    return (fr.h - fr.gy) * chars.cat.cfg.unit;
  }

  R.catReady = function () { return R.ready("cat"); };

  /* 返回 true 表示已经用位图画完，调用方直接 return */
  R.cat = function (S) {
    R.prepare();
    var c0 = chars.cat;
    if (!c0 || !c0.img || !c0.img.ok) return false;

    var cfg = c0.cfg, t = Game.t || 0;
    var pose = catPose();
    var quick = (Game.pounce && Game.pounce.on) ? 13 : 9;   /* 跑动帧频，冲刺时更快 */
    var key = pose === "run" ? (((t * quick) | 0) % 2 ? "runA" : "runB") : pose;
    var fr = R.frame("cat", key);
    if (!fr) return false;

    var w = fr.w * cfg.unit, h = fr.h * cfg.unit;
    var br = Math.sin(t * 2.0);
    var ph = S.tailPhase || 0;
    var lean = S.lean || 0;
    var sq = S.squash || 1;
    var c = ctx;

    c.save();
    if (sq !== 1) c.scale(1 / sq, sq);       /* 整体挤压/拉伸（保留原系统语义） */
    /* 前倾：整只猫绕脚底刚体旋转一次。逐列转会把身体撕成一瓣一瓣 */
    if (lean) c.rotate(lean * cfg.leanGain * 0.5);

    var warp = function (u) {
      var sy = 1, ox = 0;
      sy += cfg.breath * br * (0.45 + 0.55 * u);
      if (pose === "cheer") sy += 0.006 * br * u;
      if (pose === "crouch") sy *= 1 - 0.012 * Math.abs(Math.sin(t * 7));
      if (pose === "leap") sy *= 1 + 0.018 * Math.sin(t * 6);
      if (pose === "land") sy *= 1 - 0.015 * Math.abs(Math.sin(t * 9));
      if (u > cfg.tailFrom) {
        var k = (u - cfg.tailFrom) / (1 - cfg.tailFrom);
        ox += Math.sin(ph * 1.35 + 0.7) * cfg.tailSwing * k * k;
        sy *= 1 + 0.008 * Math.sin(ph * 1.35 + 1.4) * k;
      }
      return { sy: sy, ox: ox };
    };

    /* 面朝右：直接按图（新原画就是朝右），需要反过来时改 cfg.flip */
    deform(c, c0.img, fr, -w * 0.5, 0, w, h, cfg.cols, warp, catShift(fr));
    c.restore();
    return true;
  };

  /* ---------- 鱼 ---------- */

  R.define("fish", { cols: 14, unit: 0, anchor: "center", tailFrom: 0.52, tailSwing: 0.085, tailRoll: 0.10 });

  /* 返回 true 表示已经用位图画完 */
  R.food = function (x, y, type, r, rot, opt) {
    R.prepare();
    var c0 = chars.fish;
    if (!c0 || !c0.img || !c0.img.ok) return false;
    var fr = R.frame("fish", "fish0");
    if (!fr) return false;

    var k = (r * 3.05) / fr.w;
    var w = fr.w * k, h = fr.h * k;
    var cfg = c0.cfg, c = ctx, t = Game.t || 0;
    var ph = t * 6.2 + (x + y) * 0.03;
    var dir = opt && opt.dir ? opt.dir : 1;

    c.save();
    c.translate(x, y);
    c.rotate(rot || 0);
    c.scale((opt && opt.sx ? opt.sx : 1) * dir, opt && opt.sy ? opt.sy : 1);

    /* 摆尾：整条鱼是一条连续的正弦波，越靠尾部幅值越大（k² 收紧根部，
       保证头和身体几乎不动），只平移不旋转，所以永远不会断开 */
    var warp = function (u) {
      var k2 = u > cfg.tailFrom ? (u - cfg.tailFrom) / (1 - cfg.tailFrom) : 0;
      var ox = Math.sin(ph - k2 * 1.4) * cfg.tailSwing * k2 * k2;
      var sy = 1 + 0.02 * Math.sin(ph - k2 * 1.4 + 0.8) * k2;
      return { ox: ox, sy: sy };
    };

    deform(c, c0.img, fr, -w * 0.5, h * 0.5, w, h, cfg.cols, warp);
    c.restore();
    return true;
  };

  return R;
})();
