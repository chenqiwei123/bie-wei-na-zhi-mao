
/* ============================================================
 * RIG · 角色渲染框架 v3（整图刚体 + 连续仿射）
 * ------------------------------------------------------------
 * 【为什么砍掉"分列网格"】
 * v2 把一帧切成 N 列、每列单独 drawImage 再错位，用来模拟尾巴摆动。
 * 只要列与列之间存在任何位移差，边界上就必然出现一条台阶；再叠加
 * 源矩形取到小数像素（缩放后必然出现）与半透明双重合成，画面就被切成
 * 一条一条——用户看到的"猫和鱼散开"就是这件事，参数怎么调都盖不住。
 *
 * v3 换架构：**一个角色永远只有一次 drawImage**，位图不可再分割；
 * 骨骼感全部来自"整体仿射 + 支点"：
 *   - 绕支点旋转：支点放在前爪 / 鱼头，远端（尾巴）自然扫动；
 *   - 非等比缩放：呼吸、腾空拉伸、落地压扁；
 *   - 微小剪切：尾巴/身体的 S 形摆动提示；
 *   - 帧序列：跑动 A/B 交替、蹲/跃/落各自成帧。
 * 这些变换对整张图是连续的，数学上不可能产生裂缝。
 *
 * 依赖（由 tools/build-art.py 生成）：window.ART_DATA
 *   ART_DATA.characters[id] = { atlas, size, cols, unit }
 *   ART_DATA.frames[id]     = { frameName: {x,y,w,h,gy} }
 * ============================================================ */
var RIG = (function () {
  var R = { version: 3, ok: false, inited: false };
  var chars = {};
  var base = (typeof ART_BASE === "string") ? ART_BASE : "art/";

  /* 图集版本戳：网页端图集走 Service Worker / 浏览器缓存，而 game.js 是网络优先，
     一旦"新代码 + 旧图集"，帧坐标就会落在旧图的空白区 → 角色整只消失。
     所以网页端给图集地址加 ?v=<构建版本>，让图集与代码永远同版本。 */
  var assetVer = "";
  try {
    assetVer = (typeof ART_DATA !== "undefined" && ART_DATA && ART_DATA.assetVer) || "";
    if (!assetVer || assetVer.indexOf("__") === 0) assetVer = "";
  } catch (e) { assetVer = ""; }
  var httpPage = false;
  try { httpPage = (typeof location !== "undefined") && /^https?:$/.test(location.protocol); } catch (e) {}
  function atlasUrl(name) {
    return base + name + (httpPage && assetVer ? ("?v=" + assetVer) : "");
  }

  /* ---------- 基础 ---------- */

  /* 造图片对象：小游戏三端各自只认自己的工厂，而且版本之间差得离谱——
     微信小游戏是 wx.createImage()，屏幕画布不一定有 createImage；
     抖音是 tt.createImage()，支付宝是 my.createImage()；
     网页端才有全局 Image。
     之前只试 canvas.createImage → Image，小游戏里两个都没有，直接返回 null，
     于是猫和鱼永远走矢量兜底，看起来像"老版本"。这里按能力探一遍。 */
  function newImage() {
    var api = (typeof HOST !== "undefined" && HOST && HOST.api) || null;
    var tries = [
      function () { return api && api.createImage ? api.createImage() : null; },
      function () { return (typeof wx !== "undefined" && wx && wx.createImage) ? wx.createImage() : null; },
      function () { return (typeof tt !== "undefined" && tt && tt.createImage) ? tt.createImage() : null; },
      function () { return (typeof my !== "undefined" && my && my.createImage) ? my.createImage() : null; },
      function () { return (cv && cv.createImage) ? cv.createImage() : null; },
      function () { return (typeof GameGlobal !== "undefined" && GameGlobal && GameGlobal.Image) ? new GameGlobal.Image() : null; },
      function () { return (typeof Image !== "undefined") ? new Image() : null; }
    ];
    for (var i = 0; i < tries.length; i++) {
      var im = null;
      try { im = tries[i](); } catch (e) { im = null; }
      if (im) return im;
    }
    return null;
  }

  function mkImg(id, src) {
    var im = newImage();
    if (!im) return null;
    /* 先登记再设 src：有些宿主的 onload 是同步触发的，如果此时 chars[id].img
       还是 null，onload 里回查就绪状态会再建一张图，形成递归建图 */
    var c0 = chars[id];
    if (c0) c0.img = im;
    im.onload = function () {
      /* 尺寸自检：图集尺寸与清单不符时一律当失败，回落矢量绘制，
         宁可画一只矢量鱼，也不能出现"只有环没有鱼"的空画面 */
      var meta = ART_DATA && ART_DATA.characters && ART_DATA.characters[id];
      if (meta && meta.size && im.naturalWidth && im.naturalHeight &&
          (im.naturalWidth !== meta.size[0] || im.naturalHeight !== meta.size[1])) {
        im.err = true;
        return;
      }
      im.ok = true;
      R.ok = true;
    };
    im.onerror = function () { im.err = true; };
    try { im.src = src; } catch (e) {}
    return im;
  }

  R.define = function (id, cfg) {
    var meta = ART_DATA && ART_DATA.characters && ART_DATA.characters[id];
    if (!meta) return false;
    cfg = cfg || {};
    chars[id] = {
      cfg: {
        unit: cfg.unit !== undefined ? cfg.unit : meta.unit,
        anchor: cfg.anchor || "feet",      /* feet | center */
        flip: !!cfg.flip,
        leanGain: cfg.leanGain || 0.55,    /* 前倾（绕前爪旋转）增益 */
        tailSwing: cfg.tailSwing || 0.02,  /* 剪切幅度：整体宽度的占比 */
        pivotX: cfg.pivotX !== undefined ? cfg.pivotX : 0.10
      },
      frames: (ART_DATA.frames && ART_DATA.frames[id]) || {},
      img: null,
      src: atlasUrl(meta.atlas)
    };
    return true;
  };

  R.prepare = function () {
    if (R.inited) return;
    R.inited = true;
    for (var id in chars) {
      if (chars.hasOwnProperty(id)) {
        chars[id].img = mkImg(id, chars[id].src);
      }
    }
  };

  R.ready = function (id) {
    var c = chars[id];
    if (!c) return false;
    if (c.img && c.img.ok) return true;
    /* 自愈：首次 prepare 时宿主可能还没就绪，或图集被判尺寸不符；
       允许重建一次，避免永久卡在矢量兜底 */
    if (!c.img || (c.img.err && !c.img.retried)) {
      if (c.img) c.img.retried = true;
      mkImg(id, c.src);
    }
    return !!(c.img && c.img.ok);
  };

  R.frame = function (id, key) {
    var c = chars[id];
    if (!c) return null;
    return c.frames[key] || c.frames.idle || c.frames[Object.keys(c.frames)[0]];
  };

  /* 地面线：把每帧自己的脚底（gy）对齐到 baseY，避免腾空帧整只飘起来 */
  function shiftOf(c0, fr) {
    if (!fr || fr.gy === undefined) return 0;
    return (fr.h - fr.gy) * c0.cfg.unit;
  }

  /* ---------- 通用绘制 ---------- */
  R.draw = function (id, st) {
    var c0 = chars[id];
    if (!c0 || !c0.img || !c0.img.ok) return false;
    var fr = R.frame(id, st.frame);
    if (!fr) return false;
    var c = ctx;
    c.save();
    if (st.flip) c.scale(-1, 1);
    c.drawImage(c0.img, fr.x, fr.y, fr.w, fr.h,
                -st.w * 0.5, -st.h * (c0.cfg.anchor === "center" ? 0.5 : 1), st.w, st.h);
    c.restore();
    return true;
  };

  /* ---------- 猫 ---------- */

  R.define("cat", { anchor: "feet", leanGain: 0.55, tailSwing: 0.022, pivotX: 0.12 });

  function catPose() {
    /* 首页/衣橱的小剧场：动作状态机直接指定用哪一帧，别的逻辑不要插手 */
    if (Game.poseHold) return Game.poseHold;
    if (Game.mode === "perform" || Game.mode === "clear") return "cheer";
    var P = Game.pounce;
    if (P && P.on) return P.pose || "run";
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
    /* 岸边巡视用待机帧慢走（跑动帧是大跨步腾空的姿势，慢走时会像在飞），
       步态靠调用方的上下颠 + 压扁伸展来表达 */
    if (Game.catPatrol && Game.catPatrol.moving) return "idle";
    return "idle";
  }

  R.catReady = function () { return R.ready("cat"); };

  R.cat = function (S) {
    R.prepare();
    var c0 = chars.cat;
    if (!c0) return false;
    if (!c0.img || !c0.img.ok) R.ready("cat");
    if (!c0.img || !c0.img.ok) return false;

    var cfg = c0.cfg, t = Game.t || 0;
    var pose = catPose();
    /* 帧交替速度：冲刺最快、巡视是散步、其余居中 */
    var quick = (Game.pounce && Game.pounce.on) ? 13
              : ((Game.catPatrol && Game.catPatrol.moving) ? 6.5 : 9);
    var key = pose === "run" ? (((t * quick) | 0) % 2 ? "runA" : "runB") : pose;
    var fr = R.frame("cat", key);
    if (!fr) return false;

    var w = fr.w * cfg.unit, h = fr.h * cfg.unit;
    var br = Math.sin(t * 2.0);
    var ph = S.tailPhase || 0;
    var lean = S.lean || 0;
    var sq = S.squash || 1;
    var c = ctx;

    /* 姿态附加：全部作用在整张图上，绝不动像素切片 */
    var sx = 1, sy = 1;
    if (pose === "crouch") sy *= 1 - 0.010 * Math.abs(Math.sin(t * 7));   /* 蓄力发抖 */
    if (pose === "leap")   { sy *= 1.020; sx *= 0.988; }                  /* 腾空拉伸 */
    if (pose === "land")   { sy *= 0.975; sx *= 1.018; }                  /* 落地压扁 */
    if (pose === "cheer")  sy *= 1 + 0.008 * Math.abs(br);
    if (pose === "idle")   sy *= 1 + 0.006 * br;                          /* 呼吸 */

    c.save();
    if (S.flip) c.scale(-1, 1);                /* 转身：整图镜像，姿态参数不用重算 */
    if (sq !== 1) c.scale(1 / sq, sq);

    /* 前倾：绕前爪支点旋转，尾巴在远端自然扫动，头不会跟着甩 */
    var px = w * cfg.pivotX, ang = lean * cfg.leanGain * 0.5;
    c.translate(px, 0);
    c.rotate(ang);
    c.scale(sx, sy);
    c.translate(-px, 0);

    /* 尾巴提示：整图连续剪切（顶边横移，脚底不动） */
    var sh = Math.sin(ph * 1.35 + 0.7) * cfg.tailSwing * (w / Math.max(1, h));
    c.transform(1, 0, sh, 1, 0, 0);

    c.drawImage(c0.img, fr.x, fr.y, fr.w, fr.h,
                -w * 0.5, -h + shiftOf(c0, fr), w, h);
    c.restore();
    return true;
  };

  /* ---------- 鱼 ---------- */

  R.define("fish", { anchor: "center", tailSwing: 0.055, pivotX: -0.24 });

  R.food = function (x, y, type, r, rot, opt) {
    R.prepare();
    var c0 = chars.fish;
    if (!c0) return false;
    if (!c0.img || !c0.img.ok) R.ready("fish");
    if (!c0.img || !c0.img.ok) return false;
    var sp = (opt && opt.sp) ? Math.min(3, opt.sp | 0) : 0;
    var fr = R.frame("fish", "fish" + sp);
    if (!fr) return false;

    var k = (r * 3.05) / fr.w, w = fr.w * k, h = fr.h * k;
    var t = Game.t || 0, ph = t * 6.2 + (x + y) * 0.03;
    var dir = opt && opt.dir ? opt.dir : 1;
    var c = ctx;

    c.save();
    c.translate(x, y);
    c.rotate(rot || 0);
    c.scale(((opt && opt.sx) ? opt.sx : 1) * dir, (opt && opt.sy) ? opt.sy : 1);

    /* 摆尾：绕鱼头支点整体摆动 + 轻微纵向剪切，看起来是整条鱼在游，
       而不是"身体被切片后各自扭动" */
    var hp = w * (c0.cfg.pivotX || -0.24);
    c.translate(hp, 0);
    c.rotate(Math.sin(ph) * 0.050);
    c.scale(1 + 0.012 * Math.sin(ph * 1.7), 1);
    c.translate(-hp, 0);
    c.transform(1, 0, Math.sin(ph + 1.1) * c0.cfg.tailSwing * 0.5 * (w / Math.max(1, h)), 1, 0, 0);

    c.drawImage(c0.img, fr.x, fr.y, fr.w, fr.h, -w * 0.5, -h * 0.5, w, h);
    c.restore();
    return true;
  };

  return R;
})();
