/* ==========================================================================
   不许抢我的鱼 · 水面抢鱼  —— 四端同源源码（微信 / 抖音 / 支付宝 / 网页）
   --------------------------------------------------------------------------
   单文件入口：所有绘制 / 玩法 / 场景都在 game.js 里，不依赖任何外部资源。
   开放数据域（好友排行榜）在 open-data/index.js。
   目录：
     game.js              入口（本文件）
     game.json            小游戏配置（竖屏 + openDataContext）
     project.config.json  开发者工具工程配置
     open-data/index.js   开放数据域：画好友排行榜
   ========================================================================== */

/* ---------- 平台 / 画布 ---------- */
/* ==========================================================================
   平台适配层：同一份 game.js 跑 微信 / 抖音 / 支付宝 小游戏
   探测运行环境，把三家的 API 差异收敛成一套 wx 风格接口 WX。
   调用方仍然写 WX.createCanvas() / WX.getStorageSync(k) 这类老写法。
   ========================================================================== */
const HOST = (function(){
  const hasMy = (typeof my !== "undefined") && my;
  const hasTT = (typeof tt !== "undefined") && tt;
  const hasWX = (typeof wx !== "undefined") && wx;
  if (hasMy && typeof my.createCanvas === "function") return { id:"alipay", api:my };
  if (hasTT && typeof tt.createCanvas === "function") return { id:"douyin", api:tt };
  if (hasWX && wx.__web) return { id:"web", api:wx };
  if (hasWX && typeof wx.createCanvas === "function") return { id:"wechat", api:wx };
  if (hasMy) return { id:"alipay", api:my };
  if (hasTT) return { id:"douyin", api:tt };
  if (hasWX) return { id:"wechat", api:wx };
  return { id:"web", api:null };
})();
const PLATFORM = HOST.id;
const IS_ALIPAY = PLATFORM === "alipay";
const IS_DOUYIN = PLATFORM === "douyin";
const IS_WECHAT = PLATFORM === "wechat";

const WX = (function(){
  const api = HOST.api;
  if (!api) return null;
  const F = {};

  F.createCanvas = function(){
    try { const c = api.createCanvas(); if (c) return c; } catch(e){}
    if (typeof canvas !== "undefined" && canvas) return canvas;
    if (typeof document !== "undefined") { try { return document.createElement("canvas"); } catch(e){} }
    return null;
  };

  F.getSystemInfoSync = function(){
    try { if (api.getSystemInfoSync) return api.getSystemInfoSync(); } catch(e){}
    if (typeof window !== "undefined" && window.innerWidth)
      return { windowWidth:window.innerWidth, windowHeight:window.innerHeight, pixelRatio:window.devicePixelRatio||1 };
    return { windowWidth:375, windowHeight:812, pixelRatio:2 };
  };

  /* 右上角胶囊按钮的位置：只在真机/基础库有，开发者工具里通常拿不到 */
  F.getMenuButtonBoundingClientRect = function(){
    try { if (typeof api.getMenuButtonBoundingClientRect === "function") return api.getMenuButtonBoundingClientRect(); } catch(e){}
    return null;
  };

  F.onTouchStart = function(cb){
    if (typeof api.onTouchStart === "function"){ try { api.onTouchStart(cb); return; } catch(e){} }
    if (typeof api.onTouchMove === "function"){ try { api.onTouchStart = cb; } catch(e){} }
  };

  /* 缓存：支付宝是对象入参 + {data} 出参，微信/抖音是位置入参 */
  F.getStorageSync = function(k){
    try {
      if (IS_ALIPAY){
        const r = api.getStorageSync({ key:k });
        return r ? r.data : undefined;
      }
      return api.getStorageSync(k);
    } catch(e){ return undefined; }
  };
  F.setStorageSync = function(k, v){
    try {
      if (IS_ALIPAY) api.setStorageSync({ key:k, data:v });
      else api.setStorageSync(k, v);
    } catch(e){}
  };

  F.createInnerAudioContext = (typeof api.createInnerAudioContext === "function")
    ? function(){ try { return api.createInnerAudioContext(); } catch(e){ return null; } } : null;

  /* 只有微信用 WebAudio 实时合成音效；其余端会走 InnerAudioContext 兜底或静音 */
  F.createWebAudioContext = (typeof api.createWebAudioContext === "function")
    ? function(){ return api.createWebAudioContext(); } : null;

  F.createRewardedVideoAd = function(opt){
    try {
      if (typeof api.createRewardedVideoAd === "function") return api.createRewardedVideoAd(opt);
      if (IS_ALIPAY && typeof api.createRewardedAd === "function") return api.createRewardedAd(opt);
    } catch(e){}
    return null;
  };

  F.getOpenDataContext = (typeof api.getOpenDataContext === "function")
    ? function(){ try { return api.getOpenDataContext(); } catch(e){ return null; } } : null;

  F.setUserCloudStorage = (typeof api.setUserCloudStorage === "function")
    ? function(o){ try { api.setUserCloudStorage(o); } catch(e){} } : null;

  F.shareAppMessage = (typeof api.shareAppMessage === "function")
    ? function(o){ try { api.shareAppMessage(o); } catch(e){} } : null;

  F.onShareAppMessage = (typeof api.onShareAppMessage === "function")
    ? function(cb){ try { api.onShareAppMessage(cb); } catch(e){} } : null;

  F.showShareMenu = (typeof api.showShareMenu === "function")
    ? function(o){ try { api.showShareMenu(o); } catch(e){} } : null;

  F.setInnerAudioOption = (typeof api.setInnerAudioOption === "function")
    ? function(o){ try { api.setInnerAudioOption(o); } catch(e){} } : null;

  return F;
})();

/* ---------- 壳内原生能力（iOS Capacitor）：浏览器和小游戏里全部静默降级 ---------- */
const Native = (function(){
  const win = (typeof window !== "undefined") ? window : null;
  const cap = win && win.Capacitor;
  const on = !!(cap && typeof cap.isNativePlatform === "function" && cap.isNativePlatform());
  function call(name, method, args){
    try{
      const p = cap.Plugins && cap.Plugins[name];
      if(!p || typeof p[method] !== "function") return;
      const r = p[method](args || {});
      if(r && r.catch) r.catch(function(){});
    }catch(e){}
  }
  return {
    on: on,
    tap(kind){ if(!on) return; call("Haptics", "impact", { style: kind === "heavy" ? "HEAVY" : (kind === "light" ? "LIGHT" : "MEDIUM") }); },
    gcSubmit(score){ if(!on) return; call("GameCenter", "submitScore", { score: score | 0, leaderboardId: "bfmcat_catches" }); },
    gcShow(){ if(!on) return; call("GameCenter", "showLeaderboard", { leaderboardId: "bfmcat_catches" }); }
  };
})();

const SYS = (WX && WX.getSystemInfoSync) ? WX.getSystemInfoSync()  : (typeof window !== "undefined" && window.innerWidth)
    ? { windowWidth:window.innerWidth, windowHeight:window.innerHeight, pixelRatio:window.devicePixelRatio||1 }
    : { windowWidth:375, windowHeight:812, pixelRatio:2 };
const cv = (WX && WX.createCanvas) ? WX.createCanvas()
  : (typeof canvas !== "undefined" ? canvas : null);

/* 三端都有 requestAnimationFrame，缺少时用 setTimeout 兜住 */
const RAF = (typeof requestAnimationFrame === "function")
  ? function(cb){ requestAnimationFrame(cb); }
  : function(cb){ setTimeout(function(){ cb(Date.now()); }, 16); };
let ctx = cv ? cv.getContext("2d") : null;
/* 渲染分辨率上限：以前一律压到 2.5，dpr=3 的机器（iPhone 12 及以后）会略发虚。
   这里按设备性能分三档放开，只改画布物理像素，逻辑坐标 W/H 完全不变。 */
const DPR_CAP = (function(){
  var b = (typeof SYS.benchmarkLevel === "number") ? SYS.benchmarkLevel : -1;  /* -1 = 平台没给 */
  var mem = SYS.memorySize || 0;                                              /* 单位 MB */
  /* iOS 上 benchmarkLevel 固定 -1、memorySize 也常拿不到，但 iPhone 8 以后 dpr 都是 3 且跑得动，直接放开 */
  if (b >= 25 || mem >= 6144 || /iOS/i.test(SYS.system || "")) return 3;
  if (b >= 10 || mem >= 4096) return 2.75;
  return 2.5;
})();
let W = SYS.windowWidth, H = SYS.windowHeight, DPR = Math.min(SYS.pixelRatio || 1, DPR_CAP);
/* 逻辑坐标 → 物理像素的缩放：大窗口下会小于 DPR，用来放大 UI */
let UISCALE = DPR;

/* 真机安全区：小游戏没有导航栏，但右上角有微信胶囊按钮（挡住点击），
   iPhone 还有刘海和底部横条。开发者工具不模拟这些（safeArea.top=0），
   所以下面这组坐标只在通勤机（top>0）时启用，模拟器里的布局一个像素都不动。 */
const SAFE = (function(){
  var top = 0, bot = 0, menuB = 0;
  try {
    var sa = SYS && SYS.safeArea;
    if (sa){ top = sa.top || 0; if (typeof sa.bottom === "number") bot = Math.max(0, (SYS.windowHeight || H) - sa.bottom); }
  } catch(e){}
  try {
    var r = (WX && WX.getMenuButtonBoundingClientRect) ? WX.getMenuButtonBoundingClientRect() : null;
    if (r && r.bottom) menuB = r.bottom;
  } catch(e){}
  if (!bot && top > 0) bot = 20;                 /* 拿不到底部横条时保守留 20 */
  return { top:top, bottom:bot, menuB: menuB || (top > 0 ? top + 32 : 0) };
})();
const SAFE_ON  = SAFE.top > 0;
const HUD_Y    = SAFE_ON ? SAFE.top + 4 : 12;    /* 左上第一行 */
const HUD_Y2   = SAFE_ON ? HUD_Y + 38 : 50;      /* 左上第二行 */
const TY       = SAFE_ON ? HUD_Y2 + 38 : 88;     /* 倒计时进度条 */
const BONES_X  = SAFE_ON ? 116 : W - 92;         /* 鱼骨：真机挪到第二行右侧，避开胶囊 */
const BONES_Y  = SAFE_ON ? HUD_Y2 : 12;
const BONES_H  = SAFE_ON ? 30 : 32;
const BOT      = SAFE.bottom;                    /* 底部横条留白 */

const TAU = Math.PI * 2;
const FONT = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei",system-ui,sans-serif';
const P = {
  ink:"#241C18", cream:"#F7EBD6", paper:"#FBF3E3",
  gold:"#F2C14E", orange:"#E8763C", orangeL:"#F2A46A",
  red:"#E2543F", teal:"#2C5F63", tealL:"#4E8A86", tealD:"#22474B",
  orangeD:"#C05A28", sand:"#E8D3B4"
};

function clamp(v,a,b){ return v<a?a:(v>b?b:v); }
function rand(a,b){ return a+Math.random()*(b-a); }
function randi(a,b){ return Math.floor(rand(a,b+1)); }
function chance(p){ return Math.random()<p; }
function lerp(a,b,t){ return a+(b-a)*t; }
function easeIn(t){ return t*t; }
function easeOut(t){ return 1-(1-t)*(1-t); }
function $(id){ return null; }

/* ---------- 全局状态 ---------- */
const L = {};
const particles = [];
const floaters = [];
let beltPhase = 0;
let save = {};
const UI = {};

const Game = {
  mode:"home",
  level:1, tLeft:40, total:40, target:6, penalty:3,
  caught:0, catBones:0, combo:0, maxCombo:0, crit:0,
  fishN:8, itv:.9, airT:.8, lockP:.3, pawSp:.7, fakeP:0, doubleP:0, feintP:0,
  fish:[], deco:[], decoTimer:.2,
  jumpTimer:.9, overDelay:0, adUsed:false, mercy:false, heartT:1, timeFlash:0,
  tug:null,
  pounce:null,                               /* 扑鱼动作：跑过去 → 起跳 → 抓 → 落回 */
  catPatrol:{x:0,face:1,v:0,t:1,mode:"pause",stride:0,moving:false,alert:false},
  paw:{state:"rest",t:0,dur:0,item:null,hit:false,tip:{x:0,y:0},pos:null,from:null},
  comboPop:0, missPop:0, basketPop:0,
  timeScale:1, shake:0, mood:"cold", moodTimer:0,
  hintT:0, hintMsg:"", hintMsgT:0,
  perform:{t:0,cap:"",snap:null,shot:false,rage:false,bones:null,burst:false,landed:false},
  t:0, overReason:"", resStars:1, perk:null,
  introT:0, resGain:0, resFirst:false, resGift:false,
  paused:false,
  toastText:"", toastT:0,
  cat:{eye:"half",mouth:"flat",tailPhase:0,tailAmp:.45,earBack:0,headTilt:0,pupil:.8,
       brows:false,frontAngle:0,squash:1,tongue:0,airLegs:null},
  poseHold:null,
  catT:{tailAmp:.45,earBack:0,headTilt:0,pupil:.8,frontAngle:0}
};

/* ---------- 音效（WebAudio 实时合成，和 HTML 版同一套） ---------- */

const Sfx={
  ctx:null,master:null,muted:false,noise:null,
  init(){
    if(this.ctx) return true;
    if(!WX||!WX.createWebAudioContext) return false;
    try{ this.ctx=WX.createWebAudioContext(); }catch(e){ this.ctx=null; }
    if(!this.ctx){
      try{ this.ctx=new (WX.createWebAudioContext)(); }catch(e){ this.ctx=null; }
    }
    if(!this.ctx) return false;
    try{
      this.master=this.ctx.createGain();
      this.master.gain.value=0.42;
      this.master.connect(this.ctx.destination);
    }catch(e){ this.ctx=null; return false; }
    try{
      const sr=this.ctx.sampleRate||44100;
      const len=Math.floor(sr*0.6);
      const buf=this.ctx.createBuffer(1,len,sr);
      const d=buf.getChannelData(0);
      for(let i=0;i<len;i++) d[i]=(Math.random()*2-1)*(1-i/len);
      this.noise=buf;
    }catch(e){ this.noise=null; }
    return true;
  },
  resume(){
    if(!this.ctx) this.init();
    try{ if(this.ctx&&this.ctx.state==="suspended") this.ctx.resume(); }catch(e){}
    try{ CatVoice.warmup(); }catch(e){}   /* 顺手把猫叫预加载，第一次别卡 */
  },
  setMuted(m){ this.muted=m; if(this.master) this.master.gain.value=m?0:0.42;
    try{ CatVoice.setMuted(m); }catch(e){} },
  /* 切后台 / 来电时把整条音频总线挂起：不挂的话回到前台会有半截尾音卡在喇叭里，
     而且 iOS 上被系统中断后 WebAudio 会一直 suspended，必须显式 resume 才响 */
  duck(on){
    try{
      if(!this.ctx) return;
      if(on){ if(this.ctx.state==="running"&&this.ctx.suspend) this.ctx.suspend(); }
      else{ if(this.ctx.state==="suspended"&&this.ctx.resume) this.ctx.resume(); }
    }catch(e){}
  },
  t(){ return this.ctx?this.ctx.currentTime:0; },
  tone(o){
    if(!this.ctx||this.muted) return;
    const {f=440,f2=null,dur=.18,type="sine",vol=.3,delay=0,attack=.005,detune=0}=o;
    const t0=this.t()+delay;
    const osc=this.ctx.createOscillator();
    const g=this.ctx.createGain();
    osc.type=type; osc.detune.value=detune;
    osc.frequency.setValueAtTime(f,t0);
    if(f2) osc.frequency.exponentialRampToValueAtTime(Math.max(20,f2),t0+dur);
    g.gain.setValueAtTime(0.0001,t0);
    g.gain.exponentialRampToValueAtTime(vol,t0+attack);
    g.gain.exponentialRampToValueAtTime(0.0001,t0+dur);
    osc.connect(g); g.connect(this.master);
    osc.start(t0); osc.stop(t0+dur+.03);
  },
  noiseHit(o){
    if(!this.ctx||this.muted||!this.noise) return;
    const {dur=.12,vol=.3,freq=900,q=1,delay=0,type="lowpass"}=o;
    const t0=this.t()+delay;
    const src=this.ctx.createBufferSource(); src.buffer=this.noise;
    const f=this.ctx.createBiquadFilter(); f.type=type; f.frequency.value=freq; f.Q.value=q;
    const g=this.ctx.createGain();
    g.gain.setValueAtTime(vol,t0);
    g.gain.exponentialRampToValueAtTime(0.0001,t0+dur);
    src.connect(f); f.connect(g); g.connect(this.master);
    src.start(t0); src.stop(t0+dur+.02);
  },
  /* 弹飞：低频“啵”+ 高频上滑“嘤” */
  pop(){
    this.tone({f:260,f2:70,dur:.14,type:"sine",vol:.5});
    this.tone({f:820,f2:1500,dur:.13,type:"triangle",vol:.16,delay:.01});
    this.noiseHit({dur:.08,vol:.18,freq:2200,type:"highpass"});
  },
  /* 连击升调：玩具钢琴 */
  combo(step){
    const scale=[523.25,587.33,659.25,783.99,880.0,1046.5];
    const f=scale[clamp(step-1,0,scale.length-1)];
    this.tone({f,dur:.22,type:"triangle",vol:.22});
    this.tone({f:f*2,dur:.12,type:"sine",vol:.07,delay:.01});
  },
  /* 猫爪拍空 */
  slam(){
    this.noiseHit({dur:.16,vol:.4,freq:700,q:.7});
    this.tone({f:120,f2:52,dur:.14,type:"sine",vol:.3});
  },
  /* 被吃：猫打嗝 */
  burp(){
    this.tone({f:180,f2:120,dur:.1,type:"sawtooth",vol:.13});
    this.tone({f:140,f2:58,dur:.22,type:"square",vol:.11,delay:.08});
    this.noiseHit({dur:.1,vol:.12,freq:400,delay:.02});
  },
  /* 被骗：弹簧 */
  boing(){
    const t=this.t();
    if(!this.ctx||this.muted) return;
    const osc=this.ctx.createOscillator(), g=this.ctx.createGain();
    const lfo=this.ctx.createOscillator(), lg=this.ctx.createGain();
    osc.type="sine"; osc.frequency.setValueAtTime(520,t);
    osc.frequency.exponentialRampToValueAtTime(190,t+.34);
    lfo.frequency.value=22; lg.gain.value=60;
    lfo.connect(lg); lg.connect(osc.frequency);
    g.gain.setValueAtTime(.0001,t);
    g.gain.exponentialRampToValueAtTime(.26,t+.01);
    g.gain.exponentialRampToValueAtTime(.0001,t+.36);
    osc.connect(g); g.connect(this.master);
    osc.start(t); lfo.start(t); osc.stop(t+.4); lfo.stop(t+.4);
  },
  /* 误点罐头 / 大失败 */
  fail(){
    this.noiseHit({dur:.34,vol:.42,freq:520,q:.6});
    this.tone({f:220,f2:60,dur:.4,type:"sawtooth",vol:.16});
  },
  /* 手快了 */
  whiff(){
    this.noiseHit({dur:.1,vol:.14,freq:3200,type:"bandpass"});
  },
  /* 通关：走调八音盒圆舞曲 */
  musicBox(){
    if(!this.ctx||this.muted) return;
    const seq=[0,4,7,12,7,4, 2,5,9,14,9,5, 0,4,7,12,11,7, 2,7,11,14,12,7];
    const base=523.25;
    const steps=[0,2,4,5,7,9,11,12,14,16,17,19];
    const semis=i=>Math.pow(2,steps[i%steps.length]/12);
    seq.forEach((n,i)=>{
      const f=base*Math.pow(2,n/12)*rand(.985,1.02); // 走调
      const d=i*(0.145+ (i%3===0?0.02:0));
      this.tone({f,dur:.42,type:"sine",vol:.14,delay:d*1.0,detune:rand(-22,22)});
      this.tone({f:f*3.01,dur:.2,type:"sine",vol:.035,delay:d});
    });
    // 尾巴呼呼转
    for(let i=0;i<5;i++) this.noiseHit({dur:.22,vol:.05,freq:300+ i*80,delay:.4+i*.5,type:"bandpass"});
  },
  step(){ this.tone({f:660,dur:.09,type:"square",vol:.1}); },
  /* 灰区受惊：短促“吱！” */
  startle(){ this.tone({f:1180,f2:1560,dur:.08,type:"square",vol:.22,attack:.004});
             this.noiseHit({dur:.05,vol:.12,freq:2600}); },
  /* 拔河：吱嘎 */
  tugStart(){ for(let i=0;i<3;i++) this.tone({f:220+i*30,f2:170,dur:.05,type:"sawtooth",vol:.13,delay:i*.05}); },
  /* 挣脱：吱嘎→嘣 */
  tugWin(){ this.tone({f:300,f2:120,dur:.12,type:"sawtooth",vol:.18});
            this.tone({f:520,f2:900,dur:.14,type:"triangle",vol:.3,delay:.10});
            this.tone({f:1400,f2:1800,dur:.10,type:"sine",vol:.18,delay:.16}); },
  /* 爪子回弹打脸 */
  slap(){ this.noiseHit({dur:.09,vol:.42,freq:1500,q:.7});
          this.tone({f:180,f2:90,dur:.10,type:"square",vol:.16}); },
  /* 罐头开启 */
  canOpen(){ this.noiseHit({dur:.10,vol:.34,freq:3200,q:1.4});
             this.tone({f:900,f2:1500,dur:.07,type:"square",vol:.14,delay:.06}); },
  /* 鱼出水：水花 */
  splash(){ this.noiseHit({dur:.16,vol:.26,freq:2400,q:.8,type:"bandpass"});
            this.tone({f:520,f2:1180,dur:.10,type:"sine",vol:.12,delay:.01}); },
  /* 落水 / 假跳出 */
  plop(){ this.tone({f:420,f2:120,dur:.14,type:"sine",vol:.34});
          this.noiseHit({dur:.08,vol:.10,freq:900,type:"lowpass",delay:.02}); },
  /* 鱼咬钩：钩尖被吸住的那种"嗒+噗"，很短，不能盖过后面提竿 */
  bite(){ this.noiseHit({dur:.05,vol:.16,freq:1700,q:1.6,type:"bandpass"});
          this.tone({f:230,f2:110,dur:.08,type:"sine",vol:.18,delay:.005}); },
  /* 提竿收线：线绷起来"嗖"一声往上一挑 */
  reel(){ this.tone({f:620,f2:1320,dur:.16,type:"triangle",vol:.13});
          this.noiseHit({dur:.13,vol:.08,freq:3400,q:.9,type:"highpass",delay:.01}); },
  /* 最后 10 秒心跳 */
  heart(){ this.tone({f:70,f2:44,dur:.12,type:"sine",vol:.42});
           this.tone({f:58,f2:38,dur:.10,type:"sine",vol:.26,delay:.16}); },
  openPanel(){ this.tone({f:520,dur:.10,type:"triangle",vol:.16}); this.tone({f:784,dur:.16,type:"triangle",vol:.13,delay:.07}); },
  back(){ this.tone({f:620,f2:380,dur:.11,type:"triangle",vol:.15}); },
  coin(){ this.tone({f:1046,dur:.08,type:"triangle",vol:.16}); this.tone({f:1568,dur:.15,type:"sine",vol:.12,delay:.06}); },
  unlock(){ [523,659,784,1046].forEach((f,i)=>{ this.tone({f,dur:.16,type:"triangle",vol:.18,delay:i*.075}); }); },
  deny(){ this.tone({f:230,f2:150,dur:.14,type:"square",vol:.14}); },
  levelUp(){ [523,659,784].forEach((f,i)=>this.tone({f,dur:.15,type:"triangle",vol:.17,delay:i*.08})); },
  lick(){ this.noiseHit({dur:.09,vol:.13,freq:2500,type:"bandpass"}); },
  star(i){ const f=[659,784,988][clamp(i,0,2)]; this.tone({f,dur:.2,type:"triangle",vol:.2}); this.tone({f:f*1.5,dur:.14,type:"sine",vol:.1,delay:.05}); },
};
/* ---------- 猫叫（真实猫声，走 InnerAudioContext） ----------
   8 段全部是真实家猫的叫声与情绪：短喵、打招呼的 mrrp、得意的两声喵呜、
   不耐烦的低吟、炸毛哈气、认输的呼噜、拖长音的嗷呜、舔爪的啧。
   打哈欠不出声（原本那一段已按要求删除）。
   每段独立实例，play() 里带节流，多条鱼同时被抓也不会叠成噪音。
   玩家可以在「货架 → 猫音效」里逐段试听、逐段关掉（save.voiceOff）。 */
const CatVoice={
  pool:{},on:true,warm:false,lastAt:{},
  gap:{meow:850,ha:1100,huh:1500,lick:1400,mrrp:900,purr:2600,hiss:1800,yowl:2200},
  names:["meow","ha","huh","lick","mrrp","purr","hiss","yowl"],
  warmup(){
    if(this.warm||!WX||!WX.createInnerAudioContext) return;
    this.warm=true;
    for(const n of this.names){
      try{
        const a=WX.createInnerAudioContext();
        a.src=(IS_ALIPAY?"/":"")+"audio/cat_"+n+".mp3";
        a.volume=0.72;
        this.pool[n]=a;
      }catch(e){}
    }
  },
  setMuted(m){ this.on=!m; if(m) this.stopAll(); },
  stopAll(){ for(const k in this.pool){ try{ this.pool[k].stop(); }catch(e){} } },
  /* p：触发概率，避免每条鱼都叫；间隔不够直接丢弃。
     force=true 给"音效柜试听"用，绕过节流和单独开关 */
  play(name,p,force){
    if(!this.on&&!force) return;   /* 音效柜试听不受全局静音影响，否则点了没反应 */
    if(!force&&save&&save.voiceOff&&save.voiceOff[name]) return;
    if(!this.warm) this.warmup();
    const a=this.pool[name];
    if(!a) return;
    const now=Date.now();
    if(!force&&now-(this.lastAt[name]||0)<(this.gap[name]||1000)) return;
    if(p!=null&&p<1&&Math.random()>p) return;
    this.lastAt[name]=now;
    try{ a.stop(); }catch(e){}
    try{ a.seek(0); }catch(e){}
    try{ a.play(); }catch(e){}
  }
};

/* ---------- 语音（教学配音，走 InnerAudioContext） ---------- */
const Voice={
  pool:{},on:true,armed:false,
  play(name){
    if(!this.on||!WX.createInnerAudioContext) return;
    try{
      let a=this.pool[name];
      if(!a){
        a=WX.createInnerAudioContext();
        a.src=(IS_ALIPAY?"/":"")+"audio/"+name+".mp3";
        a.volume=0.95;
        this.pool[name]=a;
      }
      try{ a.stop(); }catch(e){}
      try{ a.seek(0); }catch(e){}
      a.play();
    }catch(e){}
  },
  stopAll(){ for(const k in this.pool){ try{ this.pool[k].stop(); }catch(e){} } }
};


/* ---------- 情绪表 ---------- */

const MOODS={
  cold:{eye:"half",mouth:"flat",tailAmp:.45,earBack:0,headTilt:0,pupil:.8,brows:false},
  alert:{eye:"wide",mouth:"open",tailAmp:1.3,earBack:.35,headTilt:-.05,pupil:1,brows:true},
  angry:{eye:"angry",mouth:"open",tailAmp:1.9,earBack:.55,headTilt:-.09,pupil:1.2,brows:true},
  smug:{eye:"happy",mouth:"grin",tailAmp:.9,earBack:0,headTilt:.07,pupil:.6,brows:false},
  shock:{eye:"shock",mouth:"open",tailAmp:1.5,earBack:.5,headTilt:0,pupil:.4,brows:false},
  disgust:{eye:"squint",mouth:"wavy",tailAmp:.3,earBack:-.15,headTilt:-.2,pupil:.5,brows:true}
};

function setMood(name,dur){
  Game.mood=name; Game.moodTimer=dur||0;
  const m=MOODS[name]||MOODS.cold;
  Game.cat.eye=m.eye; Game.cat.mouth=m.mouth; Game.cat.brows=m.brows;
  Game.catT.tailAmp=m.tailAmp; Game.catT.earBack=m.earBack;
  Game.catT.headTilt=m.headTilt; Game.catT.pupil=m.pupil;
}

/* ---------- 皮肤表 ---------- */

const CATS=[
  {id:"orange",name:"橘猫",price:0,desc:"唯一外观，胖橘一只"}
];

const FOODS=[
  {id:"fish",name:"银鳞鱼",price:0,desc:"唯一外观，水里的标配"}
];

const SKIN={
  orange:{fur:P.orange,shade:P.orangeD,light:P.orangeL,line:P.ink}
};

const CAPTIONS=["猫的耐心是有限的","再拦一下试试","它已经不认识自己了","这条鱼干我记住了","别拦了，我不吃了","猫生第一次被拒绝","还是我的尾巴好追","你赢了，但我不承认"];

const FISH_SKIN={
  fish:{back:"#3F7186",body:"#8FB9C6",belly:"#EDF6F6",fin:"#6FA3B4",accent:"#2E5A6B"}
};

/* ---------- 绘制层 ---------- */

function gnd(){ return L.groundY + (Game.mode==="home" ? H*0.10 : 0); }

/* 猫的整体显示比例：0.6 = 比原来小 40%（用户真机要求：猫太大，压住场景与鱼） */
const CAT_SIZE=0.6;
function catScale(){
  const base=L.cs*(Game.mode==="home"?1.02:1.14)*CAT_SIZE;
  if(isPlayMode()) return Math.min(base,(L.waterY-156)/214);
  return base;
}

function isPlayMode(){
  const m=Game.mode;
  return m==="play"||m==="perform"||m==="clear"||m==="over";
}

function machineTop(){ return isPlayMode()? L.waterY : gnd(); }

function catGround(){ return isPlayMode()? L.catFeetY : (L.groundY+(Game.mode==="home"?H*.045:0)); }

/* 扑鱼动作进行中时，猫的"落点"和"站位"由扑鱼状态接管 */
function pounceLive(){ const P=Game.pounce; return (P&&P.on)?P:null; }

/* 猫在岸边能走到的范围：按位图猫的真实显示宽度留边，别让半个身子跑出屏幕 */
function catBounds(){
  const cs=catScale();
  let unit=.6905, fw=293;
  if(typeof ART_DATA!=="undefined"&&ART_DATA){
    const m=ART_DATA.characters&&ART_DATA.characters.cat;
    const f=ART_DATA.frames&&ART_DATA.frames.cat&&ART_DATA.frames.cat.idle;
    if(m&&m.unit) unit=m.unit;
    if(f&&f.w) fw=f.w;
  }
  const hw=fw*unit*cs*0.5+14*cs;
  return {l:Math.max(W*.02,hw), r:Math.min(W*.98,W-hw)};
}

function catXNow(){
  const P=pounceLive(); if(P) return P.x;
  if(isPlayMode()&&Game.catPatrol&&Game.catPatrol.x>0) return Game.catPatrol.x;
  return isPlayMode()? L.playCatX : L.catX;
}

function catFeetNow(){ const P=pounceLive(); if(P) return {x:P.x,y:P.y}; return {x:catXNow(),y:catGround()}; }

function SH(){
  const cs=catScale(), p=catFeetNow();
  return isPlayMode()
    ? {x:p.x+46*cs, y:p.y-92*cs}
    : {x:L.catX+30*cs, y:L.groundY-94*cs};
}

function mouthPos(){
  const cs=catScale(), p=catFeetNow();
  /* 位图猫的嘴在离地约 104px 处；矢量猫（兜底）还按原来的 150px */
  const rig=(typeof RIG!=="undefined")&&RIG.catReady&&RIG.catReady();
  return rig ? {x:p.x+46*cs, y:p.y-104*cs} : {x:p.x+20*cs, y:p.y-150*cs};
}

function basketPos(){ return {x:L.basketX, y:L.basketY}; }

function pondBounds(){
  const cs=L.cs;
  return {l:W*.07+16*cs, r:W*.93-16*cs, t:L.waterY+52*cs, b:L.pondB-30*cs};
}

function spawnDust(x,y,n=10,col="#C9B79C"){
  for(let i=0;i<n;i++){
    const a=rand(-Math.PI,0), sp=rand(40,190)*L.cs;
    particles.push({x,y,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp*.7,r:rand(2,7)*L.cs,life:1,max:.55+rand(0,.3),col});
  }
}

function spawnSpark(x,y,n=8,col="#F2C14E"){
  for(let i=0;i<n;i++){
    const a=rand(0,TAU), sp=rand(60,260)*L.cs;
    particles.push({x,y,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp,r:rand(1.5,4)*L.cs,life:1,max:.5+rand(0,.4),col,star:true});
  }
}

function floatText(x,y,text,col="#241C18",size=20){
  floaters.push({x,y,text,col,size,life:1,max:1.0,vy:-46});
}

function updateParticles(dt){
  for(let i=particles.length-1;i>=0;i--){
    const p=particles[i];
    p.vy+=520*L.cs*dt; p.x+=p.vx*dt; p.y+=p.vy*dt; p.vx*=.985;
    p.life-=dt/p.max;
    if(p.life<=0) particles.splice(i,1);
  }
  for(let i=floaters.length-1;i>=0;i--){
    const f=floaters[i]; f.y+=f.vy*dt; f.vy*=.96; f.life-=dt/f.max;
    if(f.life<=0) floaters.splice(i,1);
  }
}

function ellipse(c,x,y,rx,ry,rot=0){ c.beginPath(); c.ellipse(x,y,rx,ry,rot,0,TAU); }

function rr(c,x,y,w,h,r){
  r=Math.min(r,Math.abs(w)/2,Math.abs(h)/2);
  c.beginPath();
  c.moveTo(x+r,y); c.arcTo(x+w,y,x+w,y+h,r); c.arcTo(x+w,y+h,x,y+h,r);
  c.arcTo(x,y+h,x,y,r); c.arcTo(x,y,x+w,y,r); c.closePath();
}

function drawBG(t){
  const GY=machineTop();
  /* 天空：上冷下暖，靠近地平线发黄，模拟傍晚逆光 */
  const g=ctx.createLinearGradient(0,0,0,GY);
  g.addColorStop(0,"#D9E9F0"); g.addColorStop(.42,"#EDEEE3");
  g.addColorStop(.78,"#F7E7C8"); g.addColorStop(1,"#F3DDB4");
  ctx.fillStyle=g; ctx.fillRect(0,0,W,GY+2);

  /* 云：三层软椭圆，越远越淡 */
  ctx.save();
  ctx.fillStyle="#FFFFFF";
  const cl=[[.16,.10,.115],[.52,.075,.085],[.86,.155,.10]];
  for(let i=0;i<cl.length;i++){
    const cx0=W*cl[i][0]+Math.sin(t*.06+i*2)*10, cy0=H*cl[i][1], rr0=W*cl[i][2];
    ctx.globalAlpha=.42-i*.07;
    ellipse(ctx,cx0,cy0,rr0,rr0*.30); ctx.fill();
    ellipse(ctx,cx0-rr0*.34,cy0+rr0*.10,rr0*.56,rr0*.24); ctx.fill();
    ellipse(ctx,cx0+rr0*.40,cy0+rr0*.08,rr0*.48,rr0*.22); ctx.fill();
  }
  ctx.restore();

  // 太阳：柔和径向光，不要硬边圆盘
  ctx.save();
  const sx=W*.80, sy=H*.13;
  const sg=ctx.createRadialGradient(sx,sy,0,sx,sy,H*.36);
  sg.addColorStop(0,"rgba(255,248,228,.92)");
  sg.addColorStop(.14,"rgba(254,236,199,.50)");
  sg.addColorStop(.42,"rgba(251,229,190,.16)");
  sg.addColorStop(1,"rgba(251,229,190,0)");
  ctx.fillStyle=sg;
  ctx.beginPath(); ctx.arc(sx,sy,H*.36,0,TAU); ctx.fill();
  ctx.restore();

  // 远岸：草坡剪影 + 芦苇，给画面一条真实的地平线
  ctx.save();
  const hillY=GY-H*.035;
  const hg=ctx.createLinearGradient(0,hillY-H*.02,0,GY);
  hg.addColorStop(0,"rgba(150,178,124,.55)"); hg.addColorStop(1,"rgba(108,140,96,.75)");
  ctx.fillStyle=hg;
  ctx.beginPath(); ctx.moveTo(0,GY+2);
  for(let x=0;x<=W;x+=14){
    ctx.lineTo(x,hillY+Math.sin(x*.010+1.1)*H*.012+Math.sin(x*.028)*H*.005);
  }
  ctx.lineTo(W,GY+2); ctx.closePath(); ctx.fill();
  /* 芦苇 */
  ctx.strokeStyle="rgba(96,124,84,.55)"; ctx.lineWidth=1.6; ctx.lineCap="round";
  for(let i=0;i<9;i++){
    const rx=W*(.04+i*.115)+Math.sin(t*.5+i)*2;
    const hgt=H*(.022+((i*29)%5)*.004);
    ctx.beginPath(); ctx.moveTo(rx,hillY+2);
    ctx.quadraticCurveTo(rx+4,hillY-hgt*.6,rx+2,hillY-hgt);
    ctx.stroke();
  }
  ctx.restore();

  // 地平线薄雾：远景压进空气里，天地才连得上
  ctx.save();
  const hz=ctx.createLinearGradient(0,GY-H*.075,0,GY);
  hz.addColorStop(0,"rgba(247,236,214,0)");
  hz.addColorStop(1,"rgba(247,236,214,.62)");
  ctx.fillStyle=hz; ctx.fillRect(0,GY-H*.075,W,H*.075);
  ctx.restore();

  // 机器主体（深青底）
  const gg=ctx.createLinearGradient(0,GY,0,H);
  gg.addColorStop(0,P.teal); gg.addColorStop(1,"#263F43");
  ctx.fillStyle=gg;
  ctx.fillRect(0,GY,W,H-GY);
  // 顶沿高光
  ctx.fillStyle=P.tealL;
  ctx.fillRect(0,GY,W,4);
  // 水印
  ctx.save();
  ctx.globalAlpha=.05; ctx.fillStyle="#F7EBD6"; ctx.textAlign="center";
  ctx.font="900 "+Math.round(H*.045)+"px "+FONT;
  if(Game.mode!=="home") ctx.fillText("DON'T STEAL MY FISH",W/2,H*.945);
  ctx.restore();
  // 顶沿铆钉
  ctx.save(); ctx.fillStyle="rgba(247,235,214,.18)";
  for(let x=14;x<W;x+=34){ ctx.beginPath(); ctx.arc(x,GY+13,2.2,0,TAU); ctx.fill(); }
  ctx.restore();
  // 底纹点阵
  ctx.save(); ctx.globalAlpha=.07; ctx.fillStyle="#FFFFFF";
  const step=26;
  for(let y=GY+28;y<H;y+=step){
    for(let x=(Math.round(y/step)%2)*step/2;x<W;x+=step){
      ctx.beginPath(); ctx.arc(x,y,1.6,0,TAU); ctx.fill();
    }
  }
  ctx.restore();
}

function drawPond(dt){
  const wy=L.waterY, pb=L.pondB, cs=L.cs;

  /* 水体：上清下深 */
  const g=ctx.createLinearGradient(0,wy,0,pb);
  g.addColorStop(0,"#3FA096"); g.addColorStop(.20,"#2A7E77");
  g.addColorStop(.60,"#155551"); g.addColorStop(1,"#0B3236");
  ctx.fillStyle=g; ctx.fillRect(0,wy,W,pb-wy);

  /* 焦散光带 */
  ctx.save();
  ctx.globalCompositeOperation="lighter";
  for(let i=0;i<4;i++){
    const ph=Game.t*.32+i*1.9;
    const x0=W*(.08+i*.25)+Math.sin(ph)*24*cs;
    const bw=(13+i*6)*cs;
    const grd=ctx.createLinearGradient(x0,wy,x0+bw*.8,pb);
    grd.addColorStop(0,"rgba(206,246,238,.10)");
    grd.addColorStop(.45,"rgba(206,246,238,.035)");
    grd.addColorStop(1,"rgba(196,242,233,0)");
    ctx.fillStyle=grd;
    ctx.beginPath();
    ctx.moveTo(x0,wy);
    ctx.lineTo(x0+bw,wy);
    ctx.quadraticCurveTo(x0+bw*1.5+Math.sin(ph*1.3)*16*cs,(wy+pb)*.55,x0+bw*1.1,pb);
    ctx.lineTo(x0-bw*.15,pb);
    ctx.quadraticCurveTo(x0+bw*.15,(wy+pb)*.55,x0,wy);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();

  /* 对岸倒影：水线下方一层压暗的绿，水体才像"接住"了岸 */
  ctx.save();
  const bgr=ctx.createLinearGradient(0,wy,0,wy+30*cs);
  bgr.addColorStop(0,"rgba(112,142,98,.34)");
  bgr.addColorStop(.45,"rgba(96,132,96,.15)");
  bgr.addColorStop(1,"rgba(96,132,96,0)");
  ctx.fillStyle=bgr; ctx.fillRect(0,wy,W,30*cs);
  ctx.restore();

  /* 水面碎光：贴着水线的一串高光颗粒 */
  ctx.save();
  ctx.globalCompositeOperation="lighter";
  for(let i=0;i<16;i++){
    const sxp=W*((i*.173+.05)%1)+Math.sin(Game.t*(1.3+i*.07)+i)*6*cs;
    const syp=wy+(2+((i*13)%9))*cs;
    const swl=(5+((i*11)%9))*cs;
    ctx.globalAlpha=.10+.16*Math.abs(Math.sin(Game.t*1.7+i*2.1));
    ctx.fillStyle="#F2FFFB";
    ellipse(ctx,sxp,syp,swl*.5,1.1*cs); ctx.fill();
  }
  ctx.restore();

  /* 水面反射：天空的冷光打在近水层，再叠几道横向反光条 */
  ctx.save();
  const rg=ctx.createLinearGradient(0,wy,0,wy+70*cs);
  rg.addColorStop(0,"rgba(214,238,242,.30)");
  rg.addColorStop(.55,"rgba(150,206,204,.12)");
  rg.addColorStop(1,"rgba(150,206,204,0)");
  ctx.fillStyle=rg; ctx.fillRect(0,wy,W,70*cs);
  ctx.globalCompositeOperation="lighter"; ctx.lineCap="round";
  for(let i=0;i<9;i++){
    const y=wy+(6+((i*31)%46))*cs;
    const x=W*((i*.19+.07)%1)+Math.sin(Game.t*(.7+i*.05)+i)*14*cs;
    const len=(22+((i*17)%40))*cs;
    ctx.globalAlpha=.10+.10*Math.abs(Math.sin(Game.t*1.1+i*1.7));
    ctx.strokeStyle="#EAFBF6"; ctx.lineWidth=(1.4+(i%3)*.7)*cs;
    ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(x+len,y+((i%2)?1:-1)*1.5*cs); ctx.stroke();
  }
  ctx.restore();

  /* 悬浮微气泡：一串慢慢上浮的小颗粒，水才有"活"的感觉 */
  if(!Game.bubbles){
    Game.bubbles=[];
    for(let i=0;i<12;i++){
      Game.bubbles.push({x:rand(0,W),y:rand(wy+20*cs,pb),r:rand(1.2,3.0)*cs,sp:rand(6,20)*cs,ph:rand(0,TAU)});
    }
  }
  ctx.save();
  ctx.fillStyle="#DFF6F0";
  for(const b of Game.bubbles){
    b.y-=b.sp*dt;
    if(b.y<wy+10*cs){ b.y=pb-rand(0,20*cs); b.x=rand(0,W); }
    const bx=b.x+Math.sin(Game.t*1.2+b.ph)*3*cs;
    ctx.globalAlpha=.16+.14*Math.abs(Math.sin(Game.t*.9+b.ph));
    ellipse(ctx,bx,b.y,b.r,b.r); ctx.fill();
  }
  ctx.restore();

  /* 侧向暗角：中间亮、两边沉，水体的纵深感 */
  ctx.save();
  const vg=ctx.createLinearGradient(0,0,W*0.16,0);
  vg.addColorStop(0,"rgba(4,26,30,.34)"); vg.addColorStop(1,"rgba(4,26,30,0)");
  ctx.fillStyle=vg; ctx.fillRect(0,wy,W*0.16,pb-wy);
  const vg2=ctx.createLinearGradient(W,0,W*0.84,0);
  vg2.addColorStop(0,"rgba(4,26,30,.34)"); vg2.addColorStop(1,"rgba(4,26,30,0)");
  ctx.fillStyle=vg2; ctx.fillRect(W*0.84,wy,W*0.16,pb-wy);
  ctx.restore();

  /* 水底暗部 */
  ctx.save();
  const gd=ctx.createLinearGradient(0,pb-40*cs,0,pb);
  gd.addColorStop(0,"rgba(6,30,34,0)"); gd.addColorStop(1,"rgba(6,30,34,.55)");
  ctx.fillStyle=gd; ctx.fillRect(0,pb-40*cs,W,40*cs);
  ctx.restore();

  /* 河底礁石：几块沉在水里的石头，底边压在沙上，顶面受光 */
  ctx.save();
  const rockList=[[.10,.86,46,1.00],[.74,.90,58,1.08],[.36,.70,30,.72],[.90,.58,26,.62],[.19,.52,22,.55]];
  for(let i=0;i<rockList.length;i++){
    const rk=rockList[i];
    const RX=W*rk[0], RY=lerp(wy+52*cs,pb-2*cs,rk[1]), RR=rk[2]*cs*rk[3];
    ctx.save(); ctx.globalAlpha=.26; ctx.fillStyle="#06282C";
    ellipse(ctx,RX+2*cs,RY+RR*.40,RR*1.04,RR*.32); ctx.fill(); ctx.restore();
    const g1=ctx.createLinearGradient(0,RY-RR*.9,0,RY+RR*.5);
    g1.addColorStop(0,"#82907F"); g1.addColorStop(.45,"#65756B"); g1.addColorStop(1,"#3E4E4B");
    ctx.fillStyle=g1;
    ctx.beginPath();
    ctx.moveTo(RX-RR,RY+RR*.32);
    ctx.quadraticCurveTo(RX-RR*1.04,RY-RR*.56,RX-RR*.40,RY-RR*.86);
    ctx.quadraticCurveTo(RX+RR*.10,RY-RR*1.02,RX+RR*.56,RY-RR*.72);
    ctx.quadraticCurveTo(RX+RR*1.04,RY-RR*.34,RX+RR,RY+RR*.32);
    ctx.closePath(); ctx.fill();
    ctx.save(); ctx.globalAlpha=.26; ctx.fillStyle="#CFD9C8";
    ellipse(ctx,RX-RR*.18,RY-RR*.62,RR*.60,RR*.20); ctx.fill(); ctx.restore();
    ctx.save(); ctx.globalAlpha=.30; ctx.fillStyle="#4C7A48";
    ellipse(ctx,RX+RR*.28,RY-RR*.16,RR*.40,RR*.15); ctx.fill(); ctx.restore();
  }
  ctx.restore();

  /* 水草：成丛的叶状草，根部深、梢头浅，随水缓慢摆 */
  ctx.save();
  const weed=[[.05,1.0],[.18,.72],[.32,1.0],[.45,.60],[.58,.90],[.70,.68],[.85,1.0],[.95,.76]];
  for(let i=0;i<weed.length;i++){
    const bx=W*weed[i][0], hh=104*cs*weed[i][1], ph=Game.t*.85+i*1.7;
    /* 根部一团暗影，草才像"长"在沙里 */
    ctx.globalAlpha=.20; ctx.fillStyle="#0E3833";
    ellipse(ctx,bx,pb-1*cs,18*cs*weed[i][1],4.6*cs); ctx.fill();
    for(let b=0;b<5;b++){
      const q=b/4, ox=(q-.5)*26*cs;
      const bh=hh*(.46+.54*Math.abs(Math.sin(b*1.7+i*1.1)));
      const sway=Math.sin(ph+b*.55)*10*cs;
      const w0=(3.6-1.8*q)*cs;                 /* 根粗梢细 */
      const cx=bx+ox+sway*.55, ty=pb-bh;
      ctx.globalAlpha=.62-.30*q;
      ctx.fillStyle=(b%2)?"#3E8156":"#2A6A47";
      ctx.beginPath();
      ctx.moveTo(bx+ox-w0,pb+2*cs);
      ctx.quadraticCurveTo(cx-w0*.45,pb-bh*.55,bx+ox+sway,ty);
      ctx.quadraticCurveTo(cx+w0*.45,pb-bh*.55,bx+ox+w0,pb+2*cs);
      ctx.closePath(); ctx.fill();
      /* 受光的一条细边 */
      ctx.globalAlpha=.20;
      ctx.strokeStyle="#86C793"; ctx.lineWidth=1.1*cs;
      ctx.beginPath();
      ctx.moveTo(bx+ox-w0*.35,pb-bh*.10);
      ctx.quadraticCurveTo(cx-w0*.30,pb-bh*.60,bx+ox+sway*.98,ty+2*cs);
      ctx.stroke();
    }
  }
  ctx.restore();

  /* 水面亮带 */
  const sg=ctx.createLinearGradient(0,wy-5*cs,0,wy+22*cs);
  sg.addColorStop(0,"rgba(222,248,241,.60)");
  sg.addColorStop(.4,"rgba(126,206,196,.32)");
  sg.addColorStop(1,"rgba(18,74,72,0)");
  ctx.fillStyle=sg; ctx.fillRect(0,wy-5*cs,W,27*cs);

  /* 波光点 */
  ctx.save();
  ctx.fillStyle="#EAFBF6";
  for(let i=0;i<16;i++){
    const bx=((i*173)%W)+Math.sin(Game.t*.85+i)*9;
    const by=wy+2*cs+((i*57)%12)*cs;
    const k=.35+.65*Math.abs(Math.sin(Game.t*1.5+i*.8));
    ctx.globalAlpha=.18+.35*k;
    ellipse(ctx,bx,by,(4+7*k)*cs*.5,1.3*cs);
    ctx.fill();
  }
  ctx.restore();

  /* 水面线 */
  ctx.save();
  ctx.strokeStyle=P.cream; ctx.lineWidth=3.2; ctx.lineCap="round";
  ctx.beginPath();
  for(let x=0;x<=W;x+=8){
    const y=wy+Math.sin(x*.043+Game.t*1.7)*2.4+Math.sin(x*.115-Game.t*1.1)*1.3;
    if(x===0) ctx.moveTo(x,y); else ctx.lineTo(x,y);
  }
  ctx.stroke();
  ctx.restore();

  /* 涟漪 */
  if(Game.ripples){
    for(let i=Game.ripples.length-1;i>=0;i--){
      const r=Game.ripples[i]; r.t+=dt;
      if(r.t>1.1){ Game.ripples.splice(i,1); continue; }
      const k=r.t/1.1;
      ctx.save(); ctx.globalAlpha=(1-k)*.55;
      ctx.strokeStyle="#E4F7F1"; ctx.lineWidth=2.2*(1-k)+.6;
      ctx.beginPath(); ctx.ellipse(r.x,r.y,r.r*(1+k*2.6),r.r*.34*(1+k*2.6),0,0,TAU); ctx.stroke();
      ctx.restore();
    }
  }

  /* 前岸沙地 */
  const g2=ctx.createLinearGradient(0,pb,0,H);
  g2.addColorStop(0,"#EBD7B0"); g2.addColorStop(.35,"#E3CDA4"); g2.addColorStop(1,"#D3B98B");
  ctx.fillStyle=g2; ctx.fillRect(0,pb,W,H-pb);
  /* 湿沙带 */
  ctx.save();
  const gw=ctx.createLinearGradient(0,pb,0,pb+18*cs);
  gw.addColorStop(0,"rgba(120,170,160,.34)"); gw.addColorStop(1,"rgba(120,170,160,0)");
  ctx.fillStyle=gw; ctx.fillRect(0,pb,W,18*cs);
  ctx.restore();
  /* 岸线 */
  ctx.save();
  ctx.strokeStyle=P.ink; ctx.lineWidth=3; ctx.lineCap="round";
  ctx.beginPath(); ctx.moveTo(0,pb);
  for(let x=0;x<=W;x+=10){ ctx.lineTo(x,pb+Math.sin(x*.06+1.4)*1.8+Math.sin(x*.13)*1.1); }
  ctx.stroke();
  ctx.restore();
  /* 石子 */
  ctx.save(); ctx.fillStyle="#BCA079";
  for(let i=0;i<8;i++){
    const x=W*(.05+i*.125), y=pb+16*cs+((i*37)%20)*cs;
    ctx.globalAlpha=.55;
    ellipse(ctx,x,y,5.2*cs,2.7*cs); ctx.fill();
  }
  ctx.restore();

  /* 猫脚下投影：跟着猫走，腾空时变小变淡（真实光照的方向感） */
  ctx.save();
  const cxs=catXNow(), cyp=(pounceLive()?pounceLive().y:catGround());
  const lift=Math.max(0,L.catFeetY-cyp);
  const sk=clamp(1-lift/(210*cs),0.45,1);
  ctx.globalAlpha=.13*sk; ctx.fillStyle="#0C2E33";
  ellipse(ctx,cxs+6*cs,L.waterY+7*cs,52*cs*sk,9*cs*sk); ctx.fill();
  ctx.restore();

  /* 水印 */
  ctx.save();
  ctx.globalAlpha=.17; ctx.fillStyle=P.ink;
  ctx.font="900 "+clamp(W*.026,10,15)+"px "+FONT;
  ctx.textAlign="right"; ctx.textBaseline="middle";
  ctx.fillText("不许抢我的鱼 · 水面抢鱼",W-12,H-12-BOT);
  ctx.restore();
}

function drawHomeWater(dt){
  const wy=gnd(), cs=L.cs;
  /* 水体：换成和闯关同一套的池塘（礁石、水草、气泡、波光） */
  drawHomePond(wy,dt);
  drawHomeFish();
  /* 涟漪 */
  if(Game.ripples){
    for(let i=Game.ripples.length-1;i>=0;i--){
      const r=Game.ripples[i]; r.t+=dt;
      if(r.t>1.1){ Game.ripples.splice(i,1); continue; }
      const k=r.t/1.1;
      ctx.save(); ctx.globalAlpha=(1-k)*.45;
      ctx.strokeStyle="#D8F1EA"; ctx.lineWidth=2*(1-k)+.6;
      ctx.beginPath(); ctx.ellipse(r.x,r.y,r.r*(1+k*2.4),r.r*.34*(1+k*2.4),0,0,TAU); ctx.stroke();
      ctx.restore();
    }
  }
}

/* 首页这一侧的岸：猫脚下得有地。以前它悬在水面上方四十来像素，看着像踩着水走 */
function drawHomeBank(){
  const cs=L.cs, fy=catGround(), wy=gnd();
  const top=fy+3*cs, bot=wy+9*cs;
  if(bot<top+6*cs) return;
  ctx.save();
  ctx.lineJoin="round";
  ctx.beginPath();
  ctx.moveTo(-4,bot-2*cs);
  ctx.lineTo(-4,top+1.5*cs);
  ctx.quadraticCurveTo(W*.26,top+2.6*cs,W*.52,top+1.6*cs);
  ctx.quadraticCurveTo(W*.78,top+2.4*cs,W+4,top+3.4*cs);
  ctx.lineTo(W+4,bot+1*cs);
  ctx.quadraticCurveTo(W*.62,bot-1.8*cs,-4,bot-2*cs);
  ctx.closePath();
  const g=ctx.createLinearGradient(0,top,0,bot);
  g.addColorStop(0,"#EBD3A4"); g.addColorStop(.45,"#DBBD8B"); g.addColorStop(1,"#A78759");
  ctx.fillStyle=g; ctx.fill();

  /* 草皮只在猫脚下铺一段。右端收成尖，直接切一刀会像拿剪刀裁过 */
  ctx.beginPath();
  ctx.moveTo(-4,top+3.2*cs);
  ctx.bezierCurveTo(W*.12,top+4.8*cs,W*.30,top+4.4*cs,W*.452,top+7.4*cs);
  ctx.bezierCurveTo(W*.30,top+9.8*cs,W*.10,top+9.2*cs,-4,top+7.8*cs);
  ctx.closePath();
  ctx.fillStyle="rgba(147,174,108,.94)"; ctx.fill();
  ctx.beginPath();
  ctx.moveTo(W*.858,top+4.6*cs);
  ctx.bezierCurveTo(W*.91,top+6*cs,W*.96,top+5.6*cs,W+4,top+5.2*cs);
  ctx.lineTo(W+4,top+9.4*cs);
  ctx.bezierCurveTo(W*.95,top+9.8*cs,W*.90,top+9.4*cs,W*.862,top+8.2*cs);
  ctx.closePath();
  ctx.fillStyle="rgba(130,162,92,.92)"; ctx.fill();

  /* 沙纹，破掉平涂 */
  ctx.strokeStyle="rgba(255,248,226,.32)"; ctx.lineWidth=1.6*cs; ctx.lineCap="round";
  for(const q of [[.50,.16,.20],[.58,.26,.16],[.70,.15,.18]]){
    const x0=W*q[0], y0=top+q[1]*26*cs, ww=W*q[2];
    ctx.beginPath();
    ctx.moveTo(x0,y0);
    ctx.quadraticCurveTo(x0+ww*.5,y0+2.2*cs,x0+ww,y0-.5*cs);
    ctx.stroke();
  }

  /* 湿沙 + 水线那道亮边 */
  ctx.beginPath();
  ctx.moveTo(-4,bot-2*cs);
  ctx.quadraticCurveTo(W*.62,bot-1.8*cs,W+4,bot+1*cs);
  ctx.lineTo(W+4,bot-6*cs);
  ctx.quadraticCurveTo(W*.62,bot-8*cs,-4,bot-8*cs);
  ctx.closePath();
  ctx.fillStyle="rgba(98,122,106,.22)"; ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-4,bot-2.2*cs);
  ctx.quadraticCurveTo(W*.62,bot-2*cs,W+4,bot+.8*cs);
  ctx.lineWidth=2.4*cs; ctx.strokeStyle="rgba(244,254,249,.56)"; ctx.stroke();

  /* 草丛与石头：只放在猫让出来的右半边 */
  const tuft=(bx,by,h,lean,wd)=>{
    ctx.strokeStyle=wd?"rgba(74,102,50,.94)":"rgba(96,126,62,.88)";
    ctx.lineWidth=2.3*cs; ctx.lineCap="round";
    ctx.beginPath();
    for(let i=-2;i<=2;i++){
      const ox=i*2.1*cs, hh=h*(1-Math.abs(i)*.13);
      ctx.moveTo(bx+ox,by);
      ctx.quadraticCurveTo(bx+ox+lean*2.6*cs,by-hh*.66,bx+ox+lean*hh*.44,by-hh);
    }
    ctx.stroke();
  };
  tuft(W*.700,top+8.4*cs,12*cs,-1,0);
  tuft(W*.905,top+9.4*cs,15*cs,1,1);
  tuft(W*.960,top+9*cs,9*cs,-1,0);
  ctx.beginPath();
  ellipse(ctx,W*.822,bot-6*cs,8.6*cs,5.2*cs,-.16);
  ctx.fillStyle="#A2927C"; ctx.fill();
  ctx.beginPath();
  ellipse(ctx,W*.818,bot-8.2*cs,6*cs,3*cs,-.2);
  ctx.fillStyle="rgba(206,196,180,.78)"; ctx.fill();
  ctx.restore();
}

function drawDeco(){
  const cs=L.cs;
  for(const it of Game.deco){
    ctx.save();
    ctx.globalAlpha=.58;
    ctx.translate(it.x, it.y+Math.sin(Game.t*1.7+it.ph)*3*cs);
    ctx.rotate(Math.sin(Game.t*1.4+it.ph)*.07);
    ctx.scale(-1,1);
    drawFood(0,0,it.food,it.r*.92,0,{});
    ctx.restore();
  }
}

function drawBoneIcon(x,y,s,rot,col){
  ctx.save(); ctx.translate(x,y); ctx.rotate(rot||0); ctx.scale(s/10,s/10);
  ctx.strokeStyle=col||"rgba(252,244,228,.92)"; ctx.lineWidth=2.4; ctx.lineCap="round";
  ctx.beginPath(); ctx.moveTo(-8,0); ctx.lineTo(8,0); ctx.stroke();
  for(let i=-1;i<=1;i++){
    ctx.beginPath(); ctx.moveTo(i*4.6,-4.5); ctx.lineTo(i*4.6,4.5); ctx.stroke();
  }
  ctx.beginPath(); ctx.moveTo(8,0); ctx.lineTo(11.5,-4.5); ctx.moveTo(8,0); ctx.lineTo(11.5,4.5); ctx.stroke();
  ctx.beginPath(); ctx.arc(-10,0,2.9,0,TAU); ctx.stroke();
  ctx.restore();
}

function drawBonePile(){
  if(Game.mode==="perform"&&Game.perform.burst) return;
  const n=Game.catBones||0;
  const m=mouthPos(), cs=L.cs;
  const bx=W*.145, by=L.pondB+44*cs;
  ctx.save();
  ctx.globalAlpha=.13; ctx.fillStyle="#000";
  ellipse(ctx,bx+6*cs,by+8*cs,30*cs,7*cs); ctx.fill();
  ctx.globalAlpha=1;
  ctx.font="900 "+clamp(11*cs,9,14)+"px "+FONT;
  ctx.textAlign="center"; ctx.textBaseline="middle";
  ctx.lineWidth=4; ctx.strokeStyle="rgba(255,251,242,.55)"; ctx.lineJoin="round";
  ctx.strokeText("被猫抢走 "+n+" 条",bx,by-26*cs);
  ctx.fillStyle=n>=4?P.red:"rgba(36,28,24,.62)";
  ctx.fillText("被猫抢走 "+n+" 条",bx,by-26*cs);
  /* 鱼骨图标在低分辨率下叠在一起像乱码，换成清清楚楚的红点计数 */
  const show=Math.min(n,6);
  if(show>0){
    const gap=11*cs, startX=bx-(show-1)*gap/2;
    for(let i=0;i<show;i++){
      ctx.beginPath(); ctx.arc(startX+i*gap, by+9*cs, 3.4*cs, 0, TAU);
      ctx.fillStyle="rgba(192,80,60,.55)"; ctx.fill();
    }
  }
  ctx.restore();
}

function drawBasket(){
  const bp=basketPos(), w=L.basketW, h=w*.40, cs=L.cs;
  const x=bp.x, y=bp.y;
  ctx.save();
  ctx.globalAlpha=.16; ctx.fillStyle="#000";
  ellipse(ctx,x,y+h*.52,w*.46,h*.12); ctx.fill();
  ctx.globalAlpha=1;
  ctx.beginPath();
  ctx.moveTo(x-w/2,y-h*.28); ctx.lineTo(x+w/2,y-h*.28);
  ctx.lineTo(x+w*.40,y+h*.46);
  ctx.quadraticCurveTo(x,y+h*.60,x-w*.40,y+h*.46);
  ctx.closePath();
  ctx.fillStyle="#D9B87E"; ctx.fill();
  ctx.lineWidth=3; ctx.strokeStyle=P.ink; ctx.lineJoin="round"; ctx.stroke();
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x-w/2,y-h*.28); ctx.lineTo(x+w/2,y-h*.28);
  ctx.lineTo(x+w*.40,y+h*.46);
  ctx.quadraticCurveTo(x,y+h*.60,x-w*.40,y+h*.46);
  ctx.closePath(); ctx.clip();
  ctx.strokeStyle="rgba(120,84,44,.35)"; ctx.lineWidth=2;
  for(let i=-3;i<=3;i++){
    ctx.beginPath();
    ctx.moveTo(x+i*w*.14,y-h*.3); ctx.lineTo(x+i*w*.20,y+h*.6); ctx.stroke();
  }
  for(let i=0;i<3;i++){
    ctx.beginPath();
    ctx.moveTo(x-w*.5,y-h*.0+i*h*.22); ctx.lineTo(x+w*.5,y-h*.0+i*h*.22); ctx.stroke();
  }
  ctx.restore();
  /* 篮口 */
  ctx.beginPath(); ctx.moveTo(x-w/2,y-h*.28); ctx.lineTo(x+w/2,y-h*.28);
  ctx.lineWidth=3.4; ctx.strokeStyle=P.ink; ctx.stroke();
  /* 抢到的鱼 */
  const n=Math.min(Game.caught,8);
  for(let i=0;i<n;i++){
    const col=(i%4)-1.5, row=Math.floor(i/4);
    const bx=x+col*w*.20, by=y-h*.30-row*h*.14;
    drawFood(bx,by,save.foodSkin,w*.085,-.35+col*.1,{sp:(Game.caughtSp&&Game.caughtSp[i])||0});
  }
  /* 计数 */
  ctx.textAlign="center"; ctx.textBaseline="middle";
  ctx.font="900 "+clamp(15*cs,12,20)+"px "+FONT;
  ctx.lineWidth=5; ctx.strokeStyle=P.ink; ctx.lineJoin="round";
  const label="抢到 "+Game.caught+" / "+(Game.target||6);
  ctx.strokeText(label,x,y+h*.74);
  ctx.fillStyle=Game.caught>=(Game.target||6)?P.gold:P.cream;
  ctx.fillText(label,x,y+h*.74);
  ctx.restore();
}

function drawRingIcon(x,y,r,p,col){
  ctx.save();
  ctx.lineCap="round";
  ctx.strokeStyle="rgba(255,251,242,.65)"; ctx.lineWidth=r*.34;
  ctx.beginPath(); ctx.arc(x,y,r,0,TAU); ctx.stroke();
  if(p>0.001){
    ctx.strokeStyle=col; ctx.lineWidth=r*.34;
    ctx.beginPath(); ctx.arc(x,y,r,-Math.PI/2,-Math.PI/2+TAU*p); ctx.stroke();
  }
  ctx.restore();
}

function drawLockIcon(x,y,s,col){
  ctx.save();
  ctx.strokeStyle=col; ctx.lineWidth=2.2; ctx.lineCap="round";
  ctx.beginPath(); ctx.arc(x,y-s*.18,s*.30,Math.PI,0); ctx.stroke();
  rr(ctx,x-s*.46,y-s*.12,s*.92,s*.74,s*.16);
  ctx.fillStyle=col; ctx.fill();
  ctx.restore();
}

function drawFishRing(f,rem,col){
  const rx=f.r*1.56, ry=f.r*1.22;
  ctx.save();
  ctx.lineCap="round";
  ctx.strokeStyle="rgba(255,251,242,.34)"; ctx.lineWidth=Math.max(2.4,f.r*.17);
  ctx.beginPath(); ctx.ellipse(f.x,f.y,rx,ry,0,0,TAU); ctx.stroke();
  if(rem>.004){
    ctx.strokeStyle=col;
    ctx.beginPath(); ctx.ellipse(f.x,f.y,rx,ry,0,-Math.PI/2,-Math.PI/2+TAU*rem); ctx.stroke();
  }
  ctx.restore();
}

function drawFood(x,y,type,r,rot,opt={}){
  if(RIG.food(x,y,type,r,rot,opt)) return;   /* 位图鱼优先，未就绪回落矢量 */
  const c=ctx;
  c.save();
  c.translate(x,y); c.rotate(rot||0);
  const sy=opt.sy||1, sx=opt.sx||1;
  c.scale(sx,sy);
  const lw=Math.max(2,2.4*Math.min(1.3,r/26));
  c.lineWidth=lw; c.strokeStyle=P.ink; c.lineJoin="round";

  if(type==="can"){
    const w=r*1.16,h=r*1.42;
    // 罐体
    rr(c,-w,-h*.62,w*2,h*1.24,4);
    c.fillStyle="#C9403A"; c.fill(); c.stroke();
    // 标签
    c.fillStyle="#FBEBD2"; c.fillRect(-w+1,-h*.22,w*2-2,h*.46);
    c.strokeRect(-w+1,-h*.22,w*2-2,h*.46);
    // 顶盖
    c.beginPath(); c.ellipse(0,-h*.62,w,h*.2,0,0,TAU);
    c.fillStyle="#B9B2A6"; c.fill(); c.stroke();
    // 鱼图标
    c.save(); c.scale(.62,.62); c.fillStyle=P.ink;
    c.beginPath(); c.ellipse(0,0,10,6,0,0,TAU); c.fill();
    c.beginPath(); c.moveTo(9,0); c.lineTo(16,-6); c.lineTo(16,6); c.closePath(); c.fill();
    c.restore();
  }else{
    drawFishArt(r,FISH_SKIN[type]||FISH_SKIN.fish,lw);
  }
  c.restore();
}

function fishBodyPath(c,r){
  c.beginPath();
  c.moveTo(-r*1.34,-r*.02);
  c.bezierCurveTo(-r*1.12,-r*.56,-r*.62,-r*.84,r*.02,-r*.80);
  c.bezierCurveTo(r*.52,-r*.77,r*.84,-r*.52,r*.96,-r*.20);
  c.lineTo(r*1.00,r*.06);
  c.bezierCurveTo(r*.88,r*.44,r*.56,r*.72,r*.02,r*.76);
  c.bezierCurveTo(-r*.62,r*.80,-r*1.12,r*.52,-r*1.34,-r*.02);
  c.closePath();
}

function drawFishArt(r,sk,lw){
  const c=ctx;
  const g=c.createLinearGradient(0,-r*.86,0,r*.82);
  g.addColorStop(0,sk.back); g.addColorStop(.42,sk.body); g.addColorStop(1,sk.belly);

  /* 尾鳍 */
  c.beginPath();
  c.moveTo(r*.94,-r*.24);
  c.quadraticCurveTo(r*1.30,-r*.36,r*1.68,-r*.70);
  c.quadraticCurveTo(r*1.40,-r*.14,r*1.36,r*.02);
  c.quadraticCurveTo(r*1.40,r*.18,r*1.68,r*.70);
  c.quadraticCurveTo(r*1.30,r*.36,r*.94,r*.24);
  c.closePath();
  c.fillStyle=sk.fin; c.globalAlpha=.92; c.fill(); c.globalAlpha=1;
  c.lineWidth=lw*.9; c.strokeStyle=P.ink; c.stroke();

  /* 背鳍 */
  c.beginPath();
  c.moveTo(-r*.42,-r*.76);
  c.quadraticCurveTo(-r*.16,-r*1.22,r*.20,-r*1.06);
  c.quadraticCurveTo(r*.40,-r*.90,r*.38,-r*.76);
  c.quadraticCurveTo(-r*.02,-r*.66,-r*.42,-r*.76);
  c.closePath();
  c.fillStyle=sk.fin; c.globalAlpha=.95; c.fill(); c.globalAlpha=1;
  c.lineWidth=lw*.8; c.strokeStyle=P.ink; c.stroke();

  /* 腹鳍 */
  c.beginPath();
  c.moveTo(-r*.02,r*.60);
  c.quadraticCurveTo(r*.20,r*.98,r*.40,r*.62);
  c.quadraticCurveTo(r*.18,r*.54,-r*.02,r*.60);
  c.closePath();
  c.fillStyle=sk.fin; c.globalAlpha=.8; c.fill(); c.globalAlpha=1;
  c.lineWidth=lw*.7; c.strokeStyle=P.ink; c.stroke();

  /* 身体 */
  fishBodyPath(c,r);
  c.fillStyle=g; c.fill();
  c.lineWidth=lw; c.strokeStyle=P.ink; c.lineJoin="round"; c.stroke();

  c.save();
  fishBodyPath(c,r); c.clip();

  /* 背部暗带 */
  const gb=c.createLinearGradient(0,-r*.9,0,-r*.1);
  gb.addColorStop(0,"rgba(12,38,42,.42)"); gb.addColorStop(1,"rgba(12,38,42,0)");
  c.fillStyle=gb;
  c.fillRect(-r*1.4,-r*.9,r*2.8,r*.8);

  /* 鳞片 */
  c.strokeStyle="rgba(255,255,255,.20)"; c.lineWidth=Math.max(1,lw*.45);
  for(let row=0;row<3;row++){
    for(let i=0;i<3;i++){
      const sx=-r*.44+i*r*.30+row*r*.10, sy=-r*.22+row*r*.26;
      c.beginPath(); c.arc(sx,sy,r*.17,Math.PI*.15,Math.PI*.85); c.stroke();
    }
  }
  /* 侧线 */
  c.beginPath();
  c.moveTo(-r*.62,-r*.06);
  c.quadraticCurveTo(r*.10,r*.02,r*.74,-r*.10);
  c.strokeStyle="rgba(255,255,255,.28)"; c.lineWidth=Math.max(1,lw*.5); c.stroke();

  /* 高光 */
  c.beginPath();
  c.ellipse(-r*.30,-r*.46,r*.62,r*.16,-.16,0,TAU);
  c.fillStyle="rgba(255,255,255,.34)"; c.fill();
  c.restore();

  /* 鳃盖 */
  c.beginPath();
  c.moveTo(-r*.80,-r*.42);
  c.quadraticCurveTo(-r*.58,-r*.06,-r*.78,r*.34);
  c.strokeStyle="rgba(20,40,44,.42)"; c.lineWidth=lw*.75; c.stroke();

  /* 胸鳍 */
  c.beginPath();
  c.moveTo(-r*.24,r*.18);
  c.quadraticCurveTo(r*.10,r*.30,r*.34,r*.56);
  c.quadraticCurveTo(r*.02,r*.46,-r*.24,r*.18);
  c.closePath();
  c.fillStyle=sk.fin; c.globalAlpha=.75; c.fill(); c.globalAlpha=1;
  c.lineWidth=lw*.6; c.strokeStyle="rgba(20,40,44,.5)"; c.stroke();

  /* 嘴 */
  c.beginPath();
  c.moveTo(-r*1.33,-r*.04);
  c.quadraticCurveTo(-r*1.20,r*.06,-r*1.14,r*.14);
  c.strokeStyle=P.ink; c.lineWidth=lw*.7; c.lineCap="round"; c.stroke();

  /* 眼 */
  c.beginPath(); c.arc(-r*1.00,-r*.26,r*.19,0,TAU);
  c.fillStyle="#FBF6EC"; c.fill();
  c.lineWidth=lw*.6; c.strokeStyle=P.ink; c.stroke();
  c.beginPath(); c.arc(-r*1.02,-r*.26,r*.11,0,TAU);
  c.fillStyle=sk.accent; c.fill();
  c.beginPath(); c.arc(-r*1.06,-r*.31,r*.045,0,TAU);
  c.fillStyle="rgba(255,255,255,.9)"; c.fill();
}

function bezAt(p,t){
  const u=1-t;
  return [
    u*u*u*p[0][0]+3*u*u*t*p[1][0]+3*u*t*t*p[2][0]+t*t*t*p[3][0],
    u*u*u*p[0][1]+3*u*u*t*p[1][1]+3*u*t*t*p[2][1]+t*t*t*p[3][1]
  ];
}
function bezDir(p,t){
  const u=1-t;
  return [
    3*u*u*(p[1][0]-p[0][0])+6*u*t*(p[2][0]-p[1][0])+3*t*t*(p[3][0]-p[2][0]),
    3*u*u*(p[1][1]-p[0][1])+6*u*t*(p[2][1]-p[1][1])+3*t*t*(p[3][1]-p[2][1])
  ];
}
/* 由 tools/build-art.py 生成，勿手改 */
var ART_DATA={"version":2,"assetVer":"__BUILD_VER__","characters":{"cat":{"atlas":"cat-atlas.png","size":[1024,1024],"cols":18,"unit":0.6905},"fish":{"atlas":"fish-atlas.png","size":[1024,128],"cols":14,"unit":0.0}},"frames":{"cat":{"reach":{"x":8,"y":8,"w":330,"h":330,"gy":253},"land":{"x":346,"y":8,"w":330,"h":330,"gy":236},"cheer":{"x":684,"y":8,"w":330,"h":330,"gy":290},"idle":{"x":8,"y":346,"w":293,"h":294,"gy":249},"yawn":{"x":309,"y":346,"w":292,"h":294,"gy":249},"runB":{"x":609,"y":346,"w":249,"h":214,"gy":186},"runA":{"x":8,"y":648,"w":253,"h":205,"gy":185},"leap":{"x":269,"y":648,"w":277,"h":199,"gy":172},"crouch":{"x":554,"y":648,"w":281,"h":168,"gy":153}},"fish":{"fish0":{"x":8,"y":8,"w":119,"h":96,"gy":90},"fish1":{"x":135,"y":8,"w":119,"h":96,"gy":90},"fish2":{"x":262,"y":8,"w":119,"h":96,"gy":90},"fish3":{"x":389,"y":8,"w":119,"h":96,"gy":90}}}};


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
    var ph = (S.tailPhase || 0) + (S.tailLag || 0);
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

/* ===== RIG 区块结束 ===== */

function drawCat(S,skinId){
  if(RIG.cat(S)) return;                     /* 位图精灵优先，未就绪回落矢量 */
  const k=SKIN[skinId]||SKIN.orange;
  const c=ctx;
  const ink=P.ink;
  c.lineJoin="round"; c.lineCap="round";
  c.strokeStyle=ink; c.lineWidth=3.4;

  const squash=S.squash||1;
  c.save();
  c.scale(1/squash,squash);
  /* 呼吸：整体轻微上下，表演动作时不加 */
  if(Game.mode!=="perform") c.translate(0,Math.sin(Game.t*2.4)*1.9);

  /* 尾巴 */
  const tp=S.tailPhase||0, ta=(S.tailAmp===undefined?.5:S.tailAmp);
  c.save();
  c.strokeStyle=ink; c.lineWidth=15;
  c.beginPath();
  c.moveTo(-38,-32);
  c.bezierCurveTo(-78,-30+Math.sin(tp)*22*ta, -96,-80+Math.cos(tp*1.1)*26*ta, -74,-112+Math.sin(tp*.9)*18*ta);
  c.stroke();
  c.strokeStyle=k.fur; c.lineWidth=10;
  const tp0=[-38,-32], tp1=[-78,-30+Math.sin(tp)*22*ta], tp2=[-96,-80+Math.cos(tp*1.1)*26*ta], tp3=[-74,-112+Math.sin(tp*.9)*18*ta];
  c.beginPath();
  c.moveTo(tp0[0],tp0[1]);
  c.bezierCurveTo(tp1[0],tp1[1], tp2[0],tp2[1], tp3[0],tp3[1]);
  c.stroke();
  if(k.stripeTail){
    const pts=[tp0,tp1,tp2,tp3];
    c.save(); c.strokeStyle="#A9501A"; c.lineWidth=5.6; c.lineCap="round";
    [.22,.42,.62,.81].forEach(function(q){
      const p=bezAt(pts,q), d=bezDir(pts,q), len=Math.hypot(d[0],d[1])||1;
      const nx=-d[1]/len, ny=d[0]/len;
      c.beginPath();
      c.moveTo(p[0]-nx*6.2,p[1]-ny*6.2);
      c.lineTo(p[0]+nx*6.2,p[1]+ny*6.2);
      c.stroke();
    });
    c.restore();
  }
  c.restore();

  /* 后腿 */
  c.beginPath();
  c.ellipse(-16,-26,30,26,0,0,TAU);
  c.fillStyle=k.fur; c.fill(); c.stroke();
  c.beginPath(); c.ellipse(-22,-6,20,10,0,0,TAU);
  c.fillStyle=k.light; c.fill(); c.stroke();
  // 脚趾缝
  c.beginPath(); c.moveTo(-28,-10); c.lineTo(-28,-2); c.moveTo(-20,-12); c.lineTo(-20,-2);
  c.strokeStyle="rgba(36,28,24,.45)"; c.lineWidth=2; c.stroke();
  /* 爆弹猫：皮靴 */
  if(k.boots){
    c.beginPath(); c.ellipse(-22,-8,22,12,0,0,TAU);
    c.fillStyle=k.boots; c.fill(); c.strokeStyle=ink; c.lineWidth=2.8; c.stroke();
    c.beginPath(); c.moveTo(-33,-15); c.lineTo(-8,-15);
    c.strokeStyle=k.trim; c.lineWidth=2.6; c.stroke();
  }

  /* 小披风：画在身体后面，飘一点 */
  if(k.cape){
    const sway=Math.sin((S.tailPhase||0)*.8)*4;
    c.save();
    c.beginPath();
    c.moveTo(-30,-118);
    c.bezierCurveTo(-58,-108,-80,-76,-68+sway,-26);
    c.quadraticCurveTo(-54,-34,-50,-54);
    c.quadraticCurveTo(-46,-88,-26,-104);
    c.closePath();
    c.fillStyle=k.cape; c.globalAlpha=.95; c.fill(); c.globalAlpha=1;
    c.lineWidth=2.6; c.strokeStyle=ink; c.stroke();
    c.restore();
  }

  /* 身体 */
  c.strokeStyle=ink; c.lineWidth=3.4;
  if(k.blocky){
    rr(c,-48,-118,92,112,14);
    c.fillStyle=k.fur; c.fill(); c.stroke();
    rr(c,-16,-104,58,66,10);
    c.fillStyle=P.belly; c.fill();
  }else{
    c.beginPath();
    c.moveTo(-44,-22);
    c.bezierCurveTo(-56,-64,-50,-100,-34,-116);
    c.bezierCurveTo(-20,-128,4,-128,20,-118);
    c.bezierCurveTo(38,-106,42,-78,40,-52);
    c.bezierCurveTo(39,-30,32,-10,26,0);
    c.bezierCurveTo(12,4,-4,4,-18,0);
    c.bezierCurveTo(-32,-4,-40,-12,-44,-22);
    c.closePath();
    c.fillStyle=k.fur; c.fill(); c.stroke();
    // 胸毛
    c.beginPath();
    c.moveTo(12,-104); c.bezierCurveTo(34,-96,40,-64,30,-30);
    c.bezierCurveTo(24,-18,16,-14,10,-16);
    c.bezierCurveTo(4,-40,4,-76,12,-104);
    c.closePath();
    c.fillStyle=P.belly; c.fill();
  }
  // 腮部阴影
  c.save(); c.globalAlpha=.13; c.fillStyle="#000";
  c.beginPath(); c.ellipse(-26,-44,20,34,-.2,0,TAU); c.fill(); c.restore();

  /* 爆弹猫：棕红皮夹克 + 米色内衬 + 胸前爪形徽章 */
  if(k.jacket){
    c.save();
    c.beginPath();
    c.moveTo(-42,-110); c.quadraticCurveTo(-6,-102,35,-108);
    c.lineTo(38,-58); c.quadraticCurveTo(0,-46,-40,-62);
    c.closePath();
    c.fillStyle=k.jacket; c.fill();
    c.lineWidth=2.8; c.strokeStyle=ink; c.stroke();
    /* 肩线 */
    c.beginPath(); c.moveTo(-38,-104); c.quadraticCurveTo(-4,-96,32,-102);
    c.strokeStyle=k.trim; c.lineWidth=2.6; c.stroke();
    /* 米色内衬 */
    c.beginPath();
    c.moveTo(8,-100); c.quadraticCurveTo(20,-97,29,-101);
    c.lineTo(31,-71); c.quadraticCurveTo(18,-64,8,-71);
    c.closePath(); c.fillStyle="#E9DBC2"; c.fill();
    c.strokeStyle="rgba(36,28,24,.35)"; c.lineWidth=1.4; c.stroke();
    /* 拉链 */
    c.beginPath(); c.moveTo(-3,-100); c.lineTo(-3,-54);
    c.strokeStyle=k.trim; c.lineWidth=3; c.stroke();
    if(k.pawBomb){
      c.translate(22,-84);
      c.beginPath(); c.arc(0,0,9.4,0,TAU); c.fillStyle="#F6F1E6"; c.fill();
      c.lineWidth=2.2; c.strokeStyle=ink; c.stroke();
      [[0,4,3.1],[-5.4,-2.4,2], [0,-4.4,2], [5.4,-2.4,2]].forEach(function(p){
        c.beginPath(); c.arc(p[0],p[1],p[2],0,TAU); c.fillStyle="#E7B3A6"; c.fill();
      });
    }
    c.restore();
  }

  /* 前腿（近侧） */
  const fa=S.frontAngle===undefined?0:S.frontAngle;
  const lw2=k.muscle?13:9;
  c.save();
  c.translate(k.muscle?32:28,-62); c.rotate(fa);
  if(k.muscle){
    c.beginPath(); c.ellipse(2,-6,20,18,0,0,TAU);
    c.fillStyle=k.fur; c.fill(); c.strokeStyle=ink; c.lineWidth=3.4; c.stroke();
  }
  c.beginPath(); c.moveTo(-lw2,0); c.lineTo(lw2,0);
  c.lineTo(lw2+1,48); c.lineTo(-lw2-1,48); c.closePath();
  c.fillStyle=k.fur; c.fill();
  c.strokeStyle=ink; c.lineWidth=3.4; c.stroke();
  c.beginPath(); c.ellipse(0,52,13+(k.muscle?4:0),8,0,0,TAU);
  c.fillStyle=k.light; c.fill(); c.stroke();
  if(k.muscle){
    c.beginPath(); c.moveTo(-8,-2); c.quadraticCurveTo(0,-10,8,-2);
    c.strokeStyle="rgba(36,28,24,.35)"; c.lineWidth=2; c.stroke();
  }
  c.restore();

  /* 爆弹猫：白色毛领 */
  if(k.ruff){
    c.save();
    c.beginPath();
    for(let i=0;i<7;i++){
      const fx=-24+i*8.4;
      c.moveTo(fx+6.6,-106); c.arc(fx,-106,6.6,0,TAU);
    }
    c.fillStyle="#F6F1E6"; c.fill();
    c.lineWidth=2.4; c.strokeStyle="rgba(36,28,24,.55)"; c.stroke();
    c.restore();
  }

  /* 头 */
  const hx=6, hy=-152, hr=38;
  c.save();
  c.translate(hx,hy); c.rotate(S.headTilt||0);
  /* 爆弹猫：头巾后脑（先画，被头挡住只露出上缘） */
  if(k.hood){
    c.beginPath(); c.ellipse(0,-6,hr*1.15,hr*1.06,0,Math.PI*.94,TAU);
    c.fillStyle="#F3EDDF"; c.fill();
    c.strokeStyle=ink; c.lineWidth=3.2; c.stroke();
    /* 脑后的系带 */
    c.save();
    c.beginPath(); c.moveTo(-hr*1.03,-18); c.quadraticCurveTo(-hr*1.3,-6,-hr*1.18,6);
    c.quadraticCurveTo(-hr*1.1,-4,-hr*.92,-12); c.closePath();
    c.fillStyle="#F6F1E6"; c.fill();
    c.strokeStyle="rgba(36,28,24,.5)"; c.lineWidth=1.8; c.stroke();
    c.restore();
  }
  // 耳朵
  const earBack=S.earBack||0;
  [[-1,-1],[1,1]].forEach(([sgn])=>{
    c.save(); c.translate(sgn*25,-26); c.rotate(sgn*(.16+earBack*.5));
    c.beginPath();
    if(k.hood){ c.moveTo(-19,6); c.lineTo(2,-40); c.lineTo(19,4); }
    else { c.moveTo(-15,6); c.lineTo(2,-32); c.lineTo(15,4); }
    c.closePath();
    c.fillStyle=k.hood?"#F6F1E6":k.fur; c.fill();
    c.strokeStyle=ink; c.lineWidth=3.4; c.stroke();
    c.beginPath(); c.moveTo(-8,2); c.lineTo(2,-21); c.lineTo(10,1); c.closePath();
    c.fillStyle=k.hood?"#E4D9C4":P.pink; c.fill();
    if(k.hood){
      c.beginPath(); c.moveTo(-11,4); c.quadraticCurveTo(1,-16,13,2);
      c.setLineDash([3,4]); c.strokeStyle="rgba(36,28,24,.30)"; c.lineWidth=1.4; c.stroke();
      c.setLineDash([]);
    }
    c.restore();
  });
  // 头型
  if(k.blocky){
    rr(c,-hr, -hr*.92, hr*2, hr*1.84, 9);
    c.fillStyle=k.fur; c.fill(); c.strokeStyle=ink; c.lineWidth=3.4; c.stroke();
  }else{
    c.beginPath();
    c.ellipse(0,0,hr,hr*.92,0,0,TAU);
    c.fillStyle=k.fur; c.fill(); c.strokeStyle=ink; c.lineWidth=3.4; c.stroke();
  }
  /* 爆弹猫：火焰刘海 + 头巾帽檐 + 金护目镜 */
  if(k.hood){
    c.save();
    c.fillStyle="#FFB24A"; c.strokeStyle=ink; c.lineWidth=2.4;
    [[-32,-12,-24,-52,-6,-14],[-10,-14,0,-64,12,-14],[10,-14,26,-50,30,-12],
     [-20,-10,-16,-30,-4,-12],[4,-10,12,-32,20,-10]].forEach(function(sp){
      c.beginPath();
      c.moveTo(sp[0],sp[1]);
      c.quadraticCurveTo(sp[2],sp[3],sp[4],sp[5]);
      c.closePath(); c.fill(); c.stroke();
    });
    /* 额前碎发 */
    c.fillStyle=k.shade;
    c.beginPath(); c.moveTo(-14,-12); c.quadraticCurveTo(-6,-22,2,-12); c.closePath(); c.fill();
    c.restore();
    c.save();
    c.beginPath();
    c.moveTo(-hr*.99,-18);
    c.quadraticCurveTo(0,-32,hr*.99,-18);
    c.lineTo(hr*.99,-7);
    c.quadraticCurveTo(0,-19,-hr*.99,-7);
    c.closePath();
    c.fillStyle="#F6F1E6"; c.fill();
    c.strokeStyle=ink; c.lineWidth=2.8; c.stroke();
    c.beginPath(); c.moveTo(-hr*.9,-12); c.quadraticCurveTo(0,-23,hr*.9,-12);
    c.setLineDash([4,5]); c.strokeStyle="rgba(36,28,24,.34)"; c.lineWidth=1.6; c.stroke();
    c.setLineDash([]);
    c.restore();
    c.save();
    /* 额带 */
    c.beginPath(); c.moveTo(-hr*1.00,-34); c.quadraticCurveTo(0,-42,hr*1.00,-34);
    c.strokeStyle="#6B4630"; c.lineWidth=6; c.stroke();
    c.beginPath(); c.moveTo(-hr*1.00,-34); c.quadraticCurveTo(0,-42,hr*1.00,-34);
    c.strokeStyle="rgba(36,28,24,.55)"; c.lineWidth=2.2; c.stroke();
    [[-14,-35],[19,-35]].forEach(function(g){
      c.beginPath(); c.arc(g[0],g[1],9.6,0,TAU);
      c.fillStyle=k.trim; c.fill();
      c.strokeStyle=ink; c.lineWidth=2.4; c.stroke();
      c.beginPath(); c.arc(g[0],g[1],6.6,0,TAU);
      c.fillStyle="#7FD8EA"; c.fill();
      c.strokeStyle="rgba(36,28,24,.35)"; c.lineWidth=1.4; c.stroke();
      c.beginPath(); c.arc(g[0]-2,g[1]-2.4,2.4,0,TAU);
      c.fillStyle="rgba(255,255,255,.9)"; c.fill();
    });
    c.restore();
  }

  /* 元气猫：猫耳发箍 + 呆毛 / 耳机 / 护目镜 */
  if(k.buns){
    c.save();
    c.beginPath(); c.arc(-2,-30,hr*.90,Math.PI*1.18,Math.PI*1.82);
    c.lineWidth=5; c.strokeStyle=k.bell; c.lineCap="round"; c.stroke();
    c.beginPath(); c.moveTo(4,-36); c.quadraticCurveTo(12,-56,24,-50);
    c.lineWidth=2.6; c.strokeStyle=ink; c.stroke();
    c.beginPath(); c.arc(25,-50,3.2,0,TAU); c.fillStyle=k.bell; c.fill();
    c.restore();
  }
  if(k.headset){
    c.save();
    c.beginPath(); c.arc(0,-6,hr*1.02,Math.PI*1.10,Math.PI*1.90);
    c.lineWidth=5.5; c.strokeStyle=k.cape; c.stroke();
    [[-1],[1]].forEach(function(pt){
      c.beginPath(); c.arc(pt[0]*hr*.98,-2,9,0,TAU);
      c.fillStyle=k.cape; c.fill(); c.lineWidth=2.4; c.strokeStyle=ink; c.stroke();
      c.beginPath(); c.arc(pt[0]*hr*.98,-2,3.4,0,TAU);
      c.fillStyle=k.bell; c.fill();
    });
    c.restore();
  }
  if(k.visor){
    c.save();
    c.beginPath(); rr(c,hr*.52,-16,10,26,4);
    c.fillStyle=k.cape; c.fill(); c.lineWidth=2.2; c.strokeStyle=ink; c.stroke();
    c.beginPath(); c.moveTo(hr*.80,-28); c.lineTo(hr*1.14,-40);
    c.lineWidth=2.2; c.strokeStyle=ink; c.stroke();
    c.beginPath(); c.arc(hr*1.16,-41,3.6,0,TAU); c.fillStyle=k.bell; c.fill();
    c.restore();
  }
  if(k.blush){
    c.save(); c.globalAlpha=.5; c.fillStyle="#F06A86";
    c.beginPath(); c.ellipse(-24,14,8,4.6,0,0,TAU); c.fill();
    c.beginPath(); c.ellipse(34,14,8,4.6,0,0,TAU); c.fill();
    c.restore();
  }

  if(k.bald){
    // 秃顶 + 反光
    c.save();
    c.beginPath(); c.ellipse(2,-26,30,20,0,0,TAU);
    c.fillStyle="#F2B294"; c.fill();
    c.globalAlpha=.55; c.fillStyle="#FFF";
    c.beginPath(); c.ellipse(-8,-32,12,6,-.5,0,TAU); c.fill();
    c.restore();
  }else{
    // 额头花纹
    c.save(); c.globalAlpha=.8; c.strokeStyle=k.shade; c.lineWidth=4;
    c.beginPath(); c.moveTo(-6,-32); c.lineTo(-6,-18);
    c.moveTo(4,-34); c.lineTo(6,-18); c.stroke();
    c.restore();
  }
  // 口鼻部
  c.beginPath();
  c.ellipse(6,16,24,17,0,0,TAU);
  c.fillStyle="#FDF0DF"; c.fill();
  // 鼻
  c.beginPath(); c.moveTo(2,6); c.lineTo(12,6); c.lineTo(7,13); c.closePath();
  c.fillStyle=P.nose; c.fill(); c.strokeStyle=ink; c.lineWidth=2.4; c.stroke();

  /* 爆弹猫：两颊猫须纹 */
  if(k.cheek){
    c.save(); c.strokeStyle=k.shade; c.lineWidth=3.2; c.lineCap="round";
    [[-40,0],[-37,7],[-33,14],[41,0],[38,7],[34,14]].forEach(function(p,i){
      c.beginPath(); c.moveTo(p[0],p[1]); c.lineTo(p[0]+(p[0]<0?5:-5),p[1]+3); c.stroke();
    });
    c.restore();
  }

  drawFace(c,S,ink);

  // 胡须
  c.save(); c.strokeStyle="rgba(36,28,24,.7)"; c.lineWidth=1.8;
  const wk=S.whisk||0;
  [[6,14,-1],[2,18,-1],[4,22,0]].forEach(([x,y,dir],i)=>{
    c.beginPath(); c.moveTo(24,y);
    c.quadraticCurveTo(42,y-4+i*3,56,y-6+i*7+wk*4);
    c.stroke();
  });
  /* 铃铛项圈 */
  if(k.bell){
    c.save();
    c.beginPath(); c.moveTo(-12,-116); c.quadraticCurveTo(6,-108,24,-116);
    c.lineWidth=3.4; c.strokeStyle=k.collar||P.cream; c.stroke();
    c.beginPath(); c.arc(7,-110,6,0,TAU);
    c.fillStyle=k.bell; c.fill(); c.lineWidth=2.2; c.strokeStyle=ink; c.stroke();
    c.beginPath(); c.moveTo(4,-110); c.lineTo(10,-110);
    c.lineWidth=1.6; c.strokeStyle="rgba(36,28,24,.55)"; c.stroke();
    c.restore();
  }

  c.restore();
  c.restore();

  c.restore(); // squash
}

function drawFace(c,S,ink){
  const ex1=-10, ex2=26, ey=-4;
  const eye=(S.blinkT>0)?"closed":(S.eye||"half");
  const pupil=S.pupil===undefined?1:S.pupil;

  const eyeShape=(x,side)=>{
    if(eye==="closed"||eye==="happy"){
      c.beginPath();
      c.moveTo(x-10,ey+1); c.quadraticCurveTo(x,ey-(eye==="happy"?7:4),x+10,ey+1);
      c.strokeStyle=ink; c.lineWidth=3.2; c.lineCap="round"; c.stroke();
    }else if(eye==="half"){
      // 半睁：上眼睑压下来
      c.save();
      c.beginPath(); c.ellipse(x,ey+1,10,7,0,0,TAU);
      c.fillStyle="#FFFDF6"; c.fill();
      c.beginPath(); c.ellipse(x+pupil*1.6,ey+2,4.6*pupil,5.6,0,0,TAU);
      c.fillStyle=ink; c.fill();
      c.beginPath(); c.moveTo(x-10,ey-2); c.quadraticCurveTo(x,ey-6,x+10,ey-2);
      c.lineTo(x+10,ey-2); c.lineWidth=4.5; c.strokeStyle=ink; c.stroke();
      c.restore();
    }else if(eye==="wide"){
      c.beginPath(); c.ellipse(x,ey,11,11.5,0,0,TAU);
      c.fillStyle="#FFFDF6"; c.fill(); c.strokeStyle=ink; c.lineWidth=2.6; c.stroke();
      c.beginPath(); c.ellipse(x+pupil*1.2,ey,7.4*pupil,8.6*pupil,0,0,TAU);
      c.fillStyle=ink; c.fill();
      c.save(); c.globalAlpha=.95; c.fillStyle="#FFF";
      c.beginPath(); c.arc(x+pupil*1.2-2.6,ey-3.4,2.2,0,TAU); c.fill(); c.restore();
    }else if(eye==="shock"){
      c.beginPath(); c.ellipse(x,ey,12,12.5,0,0,TAU);
      c.fillStyle="#FFFDF6"; c.fill(); c.strokeStyle=ink; c.lineWidth=2.6; c.stroke();
      c.beginPath(); c.arc(x,ey,3.2,0,TAU); c.fillStyle=ink; c.fill();
    }else if(eye==="squint"){
      c.beginPath(); c.moveTo(x-10,ey-3); c.lineTo(x+9,ey+3);
      c.strokeStyle=ink; c.lineWidth=3.4; c.lineCap="round"; c.stroke();
    }else if(eye==="angry"){
      c.beginPath(); c.ellipse(x,ey+2,9,8,0,0,TAU);
      c.fillStyle="#FFFDF6"; c.fill();
      c.beginPath(); c.ellipse(x+pupil*1.4,ey+2,5*pupil,6.4,0,0,TAU);
      c.fillStyle=ink; c.fill();
    }
  };
  // 眉毛
  if(eye==="angry"||S.brows){
    c.strokeStyle=ink; c.lineWidth=3.4;
    c.beginPath(); c.moveTo(ex1-9,ey-13); c.lineTo(ex1+9,ey-8); c.stroke();
    c.beginPath(); c.moveTo(ex2+9,ey-13); c.lineTo(ex2-9,ey-8); c.stroke();
  }
  eyeShape(ex1,-1);
  eyeShape(ex2,1);

  // 嘴
  const m=S.mouth||"flat";
  c.strokeStyle=ink; c.lineWidth=2.6; c.lineCap="round";
  if(m==="flat"){
    c.beginPath(); c.moveTo(2,22); c.quadraticCurveTo(7,25,12,22); c.stroke();
  }else if(m==="smile"){
    c.beginPath(); c.moveTo(-2,20); c.quadraticCurveTo(7,29,16,20); c.stroke();
  }else if(m==="open"){
    c.beginPath(); c.moveTo(0,20); c.quadraticCurveTo(7,38,14,20); c.closePath();
    c.fillStyle="#7A2A2A"; c.fill(); c.stroke();
    c.beginPath(); c.ellipse(7,30,5,4,0,0,TAU); c.fillStyle=P.pink; c.fill();
  }else if(m==="grin"){
    c.beginPath(); c.moveTo(-4,18); c.quadraticCurveTo(7,34,18,18); c.closePath();
    c.fillStyle="#7A2A2A"; c.fill(); c.stroke();
    c.save(); c.beginPath(); c.moveTo(-4,18); c.quadraticCurveTo(7,34,18,18); c.closePath(); c.clip();
    c.fillStyle="#FFFDF6"; c.fillRect(-6,16,26,6);
    c.restore();
  }else if(m==="wavy"){
    c.beginPath(); c.moveTo(-2,22); c.quadraticCurveTo(3,17,7,22); c.quadraticCurveTo(11,27,16,22); c.stroke();
  }
  if(S.tongue){
    c.save(); c.beginPath(); c.ellipse(8,26+3*Math.sin(S.tongue*6),5,7,0,0,TAU);
    c.fillStyle="#F08E92"; c.fill(); c.strokeStyle=ink; c.lineWidth=2; c.stroke(); c.restore();
  }
}

function drawArm(from,tip,w=15,fur=P.orangeL,ink=P.ink,curve=0,noPaw=false){
  const c=ctx;
  const mx=lerp(from.x,tip.x,.5), my=lerp(from.y,tip.y,.5)+curve;
  c.save();
  c.lineCap="round"; c.lineJoin="round";
  c.strokeStyle=ink;
  c.lineWidth=w+6;
  c.beginPath(); c.moveTo(from.x,from.y); c.quadraticCurveTo(mx,my,tip.x,tip.y); c.stroke();
  c.strokeStyle=fur; c.lineWidth=w;
  c.beginPath(); c.moveTo(from.x,from.y); c.quadraticCurveTo(mx,my,tip.x,tip.y); c.stroke();
  // 爪
  if(!noPaw){
    c.translate(tip.x,tip.y); c.rotate(Math.atan2(tip.y-from.y,tip.x-from.x));
    c.fillStyle=fur; c.strokeStyle=ink; c.lineWidth=3;
    c.beginPath(); c.ellipse(0,0,w*.72,w*.62,0,0,TAU); c.fill(); c.stroke();
    c.beginPath(); c.ellipse(-2,-w*.16,w*.5,w*.42,0,0,TAU);
    c.fillStyle=P.pink; c.fill();
  }
  c.restore();
}

/* ===================== 猫的次级动作（阻尼弹簧层） =====================
 * 为什么之前看着僵：
 *   1) 目标姿态是**阶跃**的——扑鱼按 dash / push / air / land 四段写死 sx、sy、rot，
 *      每段一交接，数值瞬间跳到新值，眼睛看到的就是"咔"一下到位；
 *   2) 待机只有一条正弦推下巴，没有重心、没有预备、没有回稳；
 *   3) 尾巴相位虽然一直在加，但整图剪切振幅很小，且和身体动作没有耦合。
 *
 * 单张位图不能拆骨骼（拆了就会裂，详见 RIG 注释），所以次级动作全部做成
 * "画面追着目标值跑"：脚本仍给阶跃目标，绘制时用二阶阻尼弹簧去追。
 * 于是每次换姿态都自然长出一个加速段和回稳段，还顺带解决段落衔接的顿挫。
 * ==================================================================== */
const CATV={ ro:0, sx:1, sy:1, tl:0, vro:0, vsx:0, vsy:0, vtl:0, pose:"", idleT:0, look:0, lookV:0 };
function catVisReset(){
  CATV.ro=0; CATV.sx=1; CATV.sy=1; CATV.tl=0;
  CATV.vro=0; CATV.vsx=0; CATV.vsy=0; CATV.vtl=0;
  CATV.pose=""; CATV.idleT=0; CATV.look=0; CATV.lookV=0;
}
/* 二阶阻尼弹簧：K 越大越"硬"，D 用来压住过冲。dt 上限 0.05，保证大卡顿下也不炸。 */
function catVis(dt,tgt){
  if(!(dt>0)) dt=0;
  if(dt>0.05) dt=0.05;
  const K=185, D=21;
  const go=function(cur,vel,to){
    const a=(to-cur)*K-vel*D;
    const v=vel+a*dt;
    return [cur+v*dt,v];
  };
  let r;
  r=go(CATV.ro,CATV.vro,tgt.ro||0);         CATV.ro=r[0]; CATV.vro=r[1];
  r=go(CATV.sx,CATV.vsx,tgt.sx||1);         CATV.sx=r[0]; CATV.vsx=r[1];
  r=go(CATV.sy,CATV.vsy,tgt.sy||1);         CATV.sy=r[0]; CATV.vsy=r[1];
  r=go(CATV.tl,CATV.vtl,tgt.tl||0);         CATV.tl=r[0]; CATV.vtl=r[1];
  /* 换姿态那一记冲量：蹲下去是"往下砸"，伸前爪是"往前窜"，落地是"压实再弹回"。
     不是加位移，是直接推速度，所以动作永远连续，不会出现第二只猫。 */
  const pose=tgt.pose||"idle";
  if(pose!==CATV.pose){
    if(pose==="crouch"){ CATV.vsy-=2.3; CATV.vsx+=1.0 }
    else if(pose==="leap"){ CATV.vsx-=1.0; CATV.vsy+=1.3 }
    else if(pose==="reach"){ CATV.vsx-=1.3; CATV.vro-=0.5 }
    else if(pose==="land"){ CATV.vsy-=3.0; CATV.vsx+=1.4 }
    else if(pose==="cheer"){ CATV.vsy+=1.5 }
    else if((pose==="idle"||pose==="walk")&&CATV.pose){ CATV.vsy-=0.55 }
    CATV.pose=pose;
  }
  /* 待机张望：两个不同周期的慢波叠在一起，看起来像"左看右看"，不是机械摆。
     偶尔来一次明显的甩头（靠 lookV 冲量），间隔随机。 */
  if(pose==="idle"||pose==="walk"){
    CATV.idleT-=dt;
    if(CATV.idleT<=0){
      CATV.idleT=rand(2.4,5.2);
      CATV.lookV+=(chance(.5)?1:-1)*rand(0.9,1.8);
    }
  }
  /* 张望用一个软得多的弹簧：硬弹簧会把冲动立刻吃掉，只剩几毫米的抖 */
  if(dt>0){
    const K2=26, D2=6;
    const a=(0-CATV.look)*K2-CATV.lookV*D2;
    CATV.lookV+=a*dt;
    CATV.look+=CATV.lookV*dt;
  }
  return CATV;
}

function drawCatScene(dt){
  const cs=catScale(), cx=catXNow(), gy=catGround();
  const c=Game.cat;
  c.flip=false; c.lean=0;                                  /* 每帧重置，别把上一段的朝向/倾角带过来 */
  c.tailLag=0;
  Game.poseHold=null;                                      /* 动作帧由调用方重新指定，别残留上一帧 */

  if(Game.mode==="perform"){
    const px0=L.W*0.45;
    if(Game.perform.rage&&Game.perform.t<1.05){
      const t=Game.perform.t;
      if(!Game.perform.bones){
        Game.perform.bones=[];
        const px=W*.145, py=L.pondB+44*cs;
        for(let i=0;i<10;i++){
          Game.perform.bones.push({
            x:px+rand(-14,14)*cs, y:py+rand(-10,10)*cs,
            vx:rand(-70,240)*cs, vy:rand(-330,-130)*cs,
            rot:rand(0,6), vr:rand(-9,9), t:0
          });
        }
      }
      /* 猫愣住 */
      c.eye="wide"; c.mouth="flat"; c.headTilt=-.10; c.tailAmp=.08;
      if(t>.34){
        const k=clamp((t-.34)/.22,0,1);
        c.headTilt=-.10-.34*k; c.eye="wide"; c.mouth="open";
        if(t<.46&&chance(dt*20)) spawnDust(px0+(chance(.5)?1:-1)*30*cs,gy-6*cs,2,"#C6A97F");
      }
      ctx.save();
      ctx.translate(px0,gy);
      ctx.scale(cs,cs);
      drawCat(c,save.catSkin);
      ctx.restore();
      c.tailAmp=Game.catT.tailAmp;
      if(t>.34&&!Game.perform.burst){ Game.perform.burst=true; Sfx.slam(); Game.shake=.9; }
      /* 骨头飞散 */
      const bs=Game.perform.bones;
      if(bs){
        for(const b of bs){
          b.t+=dt; b.x+=b.vx*dt; b.y+=b.vy*dt; b.vy+=760*cs*dt; b.rot+=b.vr*dt;
          if(b.t<1.05){
            drawBoneIcon(b.x,b.y,8.5*cs,b.rot,"rgba(36,28,24,.62)");
          }
        }
      }
      return;
    }
    const p=Game.perform.t-(Game.perform.rage?1.05:0);
    if(p<1.35){
      /* 整圈翻跟斗：位图猫不再配矢量腿，改用连续的 360° 旋转 + 起跳高度变化把动作演出来，
         否则会停在 -90° 那一个姿势上一秒钟，看着像卡住 */
      const k=clamp(p/1.35,0,1);
      const e=easeOut(k);
      const hop=Math.sin(Math.PI*Math.min(1,k*1.05))*30*cs;
      c.airLegs=null;
      ctx.save();
      ctx.translate(px0+16*cs,gy-44*cs-hop);
      ctx.rotate(-TAU*e);
      ctx.scale(cs,cs); ctx.translate(0,80);
      drawCat(c,save.catSkin);
      ctx.restore();
      if(k<.12&&chance(dt*14)) spawnDust(px0+16*cs+(chance(.5)?-1:1)*40*cs,gy-8*cs,1,"#B99C77");
      if(k>.94&&!Game.perform.landed){
        Game.perform.landed=true;
        spawnDust(px0+16*cs,gy-6*cs,5,"#C6A97F");
        Sfx.plop();
      }
    }else if(p<3.05){
      const ang=p*12.2;
      const rx=30*cs, ry=9*cs;
      const dir=Math.sin(ang)>0?1:-1;
      c.airLegs=null;
      // 残影
      for(let g=3;g>=1;g--){
        const a2=ang-g*.34;
        ctx.save();
        ctx.globalAlpha=.16*g/3+.05;
        ctx.translate(px0+Math.cos(a2)*rx, gy-8*cs+Math.sin(a2)*ry);
        ctx.scale((Math.sin(a2)>0?1:-1)*cs,cs);
        ctx.rotate(-.34*Math.cos(a2));
        drawCat(c,save.catSkin);
        ctx.restore();
      }
      const px=px0+Math.cos(ang)*rx;
      const py=gy-8*cs+Math.sin(ang)*ry;
      ctx.save();
      ctx.translate(px,py);
      ctx.scale(dir*cs,cs);
      ctx.rotate(-.34*Math.cos(ang));
      drawCat(c,save.catSkin);
      ctx.restore();
      // 尾迹弧线
      ctx.save();
      ctx.strokeStyle="rgba(232,118,60,.5)"; ctx.lineWidth=4; ctx.lineCap="round";
      ctx.beginPath();
      ctx.ellipse(px0,gy-56*cs,rx*1.35,ry*2.4,0,ang-1.1,ang-.15);
      ctx.stroke();
      ctx.restore();
      if(chance(dt*34)) spawnDust(px+(chance(.5)?1:-1)*14*cs,gy-4*cs,1,"#C6A97F");
      if(chance(dt*10)) spawnDust(px0+(chance(.5)?1:-1)*26*cs,gy-3*cs,2,"#D8C3A5");
    }else if(p<4.15){
      c.headTilt=-.34; c.tongue=1;
      ctx.save();
      ctx.translate(px0,gy); ctx.scale(cs,cs);
      drawCat(c,save.catSkin);
      if(!(typeof RIG!=="undefined"&&RIG.catReady&&RIG.catReady()))
        drawArm({x:26,y:-96},{x:20,y:-140},11,P.orangeL,P.ink,-6);  /* 位图猫自带举爪，别叠矢量手臂 */
      ctx.restore();
      c.tongue=0;
    }else{
      c.headTilt=-.3; c.eye="half"; c.mouth="smile";
      ctx.save(); ctx.translate(px0,gy); ctx.scale(cs,cs);
      drawCat(c,save.catSkin);
      ctx.restore();
      c.eye=MOODS.cold.eye; c.mouth=MOODS.cold.mouth;
    }
    return;
  }

  const pt=Game.catPatrol;
  const walking=!!(pt&&pt.moving);
  const bob=walking
    ? Math.abs(Math.sin(pt.stride))*2.4*cs                 /* 小跑的上下颠 */
    : Math.sin(Game.t*1.6)*1.2*cs;                          /* 站着呼吸 */
  const P=pounceLive();
  if(P&&P.on){
    /* 冲刺速度线：往猫身后拖三条淡影，读起来就是"跑得快" */
    if(P.pose==="run"){
      ctx.save();
      ctx.globalAlpha=.26; ctx.strokeStyle="#C6A780"; ctx.lineWidth=3*cs; ctx.lineCap="round";
      const dir=P.x1<P.x0?-1:1;
      for(let i=0;i<3;i++){
        const ly=P.y-(16+i*22)*cs;
        ctx.beginPath(); ctx.moveTo(P.x-dir*(18+i*6)*cs,ly); ctx.lineTo(P.x-dir*(52+i*16)*cs,ly); ctx.stroke();
      }
      ctx.restore();
    }
    /* 接触阴影：没有影子猫会像贴纸一样飘在水线上 */
    ctx.save(); ctx.globalAlpha=.17; ctx.fillStyle="#2E2416";
    ellipse(ctx,cx,P.y+1.5*cs,42*cs*(P.sx||1),6.5*cs); ctx.fill(); ctx.restore();
    const PV=catVis(dt,{ro:(P.rot||0),sx:(P.sx||1),sy:(P.sy||1),tl:0,pose:(P.pose||"run")});
    ctx.save();
    ctx.translate(cx,P.y);
    ctx.scale(cs*PV.sx,cs*PV.sy);
    if(PV.ro) ctx.rotate(PV.ro);
    c.flip=(P.fishX<P.x);                                  /* 始终面朝要扑的那条鱼 */
    c.tailLag=PV.tl;
    drawCat(c,save.catSkin);
    ctx.restore();
    c.airLegs=null;
    return;
  }
  /* 首页的小剧场：动作状态机接管姿态、起跳位移和落地压扁 */
  const act=(Game.mode==="home")?homeActPose():null;
  const ax=act?act.dx*cs:0, ay=act?act.dy*cs:0;
  /* 接触阴影：跟着猫走，腾空时缩小变淡，边缘用径向渐变糊开，才不像一块石头 */
  const al=.20*(act&&act.dy<-6?.55:1);
  const shw=Math.max(16,(44+Math.abs(bob)*2-(act?Math.abs(act.dy)*.45:0))*cs);
  const sgr=ctx.createRadialGradient(cx+ax,gy+1.5*cs,0,cx+ax,gy+1.5*cs,shw);
  sgr.addColorStop(0,"rgba(46,36,22,"+al.toFixed(3)+")");
  sgr.addColorStop(.55,"rgba(46,36,22,"+(al*.45).toFixed(3)+")");
  sgr.addColorStop(1,"rgba(46,36,22,0)");
  ctx.save(); ctx.fillStyle=sgr;
  ellipse(ctx,cx+ax,gy+1.5*cs,shw,shw*.17); ctx.fill(); ctx.restore();
  /* 次级动作：脚本给阶跃目标，画面用弹簧追，于是自带加速段与回稳段 */
  const V=catVis(dt,{
    ro:(act&&act.rot)?act.rot:0,
    sx:1, sy:(act&&act.sy)?act.sy:1,
    tl:0, pose:(act&&act.pose)?act.pose:(walking?"walk":"idle")
  });
  /* 呼吸单独走正弦，不进弹簧：慢波被弹簧追会掉振幅，反而不像在喘气 */
  const breath=(act||walking)?1:(1+0.017*Math.sin(Game.t*2.05));
  ctx.save();
  ctx.translate(cx+ax,gy+bob+ay);
  ctx.scale(cs,cs);
  c.flip=pt?(pt.face<0):false;                             /* 走动/停下都保持面朝的方向 */
  c.lean=(act?act.lean
       :(walking?(pt.face*.05+Math.sin(pt.stride)*.035)   /* 走动：身体轻微前后晃 */
                :(Math.sin(Game.t*.83)*.12+Math.sin(Game.t*.37+1.7)*.05)))  /* 待机：两个慢波叠出"左看右看" */
       + V.ro + V.look*.09;
  c.squash=V.sy*breath;                                    /* 步态压伸 + 呼吸 + 落地回弹都在这一条上 */
  c.tailLag=V.tl+V.look*.55;                               /* 甩头时尾巴跟着扫一下 */
  if(act){
    if(act.tilt!=null) c.headTilt=act.tilt;
    Game.poseHold=act.pose;
  }
  drawCat(c,save.catSkin);
  ctx.restore();
  c.airLegs=null;
}

function drawAirLegs(c){
  /* 位图猫自己就带四条腿，再叠矢量腿就变八条腿（闯关成功翻跟斗时会暴露） */
  if(typeof RIG!=="undefined"&&RIG.catReady&&RIG.catReady()) return;
  (c.airLegs||[]).forEach(l=>{
    ctx.save();
    ctx.translate(-2,l.y+20); ctx.rotate(l.a);
    ctx.strokeStyle=P.ink; ctx.fillStyle="#F5A06B"; ctx.lineWidth=3.2; ctx.lineJoin="round";
    // 大腿
    ctx.beginPath(); ctx.moveTo(-7,0); ctx.lineTo(7,0); ctx.lineTo(8,30); ctx.lineTo(-6,30); ctx.closePath();
    ctx.fill(); ctx.stroke();
    // 小腿（带膝关节）
    ctx.save(); ctx.translate(1,28); ctx.rotate(l.k||0);
    ctx.beginPath(); ctx.moveTo(-6,0); ctx.lineTo(7,0); ctx.lineTo(6,26); ctx.lineTo(-5,26); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(0,30,9,6,0,0,TAU); ctx.fillStyle=P.pink; ctx.fill(); ctx.stroke();
    ctx.restore();
    ctx.restore();
  });
}

function drawJumpFish(f){
  const cs=L.cs, tug=f.state==="tug";
  ctx.save(); ctx.globalAlpha=.20; ctx.fillStyle="#CDEBE4";
  ellipse(ctx,f.x,L.waterY+3*cs,f.r*1.2,f.r*.30); ctx.fill(); ctx.restore();

  ctx.save();
  ctx.translate(f.x,f.y);
  ctx.rotate(f.rot);
  if(tug) ctx.scale((f.dir||1)*1.34,.94);
  else ctx.scale(f.dir||1,1);
  drawFood(0,0,save.foodSkin,f.r,0,{sp:f.sp});
  ctx.restore();

  if(tug){
    ctx.save(); ctx.setLineDash([7,6]); ctx.lineDashOffset=-(Game.t*60)%13;
    ctx.strokeStyle="rgba(226,84,63,.95)"; ctx.lineWidth=3;
    ellipse(ctx,f.x,f.y,f.r*1.52,f.r*1.12); ctx.stroke();
    ctx.restore();
  }
  const rem=clamp(1-(f.jt-f.riseT)/Math.max(.05,f.airT-f.riseT),0,1);
  if(!tug){
    const ringCol=(rem<.34)?"#E2543F":"#D9A13C";
    drawFishRing(f,rem,ringCol);
  }
  if(f.locked&&!f.feint&&rem>.2){
    ctx.save(); ctx.globalAlpha=.9;
    ctx.font="900 "+clamp(f.r*.9,11,17)+"px "+FONT;
    ctx.textAlign="center"; ctx.textBaseline="middle";
    ctx.lineWidth=4; ctx.strokeStyle=P.ink; ctx.lineJoin="round";
    ctx.strokeText("!",f.x+f.r*1.75,f.y-f.r*.35);
    ctx.fillStyle=P.red; ctx.fillText("!",f.x+f.r*1.75,f.y-f.r*.35);
    ctx.restore();
  }
}

/* layer="under" 只画水里游的（在猫之下）；layer="over" 只画离开水面的
   （跳起/被拉住/飞向鱼篓/被叼走，必须压在猫身上）——鱼跳起来被猫挡住，就没人知道该点哪 */
function drawFishAll(layer){
  const cs=L.cs, over=(layer==="over");
  for(const f of Game.fish){
    if(f.state==="swim"){
      if(over) continue;
      if(f.fakeT>0){
        /* 假跳出：只有一圈涟漪 */
        ctx.save(); ctx.globalAlpha=.5; ctx.strokeStyle="#D8F1EA"; ctx.lineWidth=2;
        const k=(f.fakeT%1);
        ctx.beginPath(); ctx.ellipse(f.x,f.y,f.r*(1.2+k*1.4),f.r*.4*(1.2+k*1.4),0,0,TAU); ctx.stroke();
        ctx.restore();
        continue;
      }
      ctx.save();
      ctx.globalAlpha=.52;
      ctx.translate(f.x,f.y+Math.sin(Game.t*1.9+f.seed)*2*cs);
      ctx.rotate(f.rot*.5); ctx.scale(f.dir||1,1);
      drawFood(0,0,save.foodSkin,f.r*.90,0,{sp:f.sp});
      ctx.restore();
      if(f.scared>0){
        ctx.save(); ctx.globalAlpha=Math.min(1,f.scared);
        ctx.font="900 "+clamp(f.r*1.0,12,19)+"px "+FONT;
        ctx.textAlign="center"; ctx.textBaseline="middle";
        ctx.lineWidth=4; ctx.strokeStyle=P.ink; ctx.lineJoin="round";
        ctx.strokeText("!",f.x,f.y-f.r*2.0);
        ctx.fillStyle=P.red; ctx.fillText("!",f.x,f.y-f.r*2.0);
        ctx.restore();
      }
      continue;
    }
    if(!over) continue;
    if(f.state==="jump"||f.state==="tug"){ drawJumpFish(f); continue; }
    if(f.state==="fly"){
      const k=clamp(f.flyT/f.flyDur,0,1);
      const ah=(f.arcH===undefined?70:f.arcH)*cs;
      const x=lerp(f.from.x,f.to.x,k), y=lerp(f.from.y,f.to.y,k)-Math.sin(Math.PI*k)*ah;
      /* 金色拖尾 */
      ctx.save();
      for(let i=1;i<=3 && k>0.03;i++){
        const kk=clamp(k-i*.07,0,1);
        ctx.globalAlpha=.20*(1-i*.22);
        const xx=lerp(f.from.x,f.to.x,kk), yy=lerp(f.from.y,f.to.y,kk)-Math.sin(Math.PI*kk)*(f.arcH===undefined?70:f.arcH)*cs;
        ctx.fillStyle=P.gold; ellipse(ctx,xx,yy,f.r*.8,f.r*.8); ctx.fill();
      }
      ctx.restore();
      ctx.save();
      ctx.translate(x,y); ctx.rotate(k*f.spin); ctx.scale(1-k*.25,1-k*.25);
      drawFood(0,0,save.foodSkin,f.r,0,{sp:f.sp});
      ctx.restore();
      continue;
    }
    if(f.state==="drag"){
      const k=clamp(f.flyT/f.flyDur,0,1);
      const to=f.dynTo?mouthPos():f.to;
      const x=lerp(f.from.x,to.x,k), y=lerp(f.from.y,to.y,k)-Math.sin(Math.PI*k)*34*cs;
      ctx.save();
      ctx.globalAlpha=1-k*.5;
      ctx.translate(x,y); ctx.rotate(f.from.x<f.to.x?-.5:.5);
      drawFood(0,0,save.foodSkin,f.r,0,{sp:f.sp});
      ctx.restore();
      continue;
    }
  }
}

/* 近岸：猫脚下这块沙洲。以前猫的脚正好踩在水面线上，看着像站在水上；
   给脚下垫一块从画面左边伸进来的浅滩，它才是"站在岸边探身去抢鱼"。
   滩面只到水面下 30cs，不盖住鱼的泳层（pondBounds.t 在水面下 52cs） */
function drawNearBank(){
  const cs=L.cs, wy=L.waterY, feetY=L.catFeetY;
  const rx=W*.470;                    /* 岸沿在水里的收口 */
  const topL=feetY-9*cs, topR=wy+4*cs;  /* 滩面左高右低，出画那头更厚 */
  const botL=wy+48*cs, botR=wy+18*cs;
  const topAt=x=>{
    const k=clamp((x+4)/(rx+4),0,1);
    return lerp(topL,topR,k*k*0.55+k*0.45);
  };
  ctx.save();
  ctx.lineJoin="round";

  /* 岸边浅水：沙岸入水那圈水应该比池心亮，缺了这层岸就像漂着的板子 */
  const sg=ctx.createRadialGradient(rx-26*cs,wy+14*cs,0,rx-26*cs,wy+14*cs,104*cs);
  sg.addColorStop(0,"rgba(206,246,234,.34)");
  sg.addColorStop(.5,"rgba(192,236,224,.16)");
  sg.addColorStop(1,"rgba(192,236,224,0)");
  ctx.fillStyle=sg;
  ellipse(ctx,rx-26*cs,wy+14*cs,104*cs,46*cs); ctx.fill();

  /* 岸体：滩面 + 入水收口。沙色往暖里压，和画底那片沙滩同一族，才像同一条岸 */
  ctx.beginPath();
  ctx.moveTo(-4,botL);
  ctx.lineTo(-4,topL);
  ctx.quadraticCurveTo(W*.10,topL+1.2*cs,W*.245,topL+3.4*cs);
  ctx.quadraticCurveTo(W*.365,topL+4.8*cs,rx,topR);
  ctx.quadraticCurveTo(rx+11*cs,wy+22*cs,rx+4*cs,botR);
  ctx.quadraticCurveTo(W*.30,botL-5*cs,-4,botL);
  ctx.closePath();
  const g=ctx.createLinearGradient(0,topL,0,botL);
  g.addColorStop(0,"#EBD3A4");
  g.addColorStop(.30,"#DCBE8C");
  g.addColorStop(.74,"#BC9A6A");
  g.addColorStop(1,"#8E7048");
  ctx.fillStyle=g; ctx.fill();

  /* 岸脚浑沙：岸是"沉"进水里的，不是浮在水上，边界得有一圈化开的沙雾 */
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-4,botL-8*cs);
  ctx.quadraticCurveTo(W*.30,botL-14*cs,rx+3*cs,botR+1*cs);
  ctx.quadraticCurveTo(rx+10*cs,botR+20*cs,W*.28,botL+24*cs);
  ctx.lineTo(-4,botL+24*cs);
  ctx.closePath();
  const ug=ctx.createLinearGradient(0,botL-14*cs,0,botL+24*cs);
  ug.addColorStop(0,"rgba(206,178,132,.62)");
  ug.addColorStop(.42,"rgba(198,170,126,.34)");
  ug.addColorStop(1,"rgba(190,164,122,0)");
  ctx.fillStyle=ug; ctx.fill();
  ctx.restore();

  /* 草皮：岸顶那一条，颜色压深，人才不会把它读成水下的沙 */
  ctx.beginPath();
  ctx.moveTo(-4,topL+1*cs);
  ctx.quadraticCurveTo(W*.10,topL+2.6*cs,W*.245,topL+5*cs);
  ctx.quadraticCurveTo(W*.340,topL+6.6*cs,W*.432,topL+9.2*cs);
  ctx.lineTo(W*.424,topL+15.4*cs);
  ctx.quadraticCurveTo(W*.330,topL+12.4*cs,W*.240,topL+10.6*cs);
  ctx.quadraticCurveTo(W*.10,topL+8.6*cs,-4,topL+7.4*cs);
  ctx.closePath();
  ctx.fillStyle="rgba(147,174,108,.95)"; ctx.fill();
  ctx.fillStyle="rgba(110,138,74,.62)";
  ctx.beginPath();
  ctx.moveTo(-4,topL+5.6*cs);
  ctx.quadraticCurveTo(W*.10,topL+7.2*cs,W*.240,topL+9.2*cs);
  ctx.quadraticCurveTo(W*.330,topL+11*cs,W*.430,topL+13.4*cs);
  ctx.lineTo(W*.428,topL+15.4*cs);
  ctx.quadraticCurveTo(W*.330,topL+12.4*cs,W*.240,topL+10.6*cs);
  ctx.quadraticCurveTo(W*.10,topL+8.6*cs,-4,topL+7.4*cs);
  ctx.closePath(); ctx.fill();

  /* 沙纹：几道横向浅亮弧，破掉平涂色块的塑料感 */
  ctx.strokeStyle="rgba(255,248,226,.34)"; ctx.lineWidth=1.7*cs; ctx.lineCap="round";
  for(const q of [[.02,.14,.55],[.05,.19,.72],[.10,.22,.48],[.34,.20,.62],[.38,.24,.5]]){
    const x0=W*q[0], y0=topL+q[1]*22*cs, ww=W*q[2]*.24;
    ctx.beginPath();
    ctx.moveTo(x0,y0);
    ctx.quadraticCurveTo(x0+ww*.5,y0+2.6*cs,x0+ww,y0-.6*cs);
    ctx.stroke();
  }

  /* 湿沙：从水线往上涮出来的那道深色 */
  ctx.beginPath();
  ctx.moveTo(rx,topR);
  ctx.quadraticCurveTo(rx+11*cs,wy+22*cs,rx+4*cs,botR);
  ctx.lineTo(-4,botL);
  ctx.lineTo(-4,botL-13*cs);
  ctx.quadraticCurveTo(W*.30,botL-19*cs,rx-6*cs,botR-16*cs);
  ctx.quadraticCurveTo(rx+2*cs,wy+16*cs,rx,topR);
  ctx.closePath();
  ctx.fillStyle="rgba(96,120,104,.26)"; ctx.fill();

  /* 岸脚白沫：水在沙上咬出的那一线亮边，两道才读得出"水在动" */
  ctx.beginPath();
  ctx.moveTo(rx+1*cs,topR+1*cs);
  ctx.quadraticCurveTo(rx+10*cs,wy+22*cs,rx+3*cs,botR);
  ctx.quadraticCurveTo(W*.30,botL-4.5*cs,-4,botL-1*cs);
  ctx.lineWidth=2.7*cs; ctx.strokeStyle="rgba(244,254,249,.52)"; ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(rx+2*cs,topR+3*cs);
  ctx.quadraticCurveTo(rx+8*cs,wy+26*cs,rx+1.5*cs,botR+4*cs);
  ctx.quadraticCurveTo(W*.30,botL+1*cs,-4,botL+3*cs);
  ctx.lineWidth=1.3*cs; ctx.strokeStyle="rgba(236,252,246,.30)"; ctx.stroke();

  /* 草丛：三五根短弧成簇。单根长线会像掉在沙上的草棍 */
  const tuft=(bx,by,h,lean,wd)=>{
    ctx.strokeStyle=wd?"rgba(74,102,50,.92)":"rgba(96,126,62,.86)";
    ctx.lineWidth=1.9*cs; ctx.lineCap="round";
    ctx.beginPath();
    for(let i=-1;i<=1;i++){
      const ox=i*2.3*cs, hh=h*(1-Math.abs(i)*.16);
      ctx.moveTo(bx+ox,by);
      ctx.quadraticCurveTo(bx+ox+lean*2.2*cs,by-hh*.64,bx+ox+lean*hh*.40,by-hh);
    }
    ctx.stroke();
  };
  tuft(W*.028,topAt(W*.028)+7*cs,14*cs,-1,1);
  tuft(W*.372,topAt(W*.372)+7.5*cs,16*cs,-1,0);
  tuft(W*.404,topAt(W*.404)+8*cs,11*cs,1,1);
  tuft(W*.438,topAt(W*.438)+8.6*cs,13*cs,-1,0);

  /* 一颗半露的石头压住右端收口，暖灰才跟沙岸一体 */
  ctx.beginPath();
  ellipse(ctx,rx-16*cs,wy+10*cs,10*cs,6.8*cs,-.16);
  ctx.fillStyle="#A2927C"; ctx.fill();
  ctx.beginPath();
  ellipse(ctx,rx-17.5*cs,wy+7.6*cs,7.2*cs,3.8*cs,-.22);
  ctx.fillStyle="rgba(206,196,180,.8)"; ctx.fill();

  ctx.restore();
}

/* ===================== 姜太公：水面上那位钓鱼的 ===================== */
/* 玩法成立的前提在这里：鱼不是自己蹦出水面的，是竿子把它提上来的。
   人坐在滩上靠右，长竿从左肩挑到水面上方，鱼线从竿尖垂到鱼嘴上。
   猫要抢的是"鱼已经被提出水、但还没进鱼篓"的那一下。 */
const ROD={ kickAt:-9, dipAt:-9 };
function rodGeom(){
  const cs=L.cs;
  /* 咬钩：鱼在拽钩，竿先被往下点一下（dip），人才跟着提竿（kick）。
     两段错开才像"人在反应"，同帧一起动会像竿自己在抖 */
  const kd=clamp((Game.t-ROD.dipAt)/.26,0,1);
  const dip=Math.sin(Math.PI*kd)*6*cs;
  const k=clamp((Game.t-ROD.kickAt)/.42,0,1);
  const kick=Math.sin(Math.PI*k)*13*cs;
  return {
    cs:cs,
    /* 人挪到右岸远处的土坡上：坐得比水面高，脚垂到坡沿外。
       x 再往右会贴边、往左会压到鱼出水区，.838 是两边都留量的位置 */
    ax:W*.836, ay:L.waterY-50*cs,
    handX:W*.820, handY:L.waterY-87*cs-kick*.5,
    tipX:W*.556, tipY:L.waterY-181*cs-kick+dip
  };
}

/* 远坡：老翁坐的这块岸台。左前缘做成一道近乎垂直的崖面，
   腿垂在崖外、脚下是水，才读得成"坐在坡沿上钓鱼"；
   坡面一直铺到水线的话，脚落在土上就会变成"站在坡上" */
function drawFarBank(cs){
  const wy=L.waterY;
  const topY=wy-48*cs, edgeX=W*.812;
  /* 和左岸同一套语言：暖沙体 + 双层草皮 + 水线白沫 + 成簇的草。
     远景只做两件事跟近景区分——颜色冷一档、线细一档；黑描边留给 UI 卡片，
     土台上出现一圈墨线，就跟前面的沙洲不是同一个世界了。 */
  const edge="rgba(58,44,28,.26)";
  ctx.save();
  ctx.lineJoin="round";

  /* 土台本体 */
  ctx.beginPath();
  ctx.moveTo(edgeX,wy+3*cs);
  ctx.lineTo(edgeX+7*cs,topY+9*cs);
  ctx.quadraticCurveTo(edgeX+34*cs,topY-1*cs,W+8,topY-9*cs);
  ctx.lineTo(W+8,wy+3*cs);
  ctx.closePath();
  const bg=ctx.createLinearGradient(0,topY-9*cs,0,wy+3*cs);
  bg.addColorStop(0,"#E2CBA0"); bg.addColorStop(.42,"#C9A97C"); bg.addColorStop(1,"#8F744E");
  ctx.fillStyle=bg; ctx.fill();

  /* 崖面压暗一档，腿在前、崖在后才分得开 */
  ctx.beginPath();
  ctx.moveTo(edgeX,wy+3*cs);
  ctx.lineTo(edgeX+7*cs,topY+9*cs);
  ctx.lineTo(edgeX+22*cs,topY+7*cs);
  ctx.lineTo(edgeX+14*cs,wy+3*cs);
  ctx.closePath();
  ctx.fillStyle="rgba(96,74,46,.26)"; ctx.fill();

  /* 土台后面那片草坡：往远处升，颜色比近岸的草皮冷、灰一档（空气透视），
     但不脱出同一族绿，左右两块岸才像同一处水塘的两头 */
  ctx.beginPath();
  ctx.moveTo(edgeX+18*cs,topY+6*cs);
  ctx.quadraticCurveTo(W*.885,topY-30*cs,W+8,topY-46*cs);
  ctx.lineTo(W+8,topY-4*cs);
  ctx.closePath();
  const sg=ctx.createLinearGradient(0,topY-46*cs,0,topY+6*cs);
  sg.addColorStop(0,"#A8B985"); sg.addColorStop(.55,"#93A972"); sg.addColorStop(1,"#7C9460");
  ctx.fillStyle=sg; ctx.fill();

  /* 台面草皮：和左岸一样双色（亮顶 + 压暗的下沿），只是薄一点 */
  ctx.beginPath();
  ctx.moveTo(edgeX+4*cs,topY+9.5*cs);
  ctx.quadraticCurveTo(edgeX+34*cs,topY+0.5*cs,W+8,topY-8.5*cs);
  ctx.lineTo(W+8,topY-1.5*cs);
  ctx.quadraticCurveTo(edgeX+34*cs,topY+7*cs,edgeX+5*cs,topY+16*cs);
  ctx.closePath();
  ctx.fillStyle="rgba(150,174,114,.96)"; ctx.fill();
  ctx.beginPath();
  ctx.moveTo(edgeX+5*cs,topY+12.5*cs);
  ctx.quadraticCurveTo(edgeX+34*cs,topY+4*cs,W+8,topY-5*cs);
  ctx.lineTo(W+8,topY-1.5*cs);
  ctx.quadraticCurveTo(edgeX+34*cs,topY+7*cs,edgeX+5*cs,topY+16*cs);
  ctx.closePath();
  ctx.fillStyle="rgba(108,133,80,.60)"; ctx.fill();

  /* 水线白沫：坡沿也是水边，没这一线土台就像立在玻璃上 */
  ctx.beginPath();
  ctx.moveTo(edgeX-1*cs,wy+3*cs);
  ctx.lineTo(edgeX+6*cs,topY+9*cs);
  ctx.lineWidth=2.2*cs; ctx.strokeStyle="rgba(244,254,249,.44)"; ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(edgeX-1*cs,wy+4.4*cs);
  ctx.quadraticCurveTo(edgeX+20*cs,wy+5.6*cs,W+8,wy+4*cs);
  ctx.lineWidth=1.4*cs; ctx.strokeStyle="rgba(236,252,246,.26)"; ctx.stroke();

  /* 极细的暗边：只用来和背后的草坡/天空分开，不能读成描边 */
  ctx.beginPath();
  ctx.moveTo(edgeX,wy+3*cs);
  ctx.lineTo(edgeX+7*cs,topY+9*cs);
  ctx.quadraticCurveTo(edgeX+34*cs,topY-1*cs,W+8,topY-9*cs);
  ctx.lineWidth=1.3*cs; ctx.strokeStyle=edge; ctx.stroke();

  /* 草：和左岸同一把"三五根弧线成簇"的画法，远景只放三簇、压小 */
  const tuft=(bx,by,h,lean,wd)=>{
    ctx.strokeStyle=wd?"rgba(72,96,46,.80)":"rgba(92,118,58,.74)";
    ctx.lineWidth=1.5*cs; ctx.lineCap="round";
    ctx.beginPath();
    for(let i=-1;i<=1;i++){
      const ox=i*2.0*cs, hh=h*(1-Math.abs(i)*.16);
      ctx.moveTo(bx+ox,by);
      ctx.quadraticCurveTo(bx+ox+lean*2.2*cs,by-hh*.64,bx+ox+lean*hh*.40,by-hh);
    }
    ctx.stroke();
  };
  tuft(W*.845,topY+6*cs,11*cs,-1,1);
  tuft(W*.905,topY+3*cs,10*cs,-1,0);
  tuft(W*.958,topY+0.5*cs,9*cs,-1,1);

  /* 坡沿一颗小石，与左岸那颗同一族灰 */
  ctx.beginPath();
  ellipse(ctx,edgeX+12*cs,topY+13*cs,7.5*cs,5*cs,-.14);
  ctx.fillStyle="#A2927C"; ctx.fill();
  ctx.beginPath();
  ellipse(ctx,edgeX+11.4*cs,topY+11.6*cs,5*cs,2.8*cs,-.2);
  ctx.fillStyle="rgba(206,196,180,.78)"; ctx.fill();

  ctx.restore();
}

function drawFarShore(){
  /* 左岸（猫站）和右坡（老翁）原本像水面上漂着的两块岛：中间空着，谁也不挨着谁。
     补一段"余脉"：从左岸坡脚往右伸出去、从右坡崖脚往左伸过来，中间被水气吞掉——
     两头实、中段化开，读起来是同一片对岸的两端，又不会挡住鱼被提出水面的那一段。 */
  const cs=L.cs, wy=L.waterY;
  const x0=W*.505, x1=W*.848;
  const topAt=t=>lerp(wy+15*cs, wy-13*cs, Math.pow(t,.92)) + Math.sin(t*Math.PI)*11*cs;
  const botAt=t=>topAt(t)+11*cs;
  const N=30;
  ctx.save();
  ctx.lineJoin="round";

  /* 岸体：alpha 沿 x 走 S 形，两端贴住左岸/右坡，中段几乎透明 */
  ctx.beginPath();
  ctx.moveTo(x0,topAt(0));
  for(let i=1;i<=N;i++){ const t=i/N; ctx.lineTo(lerp(x0,x1,t),topAt(t)); }
  for(let i=N;i>=0;i--){ const t=i/N; ctx.lineTo(lerp(x0,x1,t),botAt(t)); }
  ctx.closePath();
  const g=ctx.createLinearGradient(x0,0,x1,0);
  g.addColorStop(0,"rgba(216,193,152,.84)");
  g.addColorStop(.16,"rgba(204,180,142,.58)");
  g.addColorStop(.34,"rgba(198,176,140,.16)");
  g.addColorStop(.50,"rgba(196,175,140,.04)");
  g.addColorStop(.68,"rgba(202,180,144,.16)");
  g.addColorStop(.86,"rgba(210,187,148,.58)");
  g.addColorStop(1,"rgba(222,199,159,.92)");
  ctx.fillStyle=g; ctx.fill();

  /* 草顶：同样两头浓、中间断 —— 远岸不该在画面正中留下一条硬边 */
  ctx.beginPath();
  for(let i=0;i<=N;i++){ const t=i/N, x=lerp(x0,x1,t), y=topAt(t); i?ctx.lineTo(x,y):ctx.moveTo(x,y); }
  const cg=ctx.createLinearGradient(x0,0,x1,0);
  cg.addColorStop(0,"rgba(124,150,88,.80)");
  cg.addColorStop(.22,"rgba(124,150,88,.34)");
  cg.addColorStop(.50,"rgba(124,150,88,.04)");
  cg.addColorStop(.78,"rgba(124,150,88,.34)");
  cg.addColorStop(1,"rgba(124,150,88,.80)");
  ctx.lineWidth=3.2*cs; ctx.strokeStyle=cg; ctx.stroke();

  /* 岸脚湿痕 + 水线，跟着同一套渐变衰减 */
  ctx.beginPath();
  for(let i=0;i<=N;i++){ const t=i/N, x=lerp(x0,x1,t), y=botAt(t)-2*cs; i?ctx.lineTo(x,y):ctx.moveTo(x,y); }
  ctx.lineWidth=4*cs;
  const wg=ctx.createLinearGradient(x0,0,x1,0);
  wg.addColorStop(0,"rgba(88,110,96,.26)"); wg.addColorStop(.34,"rgba(88,110,96,.06)");
  wg.addColorStop(.66,"rgba(88,110,96,.06)"); wg.addColorStop(1,"rgba(88,110,96,.26)");
  ctx.strokeStyle=wg; ctx.stroke();

  ctx.beginPath();
  for(let i=0;i<=N;i++){ const t=i/N, x=lerp(x0,x1,t), y=botAt(t); i?ctx.lineTo(x,y):ctx.moveTo(x,y); }
  ctx.lineWidth=1.8*cs;
  const lg=ctx.createLinearGradient(x0,0,x1,0);
  lg.addColorStop(0,"rgba(244,254,249,.42)"); lg.addColorStop(.34,"rgba(244,254,249,.07)");
  lg.addColorStop(.66,"rgba(244,254,249,.07)"); lg.addColorStop(1,"rgba(244,254,249,.42)");
  ctx.strokeStyle=lg; ctx.stroke();

  ctx.restore();
}

function drawAngler(){
  /* 远的坡上的人：比猫明显小一圈，才读成"远处"；0.50 是配这块坡试出来的比例 */
  const g=rodGeom(), cs=g.cs*.50, ax=g.ax, ay=g.ay, ink=P.ink;
  ctx.save();
  ctx.lineJoin="round"; ctx.lineCap="round";

  drawFarBank(cs);

  /* 影子 */
  ctx.save(); ctx.globalAlpha=.15; ctx.fillStyle="#0C2E33";
  ellipse(ctx,ax+3*cs,ay+7*cs,21*cs,5*cs); ctx.fill(); ctx.restore();

  /* 腿：坐姿的关键是这条折线——大腿从髋往前伸出去，小腿再从膝垂下来。
     之前腿是一根直筒从髋垂到坡面，整个人就站起来了 */
  for(const lg of [{dx:7*cs,dy:-3*cs,c:"#57462C"},{dx:-1*cs,dy:0,c:"#6B5738"}]){
    const hx0=ax+lg.dx, hy0=ay+lg.dy;
    const kx=hx0-25*cs, ky=hy0+3*cs;
    const fx=kx-3*cs, fy=ky+60*cs;
    ctx.beginPath(); ctx.moveTo(hx0,hy0); ctx.lineTo(kx,ky);
    ctx.lineWidth=9.6*cs; ctx.strokeStyle=ink; ctx.stroke();
    ctx.lineWidth=6.4*cs; ctx.strokeStyle=lg.c; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(kx,ky); ctx.lineTo(fx,fy);
    ctx.lineWidth=8.6*cs; ctx.strokeStyle=ink; ctx.stroke();
    ctx.lineWidth=5.6*cs; ctx.strokeStyle=lg.c; ctx.stroke();
    /* 脚掌：朝前一点，搭在坡沿外 */
    ctx.beginPath(); ellipse(ctx,fx-3*cs,fy+2*cs,7.2*cs,4.4*cs,-.12);
    ctx.fillStyle="#EBC69C"; ctx.fill();
    ctx.lineWidth=2*cs; ctx.strokeStyle=ink; ctx.stroke();
  }

  /* 髋：压在腿根上，把接缝盖住，坐姿才落得住 */
  ctx.beginPath(); ellipse(ctx,ax-2*cs,ay-4*cs,22*cs,13*cs,-.05);
  ctx.fillStyle="#6B5738"; ctx.fill();
  ctx.lineWidth=2.4*cs; ctx.strokeStyle=ink; ctx.stroke();

  /* 蓑衣上身 */
  ctx.beginPath();
  ctx.moveTo(ax-18*cs,ay+3*cs);
  ctx.quadraticCurveTo(ax-34*cs,ay-76*cs,ax-19*cs,ay-96*cs);
  ctx.lineTo(ax+15*cs,ay-96*cs);
  ctx.quadraticCurveTo(ax+29*cs,ay-70*cs,ax+22*cs,ay+3*cs);
  ctx.closePath();
  ctx.fillStyle="#9A7C4E"; ctx.fill();
  ctx.lineWidth=2.6*cs; ctx.strokeStyle=ink; ctx.stroke();
  /* 草编竖纹 */
  ctx.save(); ctx.clip();
  ctx.strokeStyle="rgba(88,70,40,.45)"; ctx.lineWidth=1.5*cs;
  for(let i=-3;i<=3;i++){
    const x0=ax+i*8.4*cs;
    ctx.beginPath(); ctx.moveTo(x0,ay-96*cs); ctx.lineTo(x0+5*cs,ay-2*cs); ctx.stroke();
  }
  ctx.restore();

  /* 头 */
  const hx=ax-7*cs, hy=ay-116*cs, hr=17*cs;
  ctx.beginPath(); ctx.arc(hx,hy,hr,0,TAU);
  ctx.fillStyle="#EBC69C"; ctx.fill();
  ctx.lineWidth=2.3*cs; ctx.strokeStyle=ink; ctx.stroke();
  /* 眯着的眼 + 一点笑纹 */
  ctx.beginPath();
  ctx.moveTo(hx-11*cs,hy-1*cs); ctx.quadraticCurveTo(hx-7*cs,hy-4*cs,hx-3*cs,hy-1*cs);
  ctx.lineWidth=2*cs; ctx.strokeStyle=ink; ctx.stroke();
  ctx.beginPath(); ctx.arc(hx-7*cs,hy+6*cs,2*cs,0,TAU); ctx.fillStyle="rgba(226,120,96,.45)"; ctx.fill();

  /* 白胡子：从下巴挂下来，是"姜太公"最好认的一笔 */
  ctx.beginPath();
  ctx.moveTo(hx-13*cs,hy+7*cs);
  ctx.quadraticCurveTo(hx-9*cs,hy+34*cs,hx+2*cs,hy+29*cs);
  ctx.quadraticCurveTo(hx+11*cs,hy+24*cs,hx+9*cs,hy+7*cs);
  ctx.closePath();
  ctx.fillStyle="#F6F1E4"; ctx.fill();
  ctx.lineWidth=1.9*cs; ctx.strokeStyle=ink; ctx.stroke();

  /* 斗笠：檐压在头顶上一点，脸得露出来，不然只剩一片帽子 */
  ctx.beginPath();
  ctx.moveTo(hx-40*cs,hy-17*cs);
  ctx.quadraticCurveTo(hx-23*cs,hy-40*cs,hx+1*cs,hy-50*cs);
  ctx.quadraticCurveTo(hx+24*cs,hy-40*cs,hx+38*cs,hy-17*cs);
  ctx.quadraticCurveTo(hx,hy-8*cs,hx-40*cs,hy-17*cs);
  ctx.closePath();
  ctx.fillStyle="#D2AC6A"; ctx.fill();
  ctx.lineWidth=2.6*cs; ctx.strokeStyle=ink; ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(hx-27*cs,hy-23*cs); ctx.lineTo(hx-2*cs,hy-46*cs);
  ctx.lineWidth=1.4*cs; ctx.strokeStyle="rgba(120,92,44,.45)"; ctx.stroke();

  /* 举竿的手臂 */
  ctx.beginPath();
  ctx.moveTo(ax-8*cs,ay-84*cs);
  ctx.quadraticCurveTo(ax-28*cs,ay-94*cs,g.handX,g.handY);
  ctx.lineWidth=10*cs; ctx.strokeStyle="#8A7048"; ctx.stroke();

  /* 竿：受力的地方微微反弯，竿梢系一小段红绳 */
  const mx=(g.handX+g.tipX)/2, my=(g.handY+g.tipY)/2;
  const cx=mx+11*cs, cy=my-6*cs;
  ctx.beginPath(); ctx.moveTo(g.handX,g.handY);
  ctx.quadraticCurveTo(cx,cy,g.tipX,g.tipY);
  ctx.lineWidth=5.4*cs; ctx.strokeStyle=ink; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(g.handX,g.handY);
  ctx.quadraticCurveTo(cx,cy,g.tipX,g.tipY);
  ctx.lineWidth=3.4*cs; ctx.strokeStyle="#C69A55"; ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(g.tipX-1*cs,g.tipY+3*cs); ctx.lineTo(g.tipX+2*cs,g.tipY+9*cs);
  ctx.lineWidth=2.6*cs; ctx.strokeStyle="#C0503E"; ctx.stroke();
  /* 手 */
  ctx.beginPath(); ctx.arc(g.handX,g.handY,5.6*cs,0,TAU);
  ctx.fillStyle="#EBC69C"; ctx.fill();
  ctx.lineWidth=2*cs; ctx.strokeStyle=ink; ctx.stroke();

  ctx.restore();
}

/* 鱼线：有鱼在空中就连到鱼嘴，没鱼就垂到水面挂个漂。
   画在鱼之后，让线压在鱼身上——"钩住"比"贴在旁边"可信 */
function drawRodLine(target){
  const g=rodGeom(), cs=g.cs;
  const tx=g.tipX, ty=g.tipY+9*cs;
  const jumping=[];
  if(!target&&Game.fish) for(const f of Game.fish){ if(f.state==="jump") jumping.push(f); }

  ctx.save();
  ctx.lineCap="round";
  if(target&&target.x!=null){
    /* 教学用：直接连到指定的一点，不依赖 Game.fish */
    ctx.beginPath();
    ctx.moveTo(tx,ty);
    ctx.quadraticCurveTo((tx+target.x)/2+6*cs,(ty+target.y)/2-3*cs,target.x,target.y);
    ctx.lineWidth=1.7*cs; ctx.strokeStyle="rgba(46,38,28,.62)"; ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(target.x,target.y);
    ctx.quadraticCurveTo(target.x+7*cs,target.y+6*cs,target.x-2*cs,target.y+12*cs);
    ctx.lineWidth=2.6*cs; ctx.strokeStyle="#6E5C46"; ctx.stroke();
    ctx.restore();
    return;
  }
  if(!jumping.length){
    /* 钩沉在水里，不是浮在水面：线从竿尖落到水面，再穿进水下一截，
       末端一只弯钩挂着红饵。鱼来试钩时钩会抖、水面起小圈，
       这就是"咬钩"的前戏——没这一段，鱼会像凭空从水里蹦出来 */
    let sink=0, nib=false;
    if(Game.fish) for(const f of Game.fish){ if(f.state==="swim"&&f.fakeT>0){ sink=5*cs; nib=true; } }
    const bx=g.tipX+11*cs, by=L.waterY-1*cs;
    const wob=Math.sin(Game.t*3.1)*1.2*cs+(nib?Math.sin(Game.t*26)*2.4*cs:0);
    const hx2=bx+wob, hookY=L.waterY+(46+nib*5)*cs+sink;
    /* 水面以上：一根细线 */
    ctx.beginPath();
    ctx.moveTo(tx,ty);
    ctx.quadraticCurveTo((tx+bx)/2-4*cs,(ty+by)/2+8*cs,bx,by);
    ctx.lineWidth=1.5*cs; ctx.strokeStyle="rgba(46,38,28,.55)"; ctx.stroke();
    /* 入水点的小圈：线穿破水面留下的痕，咬钩时圈会变大 */
    const rp=nib?.55:0;
    for(let i=0;i<2;i++){
      ctx.beginPath();
      ellipse(ctx,bx,by+1*cs,(9+i*6+rp*7)*cs,(2.6+i*1.6+rp*2)*cs);
      ctx.lineWidth=1*cs; ctx.strokeStyle="rgba(232,251,246,"+(0.42-i*.14).toFixed(2)+")"; ctx.stroke();
    }
    /* 水面以下：青白色的线，才像隔着水看见的 */
    ctx.beginPath();
    ctx.moveTo(bx,by);
    ctx.quadraticCurveTo(bx+2*cs,(by+hookY)/2,hx2,hookY);
    ctx.lineWidth=1.15*cs; ctx.strokeStyle="rgba(226,250,245,.34)"; ctx.stroke();
    /* 弯钩：水里得看得出这是个钩，小丁点就只能当脏点 */
    ctx.beginPath();
    ctx.moveTo(hx2,hookY);
    ctx.quadraticCurveTo(hx2+9*cs,hookY+8*cs,hx2-2*cs,hookY+15*cs);
    ctx.lineWidth=2.8*cs; ctx.strokeStyle="rgba(244,252,247,.78)"; ctx.stroke();
    /* 钩尖上那团红饵：水下一抹红，鱼咬的就是它 */
    ctx.beginPath(); ellipse(ctx,hx2+4*cs,hookY+10*cs,4.4*cs,3.4*cs,-.35);
    ctx.fillStyle="rgba(219,94,68,.92)"; ctx.fill();
    ctx.lineWidth=1.2*cs; ctx.strokeStyle="rgba(120,42,28,.5)"; ctx.stroke();
    ctx.restore();
    return;
  }
  for(const f of jumping){
    const dir=f.dir||1, ang=f.rot||0;
    /* 嘴的位置要跟着鱼的旋转走：鱼在空中是翻着身子的，
       按固定偏移算，线就会从鱼背上斜穿过去 */
    const hx=f.x+dir*f.r*.92*Math.cos(ang), hy=f.y+dir*f.r*.92*Math.sin(ang);
    const lift=clamp(1-(f.jt-f.riseT)/Math.max(.05,f.airT-f.riseT),0,1);
    ctx.beginPath();
    ctx.moveTo(tx,ty);
    ctx.quadraticCurveTo((tx+hx)/2+6*cs,(ty+hy)/2-3*cs,hx,hy);
    ctx.lineWidth=(1.7-0.5*lift)*cs;
    ctx.strokeStyle="rgba(46,38,28,"+(0.52+0.2*lift).toFixed(2)+")";
    ctx.stroke();
    /* 鱼嘴上的小钩 */
    ctx.beginPath();
    ctx.moveTo(hx,hy);
    ctx.quadraticCurveTo(hx+7*cs*dir,hy+6*cs,hx-2*cs*dir,hy+12*cs);
    ctx.lineWidth=2.6*cs; ctx.strokeStyle="#6E5C46"; ctx.stroke();
  }
  ctx.restore();
}

function drawShadowPaw(x,y,ang,s,alpha){
  ctx.save();
  ctx.translate(x,y); ctx.rotate(ang); ctx.scale(s,s);  ctx.globalAlpha=alpha;
  ctx.fillStyle="#232420";
  ctx.beginPath(); ellipse(ctx,0,0,11,8.6); ctx.fill();
  for(let i=-1;i<=1;i++){
    ctx.beginPath();
    ellipse(ctx,9.5, i*6.2, 3.6, 3.0);
    ctx.fill();
  }
  ctx.restore();
}

function drawShadowLayer(){
  /* 已经改成"猫真的跑过去扑"，这一层预测线/爪影/红圈全部取消。
     保留空函数只是为了让调用点不用改，视觉上不再有任何辅助线。 */
  return;
}

function drawPawTip(x,y,ang){
  const cs=catScale()*.92;
  ctx.save();
  ctx.translate(x,y); ctx.rotate(ang);
  ctx.beginPath(); ellipse(ctx,0,0,11.5*cs,9*cs); ctx.fillStyle=P.orangeL; ctx.fill();
  ctx.lineWidth=3; ctx.strokeStyle=P.ink; ctx.stroke();
  ctx.beginPath(); ellipse(ctx,3*cs,0,4.4*cs,3.4*cs); ctx.fillStyle="rgba(36,28,24,.20)"; ctx.fill();
  ctx.restore();
}

function drawPawLayer(){
  if(RIG.catReady()) return;   /* 位图猫自带伸爪 */
  const p=Game.paw;
  if(p.state==="rest") return;
  const sh=SH();
  let tip={x:p.tip.x,y:p.tip.y};
  /* 高连击爪子发抖 */
  const r=Game.combo>=5?.8:0;
  if(r>=.8){ tip.x+=Math.sin(Game.t*42)*1.7; tip.y+=Math.cos(Game.t*47)*1.7; }
  const mw=(save.catSkin==="muscle"?26:21)*(isPlayMode()?1.25:1);
  const ang=Math.atan2(tip.y-sh.y,tip.x-sh.x);
  const len=Math.hypot(tip.x-sh.x,tip.y-sh.y);
  const bend=-Math.min(46,Math.max(10,len*.14));
  drawArm(sh,tip,mw,P.orangeL,P.ink,bend,true);
  drawPawTip(tip.x,tip.y,ang);
}

function drawComboFish(){
  if(Game.combo<2) return;
  const k=Game.comboPop, cs=L.cs;
  const s=1+Math.sin(clamp(k,0,1)*Math.PI)*.22;
  const x=W*.84, y=L.pondB-40*cs;
  ctx.save();
  ctx.translate(x,y); ctx.scale(s,s);
  ctx.textAlign="center"; ctx.textBaseline="middle";
  ctx.font="900 "+clamp(13*cs,10,17)+"px "+FONT;
  ctx.lineWidth=4; ctx.strokeStyle=P.ink; ctx.lineJoin="round";
  ctx.strokeText("连击",0,-14*cs);
  ctx.fillStyle=P.cream; ctx.fillText("连击",0,-14*cs);
  const fs=clamp(26+Math.min(Game.combo,10)*1.4,20,40);
  ctx.font="900 "+fs+"px "+FONT;
  ctx.lineWidth=7; ctx.strokeStyle=P.ink;
  ctx.strokeText("×"+Game.combo,0,10*cs);
  ctx.fillStyle=Game.combo>=6?P.red:P.gold;
  ctx.fillText("×"+Game.combo,0,10*cs);
  ctx.restore();
}

function drawHint(){
  if(Game.mode!=="play") return;
  let txt="";
  if(Game.hintMsgT>0) txt=Game.hintMsg;
  else if(Game.hintT>0) txt="等姜太公把鱼钓出水面再点";
  if(!txt) return;
  const x=W*.60, y=L.waterY+34*L.cs;
  ctx.save();
  ctx.font="800 "+clamp(13*L.cs,11,16)+"px "+FONT;
  ctx.textAlign="center"; ctx.textBaseline="middle";
  const w=ctx.measureText(txt).width+34;
  ctx.fillStyle="rgba(20,32,30,.90)";
  rr(ctx,x-w/2,y-17,w,34,17); ctx.fill();
  ctx.lineWidth=2; ctx.strokeStyle="rgba(247,235,214,.25)"; ctx.stroke();
  ctx.fillStyle=P.cream; ctx.fillText(txt,x,y+1);
  ctx.restore();
}

function drawParticles(){
  for(const p of particles){
    ctx.save();
    ctx.globalAlpha=clamp(p.life,0,1);
    ctx.fillStyle=p.col;
    if(p.star){
      ctx.translate(p.x,p.y); ctx.rotate(p.life*4);
      const s=p.r*(1.4-p.life*.4);
      ctx.beginPath();
      for(let i=0;i<4;i++){ const a=i*Math.PI/2; ctx.lineTo(Math.cos(a)*s,Math.sin(a)*s); }
      ctx.closePath(); ctx.fill();
    }else{
      ctx.beginPath(); ctx.arc(p.x,p.y,p.r*p.life,0,TAU); ctx.fill();
    }
    ctx.restore();
  }
}

function drawFloaters(){
  for(const f of floaters){
    ctx.save();
    ctx.globalAlpha=clamp(f.life*1.4,0,1);
    const s=1+(1-f.life)*.16;
    ctx.translate(f.x,f.y); ctx.scale(s,s);
    ctx.font="900 "+f.size+"px "+FONT; ctx.textAlign="center"; ctx.textBaseline="middle";
    ctx.lineWidth=5; ctx.strokeStyle=P.cream; ctx.strokeText(f.text,0,0);
    ctx.fillStyle=f.col; ctx.fillText(f.text,0,0);
    ctx.restore();
  }
}

function drawDuelCmp(cv2,count,kind){
  const c2=cv2.getContext("2d"), w=cv2.width, h=cv2.height;
  c2.clearRect(0,0,w,h);
  withCtx(c2,function(){
    c2.save();
    c2.strokeStyle="rgba(36,28,24,.18)"; c2.lineWidth=4; c2.lineCap="round";
    c2.beginPath(); c2.moveTo(12,h-9); c2.lineTo(w-12,h-9); c2.stroke();
    c2.restore();
    const per=3, n=Math.min(count,9), sz=h*.20;
    const dx=w*.30, dy=h*.215;
    for(let i=0;i<n;i++){
      const row=Math.floor(i/per), col=i%per, cnt=Math.min(n-row*per,per);
      const x=w/2+(col-(cnt-1)/2)*dx;
      const y=h-16-row*dy;
      if(kind==="fish") drawFood(x,y,save.foodSkin,sz*.58,0,{});
      else drawBoneIcon(x,y,sz*.86,-.1+col*.1,"rgba(36,28,24,.68)");
    }
    if(count===0){
      c2.save();
      c2.setLineDash([8,7]);
      c2.strokeStyle="rgba(36,28,24,.16)"; c2.lineWidth=2.5;
      c2.beginPath(); c2.roundRect?c2.roundRect(26,h*.30,w-52,h*.46,14):c2.rect(26,h*.30,w-52,h*.46);
      c2.stroke(); c2.setLineDash([]);
      c2.font="800 24px "+FONT; c2.textAlign="center"; c2.textBaseline="middle";
      c2.fillStyle="rgba(36,28,24,.28)";
      c2.fillText(kind==="fish"?"空":"干净",w/2,h*.53);
      c2.restore();
    }
    if(count>9){
      c2.save();
      c2.font="900 26px "+FONT; c2.textAlign="right"; c2.textBaseline="top";
      c2.fillStyle="rgba(36,28,24,.45)"; c2.fillText("+"+(count-9),w-12,10);
      c2.restore();
    }
  });
}

function withCtx(c,fn){ const old=ctx; ctx=c; try{ fn(); } finally { ctx=old; } }

function spawnSplash(x,y,n=8){
  const N=n||8;
  for(let i=0;i<N;i++){
    const a=-Math.PI/2+rand(-1.15,1.15), sp=rand(70,250)*L.cs;
    particles.push({
      x:x+rand(-9,9)*L.cs, y:y,
      vx:Math.cos(a)*sp, vy:Math.sin(a)*sp,
      r:rand(1.6,3.8)*L.cs, life:1, max:.45+rand(0,.35),
      col:(i%3===0)?"#F7EBD6":"#CDEBE4"
    });
  }
  spawnRipple(x,y,9*L.cs);
}

function spawnRipple(x,y,r){
  Game.ripples=Game.ripples||[];
  Game.ripples.push({x,y,r:r||16,t:0});
}

function lerpPt(a,b,t){ return {x:lerp(a.x,b.x,t),y:lerp(a.y,b.y,t)}; }

/* ---------- 玩法逻辑 ---------- */

function levelCfg(lv){
  const fishN = lv<=2?8 : lv<=4?7 : lv<=6?7 : lv<=9?6 : lv<=12?6 : 5;
  const itv   = lv<=2?.90 : lv<=4?1.00 : lv<=6?1.08 : lv<=9?1.18 : lv<=12?1.28 : 1.38;
  const airT  = lv<=2?.80 : lv<=4?.70 : lv<=6?.62 : lv<=9?.56 : lv<=12?.50 : .46;
  const lockP = lv<=2?.17 : lv<=4?.28 : lv<=6?.42 : lv<=9?.54 : lv<=12?.64 : .74;
  const pawSp = lv<=2?.82 : lv<=4?.72 : lv<=6?.62 : lv<=9?.56 : lv<=12?.50 : .46;
  // 目标条数 / 初始秒数 / 猫每抢走一条扣几秒
  const target  = lv<=3?6 : lv<=6?7 : lv<=9?8 : lv<=12?9 : 10;
  const time    = lv<=6?40 : lv<=9?42 : lv<=12?44 : 46;
  const penalty = lv<=3?3 : lv<=6?4 : lv<=9?4 : lv<=12?5 : 6;
  return {fishN,itv,airT,lockP,pawSp,target,time,penalty,
    fakeP:lv>=5?.30:0, doubleP:lv>=7?.40:0, feintP:lv>=10?.32:0};
}

/* ---------- 12 关的章节与关卡名：给「下一关预告」和开局横幅用 ---------- */
const CHAPTERS=[
  {name:"浅滩", mark:"1-3",   desc:"先认识水面和绿环"},
  {name:"急流", mark:"4-6",   desc:"鱼更快，还会假跳出"},
  {name:"漩涡", mark:"7-9",   desc:"两条鱼前后脚出水"},
  {name:"猫窝", mark:"10-12", desc:"猫开始虚晃一爪"}
];
const LEVEL_META=[
  {name:"试水",     tag:"点中第一条跳出来的鱼"},
  {name:"顺流",     tag:"绿环缩完之前出手"},
  {name:"浪头",     tag:"水里的鱼点不得"},
  {name:"抢食",     tag:"鱼游得更快了"},
  {name:"假动作",   tag:"水面响了，鱼没出来"},
  {name:"猫上桌",   tag:"猫爪开始抢鱼"},
  {name:"双鱼出水", tag:"两条鱼错开 0.2–0.6 秒跳"},
  {name:"夹击",     tag:"先抢先出来的那条"},
  {name:"手忙脚乱", tag:"两条都别放走"},
  {name:"虚晃一爪", tag:"猫爪落空是假动作"},
  {name:"贴身",     tag:"猫抢得更狠了"},
  {name:"决战",     tag:"12 关全押在这一局"}
];
function chapterOf(lv){ return CHAPTERS[clamp(Math.floor((lv-1)/3),0,CHAPTERS.length-1)]; }
function levelMeta(lv){ return LEVEL_META[clamp(lv-1,0,LEVEL_META.length-1)]; }

/* 鱼种：0 蓝鳞(常见) 1 青鳞 2 粉鳞 3 金鳞(稀有)
   band = 在"水面→塘底"之间的深度区间，鱼群自然分层，不是一锅粥 */
const FISH_SP=[
  {w:44, rk:1.00, vk:1.00, band:[.55,.95], bone:0},
  {w:28, rk:0.94, vk:1.12, band:[.38,.72], bone:0},
  {w:20, rk:1.06, vk:0.90, band:[.26,.58], bone:0},
  {w:8,  rk:0.86, vk:1.26, band:[.20,.42], bone:1}
];
function pickSp(){
  let sum=0; for(const q of FISH_SP) sum+=q.w;
  let v=Math.random()*sum;
  for(let i=0;i<FISH_SP.length;i++){ v-=FISH_SP[i].w; if(v<=0) return i; }
  return 0;
}

function newFish(){
  const b=pondBounds();
  const sp=pickSp(), S2=FISH_SP[sp];
  const f={
    sp:sp, band:S2.band,
    x:rand(b.l,b.r), y:rand(b.t,b.b),
    vx:(chance(.5)?1:-1)*rand(36,78)*S2.vk, vy:rand(-12,12),
    r:L.foodR*rand(.86,1.12)*S2.rk, rot:0, dir:1, seed:rand(0,9),
    state:"swim", jt:0, airT:0, riseT:0, pawT:0, locked:false, feint:false,
    splashed:false, scared:0, fakeT:0, pendingJump:0,
    x0:0, y0:0, dx:0, lane:null,
    flyT:0, flyDur:.5, from:null, to:null, spin:0, gold:false
  };
  /* 落点避开同伴：两条鱼叠在一起看着就像"画面糊成一团" */
  const sp0=Game.fish||[];
  for(let t=0;t<16;t++){
    const x=rand(b.l,b.r), y=lerp(b.t,b.b,rand(S2.band[0],S2.band[1]));
    let ok=true;
    for(let i=0;i<sp0.length;i++){
      const o=sp0[i]; if(!o) continue;
      if(Math.hypot(o.x-x,(o.y-y)*1.7)<(o.r+f.r)*1.30){ ok=false; break; }
    }
    f.x=x; f.y=y;
    if(ok) break;
  }
  return f;
}

function updateSwim(f,d){
  const b=pondBounds();
  f.scared=Math.max(0,f.scared-d);
  const sp=f.scared>0?2.1:1;
  f.x+=f.vx*sp*d*L.cs;
  f.y+=(Math.sin(Game.t*1.7+f.seed*2)*12+f.vy*.35)*d*L.cs;
  if(f.x<b.l){f.x=b.l;f.vx=Math.abs(f.vx);}
  if(f.x>b.r){f.x=b.r;f.vx=-Math.abs(f.vx);}
  if(f.y<b.t){f.y=b.t;f.vy=Math.abs(f.vy);}
  if(f.y>b.b){f.y=b.b;f.vy=-Math.abs(f.vy);}
  /* 各鱼种待在自己的水层，不会全挤到一条线上 */
  if(f.band){
    const yl=lerp(b.t,b.b,f.band[0]), yh=lerp(b.t,b.b,f.band[1]);
    if(f.y<yl){f.y=yl;f.vy=Math.abs(f.vy);}
    else if(f.y>yh){f.y=yh;f.vy=-Math.abs(f.vy);}
  }
  f.dir=f.vx>0?-1:1;
  f.rot=Math.sin(Game.t*2.2+f.seed)*.10;
}

function startJump(f){
  f.state="jump"; f.jt=0; f.tugT=0;
  /* 咬钩 → 提竿，两拍：钩先被拽下去（dip+bite），0.09 秒后老翁挑竿（kick+reel）。
     鱼是这一挑给提上来的，不是自己弹起来的 */
  ROD.dipAt=Game.t;
  ROD.kickAt=Game.t+.09;
  Sfx.bite(); Sfx.reel();
  f.x0=f.x; f.y0=f.y;
  const duo=f.lane!=null;
  if(duo) f.x=W*f.lane+rand(-.015,.015)*W;
  else if(f.x<W*.50) f.x=rand(W*.55,W*.64);
  /* 出水点往右别越过钓鱼老头：鱼压在他身上会把人埋掉 */
  if(f.x>W*.720) f.x=W*.720;
  f.dx=duo?rand(-22,24)*L.cs:rand(-34,58)*L.cs;
  if(f.x+f.dx>W*.725) f.dx=-Math.abs(f.dx);
  if(f.x+f.dx<W*.46) f.dx=Math.abs(f.dx);
  f.airT=Game.airT*rand(.95,1.06);
  if(f.lane!=null) f.airT=Math.max(f.airT,.64);   /* 双鱼：留够 0.64 秒反应窗 */
  /* 拉出水面的那一段给足 0.18 倍：太快就像鱼自己蹦上来的 */
  f.riseT=f.airT*.18;
  f.splashed=false; f.gold=false;
  f.locked=chance(Game.lockP);
  f.feint=false; f.pawT=0;
  if(f.locked){
    f.pawT=f.airT*(Game.pawSp+rand(-.05,.05));
    if(f.pawT<f.riseT+.15) f.pawT=f.riseT+.15;
    if(f.pawT>f.airT-.10) f.pawT=f.airT-.10;
    if(Game.feintP>0&&chance(Game.feintP)) f.feint=true;
  }
  f.dir=f.dx>=0?-1:1;
}

function updateJump(f,d){
  f.jt+=d;
  if(f.jt<f.riseT){
    const k=clamp(f.jt/f.riseT,0,1);
    f.x=f.x0+f.dx*.16*k; f.y=lerp(f.y0,L.waterY,k);
    f.rot=lerp(0,-.55,k);
  }else{
    const k=clamp((f.jt-f.riseT)/Math.max(.05,f.airT-f.riseT),0,1);
    f.x=f.x0+f.dx*(.16+.84*k);
    f.y=L.waterY-Math.sin(Math.PI*k)*84*L.cs;
    f.rot=-Math.cos(Math.PI*k)*.5;
    if(!f.splashed){ f.splashed=true; spawnSplash(f.x0+f.dx*.16,L.waterY,9); Sfx.splash(); }
  }
  /* 猫的动作（虚晃／真抢） */
  if(f.locked&&!f.feint&&f.jt>=f.pawT){ catTake(f); return; }
  if(f.feint&&f.jt>=f.pawT){
    f.feint=false; f.locked=false;
    spawnDust(f.x+20,f.y,6); floatText(f.x,f.y-f.r*2,"骗你的","#6E6A66",16);
  }
  if(f.jt>=f.airT) fishFall(f);
}

function scheduleJump(){
  const can=s=>s.state==="swim"&&s.pendingJump<=0&&s.fakeT<=0;
  const n=Game.doubleP>0&&chance(Game.doubleP)?2:1;
  /* 双鱼出水时左右各一个跳点，第二次出手必须换手 */
  const lanes=chance(.5)?[.56,.68]:[.68,.56];
  const baseDelay=rand(0,.05);
  let done=0, realN=0;
  for(const f of Game.fish){
    if(done>=n) break;
    if(!can(f)) continue;
    /* 假跳出：只有涟漪 */
    if(Game.fakeP>0&&chance(Game.fakeP)){
      f.fakeT=rand(.55,.85);
      spawnRipple(f.x,f.y,f.r*1.5);
      Sfx.plop();
      done++; continue;
    }
    /* 关键：第一条先跳，第二条晚 0.20–0.55 秒出水（视觉上 0.2–0.6 秒） */
    if(n>1){
      f.lane=lanes[realN%2];
      f.pendingJump=realN===0?baseDelay:baseDelay+rand(.20,.55);
      realN++;
    }else{
      f.lane=null;
      f.pendingJump=rand(0,.22);
    }
    done++;
  }
  /* 至少保证一条真跳 */
  if(done===0){
    const s=Game.fish.find(x=>x.state==="swim");
    if(s){ s.lane=null; s.pendingJump=.05; }
  }
  Game.jumpTimer=Game.itv*rand(.82,1.22);
}

function updatePaw(dt){
  const p=Game.paw, sh=SH();
  if(p.state==="rest"){ p.tip=Object.assign({},sh); return; }
  p.t+=dt;
  if(p.state==="slap"){
    const k=clamp(p.t/p.dur,0,1);
    const tgt=p.pos||{x:W*.5,y:L.waterY};
    p.tip=lerpPt(sh,{x:tgt.x,y:tgt.y},easeOut(clamp(k/.55,0,1)));
    if(k>.55&&!p.hit){ p.hit=true; spawnSplash(tgt.x,L.waterY,12); Sfx.slam(); Game.shake=Math.max(Game.shake,.28); }
    if(k>=1){ p.state="retract"; p.t=0; p.dur=.18; }
    return;
  }
  if(p.state==="slapback"){
    const k=clamp(p.t/p.dur,0,1);
    const cs=catScale();
    const face={x:L.playCatX+8*cs,y:L.catFeetY-152*cs};
    const from=p.from||{x:L.playCatX+70*cs,y:L.waterY-20*cs};
    p.tip=lerpPt(from,face,easeOut(clamp(k/.5,0,1)));
    if(k>.5&&!p.hit){ p.hit=true; spawnDust(face.x+12*cs,face.y,12); Sfx.slap(); Game.shake=Math.max(Game.shake,.5); }
    if(k>=1){ p.state="retract"; p.t=0; p.dur=.18; }
    return;
  }
  if(p.state==="grip"){
    const k=clamp(p.t/p.dur,0,1);
    const tgt=p.item?{x:p.item.x,y:p.item.y}:mouthPos();
    p.tip=lerpPt(p.from||tgt,tgt,easeOut(k));
    if(k>=1){ p.state="rest"; p.item=null; p.tip=Object.assign({},sh); }
    return;
  }
  /* retract */
  const k=clamp(p.t/p.dur,0,1);
  p.tip=lerpPt(p.tip,sh,easeIn(k));
  if(k>=1){ p.state="rest"; p.item=null; p.tip=Object.assign({},sh); }
}

function onTimeUp(){
  if(Game.mode!=="play") return;
  if(Game.caught>=(Game.target||6)) startPerform();
  else endMatch("time");
}

/* ---------- 扑鱼（视觉层）：看到鱼就冲过去抓 ----------
   只驱动"猫怎么动"，命中判定仍在点击那一刻算完，所以不会改变难度。
   鱼会等猫扑到位（f.hold）才飞向鱼筐，观感上就是"猫抓到 → 鱼进筐"。 */
/* ---------- 猫的巡视：沿水岸走动、停下张望；鱼一冒头就转向它并小跑逼近 ---------- */
function updateCatPatrol(d){
  const P=Game.catPatrol;
  if(!P) return;
  const cs=L.cs, B=catBounds();
  if(!P.x||P.x<=0) P.x=L.playCatX;
  if(Game.mode!=="play"||pounceLive()||Game.introT>0){ P.moving=false; return; }

  /* 有鱼跃出水面：立刻转身面向它，脚下小跑靠过去，蓄势等玩家出手 */
  let jump=null;
  for(let i=0;i<Game.fish.length;i++){
    const f=Game.fish[i];
    if(f&&(f.state==="jump"||f.state==="tug")){ jump=f; break; }
  }
  if(jump){
    P.alert=true; P.t=0;
    P.face=(jump.x>=P.x)?1:-1;
    const want=clamp(jump.x-148*cs,B.l,B.r);
    const dx=want-P.x, lim=104*cs*d;
    if(Math.abs(dx)>2*cs){
      P.x+=Math.sign(dx)*Math.min(Math.abs(dx),lim);
      P.moving=true; P.stride+=d*15;
    }else{
      P.moving=false;
    }
    return;
  }
  P.alert=false;

  /* 平时：走一段、停一段，停下时张望；碰到边界自动掉头 */
  P.t-=d;
  if(P.mode==="walk"){
    P.v=lerp(P.v,44*cs,.10);
    P.x+=P.face*P.v*d;
    P.stride+=d*(8+P.v*.06);
    P.moving=P.v>3;
    if(P.x<=B.l){ P.x=B.l; P.face=1; P.t=Math.min(P.t,.15); }
    if(P.x>=B.r){ P.x=B.r; P.face=-1; P.t=Math.min(P.t,.15); }
    if(P.t<=0){ P.mode="pause"; P.t=rand(.55,1.6); }
  }else{
    P.v=lerp(P.v,0,.18); P.moving=false;
    if(P.t<=0){
      P.mode="walk"; P.t=rand(.9,2.3);
      if(chance(.34)) P.face*=-1;                  /* 走一阵偶尔掉头 */
      if(P.x<B.l+26*cs) P.face=1;
      if(P.x>B.r-26*cs) P.face=-1;
    }
  }
}

function startPounce(f){
  if(Game.mode!=="play"||!f) return null;
  const cs=L.cs, feetY=L.catFeetY, home=catXNow();
  /* 扑出去那一下给它一声：短促的"姆噜"，和咬钩的嗒、提竿的嗖分开，
     三个声音各管一个动作，玩家闭着眼也知道现在是谁在动 */
  CatVoice.play("mrrp",0.62);
  const from=pounceLive()?{x:Game.pounce.x,y:Game.pounce.y}:{x:home,y:feetY};
  /* 站到"嘴刚好碰到鱼"的位置：头像前探一点，鱼就在脸前方，不会糊在胸口。
     猫在哪一侧就从哪一侧扑过去，不会从鱼身上穿过去再回头 */
  const side=(f.x>=from.x)?-1:1;
  const tx=clamp(f.x+side*132*cs,W*0.10,W*0.80);
  const dist=Math.abs(tx-from.x);
  const dash=clamp(dist/1350,0.10,0.26);
  const push=0.09, air=0.26, land=0.10, back=0.30;
  Game.pounce={
    on:true,t:0,pose:"run",
    x:from.x,y:from.y,
    x0:from.x,y0:feetY,
    x1:tx,up:clamp(18*cs,12,26),
    fishX:f.x,fishY:f.y,fish:f,
    rot:0,sx:1,sy:1,hit:false,
    dashT:dash,pushT:push,airT:air,landT:land,backT:back,
    dur:dash+push+air+land+back,
    hitAt:dash+push+air*0.55
  };
  return Game.pounce;
}

function pounceHit(P){
  if(P.hit) return;
  P.hit=true;
  const cs=L.cs, fx=P.fishX, fy=P.fishY, f=P.fish;
  /* 鱼被咬住：结束悬停，从它自己跳出水面那个位置直接射向鱼筐
     （不要改成从猫嘴起飞：猫在空中时嘴的高度每帧都在变，鱼会飘到天上） */
  if(f&&f.state==="fly"){
    f.to=basketPos(); f.flyT=0; f.hold=0; f.arcH=0;
  }
  spawnSpark(fx,fy,P.crit?18:9,P.crit?P.red:P.gold);
  if(P.crit){ floatText(fx,fy-26*cs,"挣脱！+2","#E2543F",23); Sfx.tugWin(); CatVoice.play("meow",0.5); }
  else if(f&&f.sp===3){ floatText(fx,fy-22*cs,"金鳞 +2","#C8892A",22); Sfx.pop(); Sfx.combo(Game.combo); }
  else { floatText(fx,fy-22*cs,"+1","#241C18",22); Sfx.pop(); Sfx.combo(Game.combo); }
  CatVoice.play("huh",0.34);           /* 被你连着抓：猫开始不耐烦 */
  Native.tap(P.crit?"heavy":"medium");
  Game.shake=Math.min(Game.shake+.18,.75);
}

function updatePounce(dt){
  const P=Game.pounce;
  if(!P||!P.on) return;
  if(Game.mode!=="play"){ Game.pounce=null; return; }
  P.t+=dt;
  const cs=L.cs, t=P.t;
  const d1=P.dashT, d2=d1+P.pushT, d3=d2+P.airT, d4=d3+P.landT, d5=d4+P.backT;

  if(t<d1){                                     /* 冲刺：贴地跑过去 */
    const k=easeOut(t/d1);
    P.x=lerp(P.x0,P.x1,k); P.y=P.y0;
    P.pose="run"; P.rot=-.055*k; P.sx=1+.035*Math.sin(t*46); P.sy=1;
    if(chance(dt*30)) spawnDust(P.x-14*cs,P.y,1,"#CDB894");
    return;
  }
  if(t<d2){                                     /* 蹬地蓄力 */
    const k=(t-d1)/P.pushT;
    P.x=P.x1; P.y=P.y0+2*cs*k; P.pose="crouch";
    P.rot=.02; P.sx=1.02; P.sy=1-0.07*k;
    if(chance(dt*40)) spawnDust(P.x-6*cs,P.y,1,"#D8C3A5");
    return;
  }
  if(t<d3){                                     /* 腾空：小跳一步，前爪和嘴一起扑上去 */
    const k=(t-d2)/P.airT;
    const arc=Math.sin(Math.PI*k);
    P.x=P.x1+34*cs*arc;
    P.y=P.y0-P.up*arc;
    P.pose=k<.45?"leap":"reach";
    P.rot=-.10*arc; P.sx=1; P.sy=1+.04*arc;
    if(!P.hit&&k>=.55) pounceHit(P);
    return;
  }
  if(t<d4){                                     /* 落地压一下 */
    const k=(t-d3)/P.landT;
    P.x=P.x1; P.y=P.y0; P.pose="land"; P.rot=0;
    P.sx=1+.05*(1-k); P.sy=1-.09*(1-k);
    if(k<.25&&chance(dt*50)) spawnDust(P.x,P.y,2,"#C6A97F");
    return;
  }
  if(t<d5){                                     /* 跑回原位 */
    const k=easeIn(clamp((t-d4)/P.backT,0,1));
    P.x=lerp(P.x1,P.x0,k); P.y=P.y0;
    P.pose="run"; P.rot=-.04; P.sx=1+.03*Math.sin(t*40); P.sy=1;
    return;
  }
  Game.pounce=null;
}

function updatePlay(d,rt){
  const g=Game;
  /* 开局横幅 1.5 秒：计时与鱼群都先停，先看清本关叫什么 */
  if(g.introT>0){ g.introT=Math.max(0,g.introT-rt); return; }
  /* 本关实际耗时：排行榜的速度维度用它，和局内倒计时同一把尺 */
  g.levelT=(g.levelT||0)+rt;
  if(g.tLeft>0){
    g.tLeft-=rt;
    if(g.tLeft<=0){ g.tLeft=0; updateTimeBar(); onTimeUp(); return; }
    if(g.tLeft<=10){ g.heartT-=rt; if(g.heartT<=0){ g.heartT=.85; Sfx.heart(); } }
    updateTimeBar();
  }
  if(g.mode!=="play") return;
  for(const f of g.fish){
    if(f.state==="fly"||f.state==="drag") continue;
    if(f.pendingJump>0){
      f.pendingJump-=d;
      if(f.pendingJump<=0&&f.state==="swim"){ startJump(f); }
    }
    if(f.fakeT>0) f.fakeT=Math.max(0,f.fakeT-d);
    if(f.state==="swim"&&f.pendingJump<=0&&f.fakeT<=0) updateSwim(f,d);
    else if(f.state==="jump") updateJump(f,d);
    if(g.mode!=="play") return;
  }
  /* 飞出/拖走的动画 */
  for(const f of g.fish){
    if(f.state==="fly"){
      /* 猫还没扑到位：鱼先挂在原地，等爪子碰到才飞向鱼筐 */
      if(f.hold>0){ f.hold=Math.max(0,f.hold-d); continue; }
      f.flyT+=d;
      if(f.flyT>=f.flyDur){
        f.state="swim";
        f.x=rand(W*.14,W*.86); f.y=L.waterY+rand(40,70)*L.cs;
        f.locked=false; f.feint=false; f.jt=0; f.scared=0;
        Sfx.plop(); Game.basketPop=0;
      }
    }else if(f.state==="drag"){
      f.flyT+=d;
      if(f.flyT>=f.flyDur){
        f.state="swim";
        f.x=rand(W*.12,W*.88); f.y=L.waterY+rand(40,70)*L.cs;
        f.locked=false; f.feint=false; f.jt=0; f.scared=0;
        Game.missPop=0;
      }
    }
  }
  const jumping=g.fish.filter(f=>f.state==="jump"||f.state==="tug").length;
  const pending=g.fish.filter(f=>f.pendingJump>0).length;
  const maxJ=g.doubleP>0?2:1;
  if(!g.tug&&jumping+pending<maxJ){
    g.jumpTimer-=d;
    if(g.jumpTimer<=0) scheduleJump();
  }
  updatePaw(d);
  updateCatPatrol(d);
  updatePounce(d);
  if(g.overDelay>0){
    g.overDelay-=rt;
    if(g.overDelay<=0&&g.mode==="play") onTimeUp();
  }
}

function catchFish(f,crit){
  const fx=f.x, fy=f.y;
  f.state="fly"; f.flyT=0; f.flyDur=.52; f.gold=true;
  f.from={x:fx,y:fy}; f.to=basketPos(); f.spin=rand(-1,1)*7;
  Game.caught++; Game.combo+=crit?2:1;
  if(crit) Game.crit++;
  Game.maxCombo=Math.max(Game.maxCombo,Game.combo);
  Game.comboPop=0;
  const rare=(f.sp===3)?FISH_SP[3].bone:0;
  save.bones+=crit?2:1; save.bones+=rare;
  (Game.caughtSp=Game.caughtSp||[]).push(f.sp||0);
  save.totalHits=(save.totalHits||0)+1;
  save.catches=(save.catches||0)+1;
  if(Game.combo>(save.bestCombo||0)) save.bestCombo=Game.combo;
  /* 连击里程碑当场给骨头：让"再抢一条"立刻有回报，而不是等到结算才知道 */
  const mile={5:5,10:8,15:12,20:20,30:30}[Game.combo]||0;
  if(mile>0){ save.bones+=mile; toast("连击 ×"+Game.combo+" · 鱼骨 +"+mile); Sfx.coin(); CatVoice.play(Game.combo>=10?"hiss":"meow",1); }
  Game.shake=Math.min(Game.shake+(crit?.55:.10),.7);
  /* 猫先冲过去，爪子碰到鱼的瞬间才出火花和音效，动作和反馈才对得上 */
  const pn=startPounce(f);
  if(pn){ pn.crit=crit; f.hold=pn.hitAt; }
  if(crit){
    setMood("shock",1.2);
    Game.paw.state="slapback"; Game.paw.t=0; Game.paw.dur=.5; Game.paw.hit=false;
    Game.paw.from={x:fx,y:L.waterY-16};
  }else{
    setMood(Game.combo>=6?"angry":"alert",.8);
    Game.paw.state="slap"; Game.paw.t=0; Game.paw.dur=.32; Game.paw.hit=false;
    Game.paw.pos={x:fx,y:L.waterY};
  }
  if(!pn){
    spawnSpark(fx,fy,crit?18:9,crit?P.red:P.gold);
    Native.tap(crit?"heavy":"medium");
    if(crit){ floatText(fx,fy-f.r*2.4,"挣脱！+2","#E2543F",23); Sfx.tugWin(); }
    else { floatText(fx,fy-f.r*2.1,"+1","#241C18",22); Sfx.pop(); Sfx.combo(Game.combo); }
  }
  updateHUD(); persist();
  if(Game.caught>=(Game.target||6)&&Game.mode==="play"&&Game.overDelay<=0){ Game.overDelay=.55; }
}

function startle(f){
  if(f.scared>0){ Sfx.whiff(); return; }
  f.scared=1.6;
  Sfx.startle(); setMood("alert",.45);
  Native.tap("light");
  spawnSplash(f.x,L.waterY,6);
  floatText(f.x,f.y-f.r*1.7,"跑了！","#BF5227",16);
  if(Game.hintT>0){ Game.hintMsg="水里的鱼不能点，等它跳出来"; Game.hintMsgT=1.6; }
}

function startTug(f){
  f.state="tug"; f.tugT=0;
  Game.tug={f,t:0,dur:.42};
  Sfx.tugStart(); setMood("alert",.6); Game.shake=.22;
  CatVoice.play("huh",0.55);            /* 被抓住尾巴的那种不爽 */
  if(Game.hintT>0){ Game.hintMsg="拔住了！再点一下挣脱"; Game.hintMsgT=1.4; }
}

function resolveTug(win){
  const tg=Game.tug; if(!tg) return;
  Game.tug=null;
  const f=tg.f;
  if(win){ catchFish(f,true); }
  else { catTake(f); }
}

function catTake(f){
  if(f.state==="drag"||f.state==="fly") return;
  const fx=f.x, fy=f.y;
  f.state="drag"; f.flyT=0; f.flyDur=.5;
  f.from={x:fx,y:fy}; f.to=mouthPos(); f.dynTo=true;   /* 猫在动，终点每帧跟着嘴走 */
  startPounce(f);
  Game.catBones++; Game.combo=0; Game.comboPop=0;
  Game.paw.state="grip"; Game.paw.t=0; Game.paw.dur=.5;
  Game.paw.from={x:fx,y:fy}; Game.paw.item=f;
  Sfx.slam(); Sfx.burp(); setMood("smug",1.2);
  CatVoice.play("ha",0.85);            /* 猫抢到鱼：得意地“哈”一声 */
  floatText(fx,fy-f.r*2,"猫吃到了","#E2543F",20);
  Game.shake=Math.max(Game.shake,.4);
  /* 猫每抢走一条，直接扣本关的 penalty 秒 */
  const pen=Game.penalty||0;
  if(pen>0&&Game.mode==="play"){
    Game.tLeft=Math.max(0,Game.tLeft-pen);
    Game.timeFlash=.85;
    floatText(fx+72,fy-f.r*2-10,"-"+pen+" 秒","#E2543F",21);
    updateTimeBar();
    if(Game.tLeft<=0&&Game.overDelay<=0){ Game.overDelay=.5; }
  }
  updateHUD(); persist();
}

function fishFall(f){
  spawnSplash(f.x,L.waterY,7);
  f.state="swim"; f.locked=false; f.feint=false; f.jt=0;
  f.y=L.waterY+rand(30,70); f.vy=rand(8,26);
  f.x=clamp(f.x,W*.10,W*.90);
}

function updateDeco(d){
  const wy=gnd();
  Game.decoTimer=(Game.decoTimer==null?.2:Game.decoTimer)-d;
  if(Game.decoTimer<=0){
    Game.decoTimer=rand(1.1,2.0);
    Game.deco.push({x:W+70, y:rand(wy+40,H-76), r:L.foodR*rand(.9,1.15), ph:rand(0,6), food:save.foodSkin});
  }
  for(let i=Game.deco.length-1;i>=0;i--){
    const it=Game.deco[i]; it.x-=150*L.cs*d;
    if(it.x<-80) Game.deco.splice(i,1);
  }
}

/* ---------- 场景 / UI / 主循环 ---------- */

/* ===================== 对局出入口（DOM 版对应的 startLevel / endMatch 等改写为 Canvas 版） ===================== */
function toast(msg,dur){
  Game.toastText=msg; Game.toastT=dur||1.8;
}
function updateHUD(){ /* HUD 由 Canvas 每帧读取 Game 状态绘制 */ }
function updateTimeBar(){ /* 同上 */ }

function startLevel(lv){
  const c=levelCfg(lv);
  Game.level=lv; Object.assign(Game,c);
  Game.tLeft=c.time; Game.total=c.time; Game.timeFlash=0;
  Game.levelT=0;
  Game.caught=0; Game.caughtSp=[]; Game.catBones=0; Game.combo=0; Game.maxCombo=0; Game.crit=0;
  Game.fish=[]; for(let i=0;i<c.fishN;i++) Game.fish.push(newFish());
  Game.tug=null; Game.jumpTimer=.85; Game.overDelay=0;
  Game.adUsed=false; Game.mercy=false; Game.heartT=1;
  Game.introT=1.5; Game.resGain=0; Game.resFirst=false; Game.resGift=false;
  Game.hintT=(lv<=2)?5.0:0; Game.hintMsg=""; Game.hintMsgT=0;
  Game.paw={state:"rest",t:0,dur:0,item:null,hit:false,tip:{x:0,y:0},pos:null,from:null};
  Game.pounce=null;
  Game.catPatrol={x:L.playCatX,face:1,v:0,t:.6,mode:"pause",stride:0,moving:false,alert:false};
  Game.comboPop=0; Game.missPop=0; Game.basketPop=0; Game.moodTimer=0; Game.overReason="";
  save.plays=(save.plays||0)+1;
  Game.mode="play"; Game.shake=0; Game.timeScale=1; Game.paused=false;
  setMood("cold",0);
  Scene="play";
  persist();
  Portal.start();
  track("lv_start",{lv:lv});
  CatVoice.play("mrrp",0.9);          /* 开局：它仰头跟你打个招呼，像在说"又来抢啊" */
  /* 新机制说明已放进开局横幅，不再额外弹 toast 叠字 */
}

function startPerform(){
  if(Game.mode==="perform"||Game.mode==="clear") return;
  Game.mode="perform"; Game.tug=null;
  Game.perform.t=0; Game.perform.snap=null; Game.perform.shot=false;
  Game.perform.bones=null; Game.perform.burst=false; Game.perform.landed=false;
  Game.perform.rage=(Game.catBones>=3);
  Game.perform.cap="它已经不认识自己了";
  Game.fish=[];
  Game.paw.state="rest"; Game.paw.item=null; Game.paw.t=0;
  setMood(Game.perform.rage?"angry":"shock",0); Game.cat.tongue=0;
  Sfx.musicBox();
  CatVoice.play("huh",0.7);              /* 开始结算：猫不服气地“嗯——” */
  Portal.stop(); Portal.happy(); Portal.midgame();
}

function finishPerform(){
  Game.mode="clear"; Scene="clear";
  const tg=Game.target||6, lv=Game.level;
  let stars=1;
  if(Game.caught>=tg&&Game.catBones<=2) stars=2;
  if(Game.caught>=tg&&Game.catBones===0&&Game.crit>=1) stars=3;
  const prev=save.stars[lv]||0;
  const first=prev===0;
  let gain=10+stars*10;
  if(first) gain+=20;                          /* 首通奖励：让「再打一关」立刻有回报 */
  /* 连击也换鱼骨：每一次精准抢鱼都变成购买力，技巧强的人解锁动作更快 */
  const comboBonus=clamp(Math.floor((Game.maxCombo||0)/2)*3,0,30);
  gain+=comboBonus;
  let gift=false;
  if(lv%3===0&&!(save.chapterGift&&save.chapterGift[lv])){
    save.chapterGift=save.chapterGift||{};
    save.chapterGift[lv]=1;
    gain+=50; gift=true;                       /* 章节宝箱：每 3 关一次 */
  }
  save.bones+=gain;
  save.wins=(save.wins||0)+1;
  save.stars[lv]=Math.max(prev,stars);
  /* 记录本关最快用时（速度榜的原料）：只记更快的那次 */
  const sec=Math.max(1,Math.round(Game.levelT||0));
  save.times=save.times||{};
  if(!save.times[lv]||sec<save.times[lv]) save.times[lv]=sec;
  save.maxLevel=Math.max(save.maxLevel||1,lv+1);
  persist();
  Game.resStars=stars; Game.resGain=gain; Game.resFirst=first; Game.resGift=gift; Game.resCombo=comboBonus;
  Game.resDouble=false; Game.resDoubleAvail=true;   /* 本关的「鱼骨翻倍」还没领 */
  uploadScore();
  rankSubmit();
  track("lv_clear",{lv:lv,star:stars,sec:sec,first:first?1:0,combo:Game.maxCombo||0});
  Native.gcSubmit(save.catches||0);
  Sfx.step();
  CatVoice.play("purr",1);            /* 通关了：它认输，呼噜着蹭你 */
}

/* 结算页的「鱼骨翻倍」：本关奖励再给一份，一关只能领一次。
   广告没出来（error）也照给，宁可多给也别让玩家白看一次。 */
function claimDouble(){
  if(Game.resDouble){ toast("这关已经翻倍过了"); return; }
  if(!Game.resDoubleAvail){ toast("这关没有可翻倍的奖励"); return; }
  Sfx.step();
  showRewarded(function(state){
    if(state==="skip"){ toast("看完整条才给翻倍"); return; }
    const add=Math.max(10,(Game.resGain||0)|0);
    save.bones+=add; save.doubleCnt=(save.doubleCnt||0)+1;
    Game.resDouble=true; Game.resDoubleAvail=false;
    persist(); cloudSaveSoon(); uploadScore();
    track("double_bones",{lv:Game.level||1,add:add,ad:state});
    toast(state==="error"?"广告没出来，这次直接翻倍 · +"+add+" 鱼骨":"鱼骨翻倍 · +"+add);
  });
}
/* 每日签到：连续天数越多给得越多，第 7 天一次给 100。
   只认本机日期，防重复靠 save.dailyDay；跨天回来才给。 */
function dayKey(ts){
  const d=new Date(ts);
  return d.getFullYear()+"-"+(d.getMonth()+1)+"-"+d.getDate();
}
function dailyGift(){
  const t=dayKey(Date.now());
  if(save.dailyDay===t) return 0;
  const yk=dayKey(Date.now()-86400000);
  const streak=(save.dailyDay===yk)?clamp((save.dailyStreak||1)+1,1,7):1;
  const gain=(streak>=7)?100:(30+(streak-1)*5);
  save.dailyDay=t; save.dailyStreak=streak; save.bones+=gain;
  persist(); cloudSaveSoon();
  track("daily_gift",{streak:streak,gain:gain});
  return gain;
}

function endMatch(reason){if(Game.mode!=="play") return;  Game.mode="over"; Game.overReason=reason; Game.tug=null;
  Scene="over";
  Native.gcSubmit(save.catches||0);
  uploadScoreSoon();                   /* 没通关也要在好友榜留个位，不然好友永远看不到你 */
  track("lv_fail",{lv:Game.level||1,reason:String(reason||""),caught:Game.caught||0,combo:save.bestCombo||0});
  Sfx.fail(); setMood("smug",2);
  CatVoice.play("yowl",1);             /* 你没抢够：它拖长音抗议，比单纯嘲笑更有戏 */
  Portal.stop(); Portal.midgame();
}

/* ===================== 存档 ===================== */
/* 本机启动时到底有没有存档：没有就允许云端把它补回来 */
let saveHadLocal=false;
function defaultSave(){
  return { bones:20, catSkin:"orange", foodSkin:"fish", catAct:"",
    uid:"", nick:"", ranked:0,
    avatar:"", avatarPath:"", nickSet:0, authWx:0,
    stars:{}, chapterGift:{}, maxLevel:1, level:1, muted:false, places:0, tut:0,
    owned:{cat:["orange"],fish:["fish"],act:[]},
    times:{}, crownWeek:0, voiceOff:{},
    dailyDay:"", dailyStreak:0, doubleCnt:0,
    plays:0, wins:0, catches:0, bestCombo:0, totalHits:0 };
}
function loadSave(){
  try{
    const raw=WX.getStorageSync("bfmcat_v1");
    saveHadLocal=!!raw;
    save = raw ? (typeof raw==="string"?JSON.parse(raw):raw) : defaultSave();
  }catch(e){ save=defaultSave(); }
  if(!save.stars) save.stars={};
  if(!save.chapterGift) save.chapterGift={};
  if(!save.owned) save.owned={cat:["orange"],fish:["fish"],act:[]};
  if(!save.owned.cat) save.owned.cat=["orange"];
  if(!save.owned.fish) save.owned.fish=["fish"];
  if(!save.owned.act) save.owned.act=[];
  if(!save.times) save.times={};
  if(!save.voiceOff) save.voiceOff={};
  if(!save.crownWeek) save.crownWeek=0;
  if(!save.avatar) save.avatar="";
  if(!save.avatarPath) save.avatarPath="";
  if(!save.nickSet) save.nickSet=0;
  if(!save.authWx) save.authWx=0;   /* 1 = 昵称头像来自微信授权（唯一来源） */
  /* 旧皮肤已下架：统一迁移到唯一外观，避免出现不存在的 id */
  if(save.catSkin!=="orange") save.catSkin="orange";
  if(save.foodSkin!=="fish") save.foodSkin="fish";
  save.owned.cat=["orange"];
  save.owned.fish=["fish"];
  save.maxLevel=Math.max(1,save.maxLevel||1);
}
function persistLocal(){
  try{ WX.setStorageSync("bfmcat_v1", JSON.stringify(save)); }catch(e){}
}
function persist(){
  persistLocal();
  cloudSaveSoon();
}

/* ===================== 云端存档（换手机 / 清缓存续档） ===================== */
/* 这里全程不碰 openid。理由：云开发集合权限设成「仅创建者可读写」后，
   客户端 get() 只会返回自己创建的记录，add 时云端自动补 _openid。
   所以同一微信账号换设备、清缓存，拉回来的天然就是自己那一行，
   不同账号天然隔离，不需要把 openid 传到前端。 */
const SAVE_DB_COL="saves";
let cloudDocId="", cloudSaveT=0, cloudSaving=false, cloudRetry=0;
/* 存档集合没建好时同样进冷却，别每次启动都去撞一次 */
let saveDbDead=0;
function saveDbUsable(){ return Date.now()-(saveDbDead||0)>10*60*1000; }
function saveDbMark(e){
  const raw=String((e&&(e.errMsg||e.message))||e||"");
  if(/collection|not exist|not found|-502005|PERMISSION_DENIED|-502003/i.test(raw)) saveDbDead=Date.now();
}

/* 进度打分：关卡优先，其次总星数。用来判断云端和本地谁更该保留 */
function progressOf(s){
  if(!s) return 0;
  let star=0; const st=s.stars||{};
  for(const k in st) star+=(st[k]||0);
  return (s.maxLevel||1)*1000+star;
}
function cloudSavePull(cb){
  const d=cloudDb();
  if(!d||!saveDbUsable()){ if(cb) cb(false); return; }
  try{
    d.collection(SAVE_DB_COL).limit(1).get({
      success:function(res){
        const row=(res&&res.data&&res.data[0])||null;
        if(!row||!row.data){ if(cb) cb(false); return; }
        cloudDocId=row._id||"";
        let remote=null;
        try{ remote=typeof row.data==="string"?JSON.parse(row.data):row.data; }catch(e){}
        if(!remote||typeof remote!=="object"){ if(cb) cb(false); return; }
        /* 以前是"要么全用云端、要么全保本地"，跨设备时会把另一台机器上多打的
           关卡和鱼干直接丢掉。现在逐关合并：星取大、用时取小、鱼干只增、
           关卡取远，身份（昵称头像）只认授权的那个。这样两台设备越玩越齐。 */
        const before=JSON.stringify(save);
        const take=!saveHadLocal || progressOf(remote)>0;
        if(!take){ if(cb) cb(false); return; }
        save=mergeSave(save,remote);
        persistLocal();
        if(cb) cb(JSON.stringify(save)!==before);
      },
      fail:function(e){ saveDbMark(e); if(cb) cb(false); }
    });
  }catch(e){ if(cb) cb(false); }
}

/* 本地与云端存档合并：所有"只会变好"的字段按最优取，身份按授权来源取 */
function mergeSave(local,remote){
  const out=Object.assign({},local||{});
  const A=local||{}, B=remote||{};
  const numMax=function(a,b){ return Math.max(+a||0,+b||0) };
  if(!out.uid) out.uid=B.uid||"";
  out.maxLevel=Math.max(1,numMax(A.maxLevel,B.maxLevel));
  out.bones=numMax(A.bones,B.bones);                     /* 鱼干只增不减 */
  out.places=Math.max(numMax(A.places,B.places), (out.maxLevel||1)-1);
  out.plays=numMax(A.plays,B.plays);
  out.wins=numMax(A.wins,B.wins);
  out.catches=numMax(A.catches,B.catches);
  out.bestCombo=numMax(A.bestCombo,B.bestCombo);
  out.totalHits=numMax(A.totalHits,B.totalHits);
  out.crownWeek=numMax(A.crownWeek,B.crownWeek);
  out.stars=Object.assign({},B.stars||{},A.stars||{});
  for(const k in (B.stars||{})) out.stars[k]=numMax((A.stars||{})[k],B.stars[k]);
  out.times={};
  const ts=Object.assign({},B.times||{},A.times||{});
  for(const k in ts) out.times[k]=+ts[k]||0;
  for(const k in (B.times||{})){
    const a=+(A.times||{})[k]||0, b=+B.times[k]||0;
    out.times[k]=(a&&b)?Math.min(a,b):(a||b);            /* 单关最快用时取小 */
  }
  /* 章节奖励 / 已购 / 静音偏好取并集，别因为换设备丢掉买过的东西 */
  out.chapterGift=Object.assign({},A.chapterGift||{});
  for(const k in (B.chapterGift||{})) out.chapterGift[k]=out.chapterGift[k]||B.chapterGift[k];
  out.voiceOff=Object.assign({},A.voiceOff||{});
  for(const k in (B.voiceOff||{})) out.voiceOff[k]=out.voiceOff[k]||B.voiceOff[k];
  const own=function(a,b){
    const r={};
    for(const t in (a||{})) r[t]=(a[t]||[]).slice();
    for(const t in (b||{})){
      r[t]=r[t]||[];
      for(const id of (b[t]||[])) if(r[t].indexOf(id)<0) r[t].push(id);
    }
    return r;
  };
  out.owned=own(A.owned,B.owned);
  /* 昵称头像：只有"来自微信授权"的那份能覆盖，手输的旧昵称不许顶掉授权资料 */
  if(B.authWx && !A.authWx){ out.nick=B.nick||A.nick||""; out.avatar=B.avatar||""; out.authWx=1; }
  if(!out.nick) out.nick=B.nick||"";
  if(!out.avatar) out.avatar=B.avatar||"";
  if(A.nickSet||B.nickSet) out.nickSet=1;
  return out;
}

/* 云端要存的这份"可查询快照"：不光存一整坨 JSON，关键字段单列出来，
   后台数据面板能直接看人数/关卡分布，不用写脚本解 JSON */
function cloudSaveBody(){
  const rec=saveRecText();
  const st=save.stars||{}, tm=save.times||{};
  const progress=[];
  for(let n=1;n<=LEVEL_N;n++){
    if(st[n]) progress.push([n, st[n]||0, tm[n]||0]);
  }
  return { data:JSON.stringify(save), at:Date.now(),
    lv:save.maxLevel||1, star:rec.starSum, uid:save.uid||"",
    nick:save.nick||"", avatar:save.avatar||"", auth:save.authWx?1:0,
    plays:rec.plays, wins:rec.wins, catches:rec.catches, combo:rec.combo,
    done:rec.done, timeSum:rec.timeSum, progress:progress };
}
function cloudSaveSoon(){
  if(!IS_WECHAT||!RANK_CFG.env) return;
  if(cloudSaveT) return;                 /* 4 秒内的多次 persist 合并成一次云写 */
  cloudSaveT=setTimeout(function(){ cloudSaveT=0; cloudSavePush(); },4000);
}
function cloudSavePush(){
  if(cloudSaving) return;
  const d=cloudDb();
  if(!d||!saveDbUsable()) return;
  cloudSaving=true;
  const body=cloudSaveBody();
  const done=function(){ cloudSaving=false; cloudRetry=0; };
  const bad=function(e){
    saveDbMark(e); cloudDocId=""; cloudSaving=false;
    /* 弱网下写失败很常见，别把这一关的成绩就扔了：退避重试两次再放弃 */
    if(cloudRetry<2 && saveDbUsable()){
      cloudRetry++;
      setTimeout(function(){ cloudSavePush(); }, 6000*cloudRetry);
    }
  };
  try{
    if(cloudDocId){
      d.collection(SAVE_DB_COL).doc(cloudDocId).update({ data:body,
        success:function(){ done(); },
        fail:bad });
    }else{
      d.collection(SAVE_DB_COL).add({ data:body,
        success:function(r){ cloudDocId=(r&&r._id)||""; done(); },
        fail:bad });
    }
  }catch(e){ done(); }
}
function starSumOf(s){
  let n=0; const st=(s&&s.stars)||{};
  for(const k in st) n+=(st[k]||0);
  return n;
}

function saveRecText(){
  const st=save.stars||{}, tm=save.times||{};
  let done=0,starSum=0,timeSum=0,timed=0;
  for(let n=1;n<=LEVEL_N;n++){
    if(st[n]>0){ done++; starSum+=st[n]; if(tm[n]>0){ timeSum+=tm[n]; timed++; } }
  }
  return { done:done, starSum:starSum, timeSum:timeSum, timed:timed,
    avgSec:timed?Math.round(timeSum/timed):0,
    catches:save.catches||0, combo:save.bestCombo||0,
    plays:save.plays||0, wins:save.wins||0 };
}

/* 秒 → 3:24 */
function fmtSec(s){
  s=Math.max(0,Math.round(s||0));
  const m=Math.floor(s/60), r=s%60;
  return m+":"+(r<10?"0":"")+r;
}

/* ===================== 平台能力（排行榜 / 激励视频 / 分享） ===================== */
/* 微信流量主激励视频：adunit-895fb314628131c2
   抖音 / 支付宝的广告位 ID 与微信不通用，各自申请后填到对应分支 */
const AD_UNIT_ID = IS_WECHAT ? "adunit-895fb314628131c2" : "";

/* 好友榜原料链路的两个可观测状态（好友榜面板的"好友看不到你"提示靠它们判断）：
   frSelfKv  = 开放数据域读到的自己托管数据条数，-1 未知 / 0 没写进去 / n 已写 n 项
   upScoreState = 主域写托管数据的结果，unknown / ok / fail */
let frSelfKv = -1;
let upScoreState = "unknown";

function uploadScore(retried){
  if(!WX.setUserCloudStorage) return;
  const r=saveRecText();
  const now=Math.floor(Date.now()/1000);
  /* best=星星数（好友榜主排序），time=累计最快用时秒数，meta=昵称/关卡/鱼/头像。
     头像这里以前只放内置预设，预设取消之后永远写空串，好友那头就只能看到首字，
     所以改成照 avatarValue 的规则直传 https 头像。
     lv 是当前关卡进度：星星涨了但卡在同一关时，好友也能看出你在往前走。 */
  const kv=[
    { key:"best", value:JSON.stringify({ wxgame:{ score:r.starSum, update_time:now } }) },
    { key:"time", value:JSON.stringify({ wxgame:{ score:r.timeSum, update_time:now } }) },
    { key:"meta", value:JSON.stringify({ nick:save.nick||"", done:r.done, lv:ownLevel(), combo:r.combo, fish:r.catches,
        av:avatarValue(save.avatar) }) }
  ];
  /* 写失败以前完全静默：好友那边永远看不到你，自己这边也拿不到任何线索。
     失败补一次：托管数据是好友榜唯一的原料，一次抖动就整局白打。 */
  WX.setUserCloudStorage({ KVDataList:kv,
    success:function(){ upScoreState="ok"; frSelfKv=kv.length; },
    fail:function(e){
    upScoreState="fail";
    errLog("托管数据写入失败："+String((e&&(e.errMsg||e.message))||""));
    if(!retried) setTimeout(function(){ uploadScore(true); },3000);
  } });
}

/* 当前关卡进度（1..LEVEL_N）：榜单和托管数据都用它，别再各算一套 */
function ownLevel(){
  return clamp((save.maxLevel||1)|0,1,LEVEL_N);
}

/* 托管数据是好友榜唯一的原料：以前按 15 秒节流写，刚打完的一局要等十几秒
   好友才看得到，看起来就像"没同步"。现在改成成绩一变就写，只留 2 秒最小间隔
   压住接口频率，并且间隔内来新请求会排队补写，最后一次一定落库。 */
const UP_MIN_GAP=2000;
let upScoreAt=0, upScorePendT=0;
function flushScoreUpload(){ upScoreAt=Date.now(); uploadScore(); }
function uploadScoreSoon(){
  const gap=Date.now()-(upScoreAt||0);
  if(gap>=UP_MIN_GAP){ flushScoreUpload(); return; }
  if(upScorePendT) return;                 /* 已经在排队，别叠一堆定时器 */
  upScorePendT=setTimeout(function(){
    upScorePendT=0;
    flushScoreUpload();
  },UP_MIN_GAP-gap+16);
}

function shareScore(){
  const r=saveRecText();
  const title="我在《不许抢我的鱼》抢到 "+r.catches+" 条鱼，★"+r.starSum+"，来比比？";
  /* 带上关卡号：好友从卡片点回来能直接落到我这一关，比回首页再找一遍顺手得多 */
  const q="from=share&lv="+clamp(save.maxLevel||1,1,LEVEL_N);
  if(WX.shareAppMessage){ WX.shareAppMessage({ title:title, query:q }); track("share",{lv:save.maxLevel||1}); }
  else toast("用右上角菜单分享");
}

/* ===================== 网页游戏平台（CrazyGames / itch.io） ===================== */
/* 只有 portal 版 index.html 会设 window.__BFM_PORTAL__；SDK 任何方法缺失都静默跳过，
   SDK 没加载、被广告拦截插件干掉时，游戏照常能玩（续时降级成直接给）。 */
const Portal = (function(){
  let ready=false, inAd=false, lastMid=0, playing=false;
  function sdkRoot(){ try{ return (typeof window!=="undefined" && window.CrazyGames && window.CrazyGames.SDK)||null; }catch(e){ return null; } }
  function G(){ const s=sdkRoot(); return (s&&s.game)||null; }
  function A(){ const s=sdkRoot(); return (s&&s.ad)||null; }

  function boot(){
    if(PLATFORM!=="web"||typeof window==="undefined") return;
    if(!window.__BFM_PORTAL__) return;
    const s=sdkRoot(); if(!s) return;
    try{ if(G()&&G().loadingStart) G().loadingStart(); }catch(e){}
    let p=null;
    try{ p=s.init&&s.init(); }catch(e){}
    const done=function(){
      ready=true;
      try{ if(G()&&G().loadingStop) G().loadingStop(); }catch(e){}
      try{ var d=document.getElementById("load"); if(d&&d.parentNode) d.parentNode.removeChild(d); }catch(e){}
      syncMute();
    };
    if(p&&p.then) p.then(done).catch(function(){ ready=true; });
    else setTimeout(done,60);
  }
  function syncMute(){
    try{
      const st=G()&&G().settings;
      if(st&&st.muteAudio===true&&!save.muted){ save.muted=true; persist(); Sfx.setMuted(true); }
    }catch(e){}
  }
  function gameplayStart(){ if(playing) return; playing=true; syncMute(); try{ if(G()&&G().gameplayStart) G().gameplayStart(); }catch(e){} }
  function gameplayStop(){ if(!playing) return; playing=false; try{ if(G()&&G().gameplayStop) G().gameplayStop(); }catch(e){} }
  function happy(){ try{ if(G()&&G().happytime) G().happytime(); }catch(e){} }
  function midgame(){
    if(!ready) return;
    const a=A(); if(!a||!a.requestAd) return;
    const now=Date.now();
    if(now-lastMid<120000) return;   /* 两分钟内只插一次，别把玩家烦走 */
    lastMid=now;
    try{ a.requestAd("midgame",{adStarted:function(){},adFinished:function(){},adError:function(){}}); }catch(e){}
  }
  function canReward(){ if(!ready) return false; const a=A(); return !!(a&&a.requestAd); }
  function rewarded(cb){
    const a=A();
    if(!ready||!a||!a.requestAd||inAd){ cb(true); return; }  /* 没广告可看就当白送，别卡住玩家 */
    inAd=true;
    let done=false;
    const fin=function(ok){ if(done) return; done=true; inAd=false; cb(ok); };
    try{
      a.requestAd("rewarded",{
        adStarted:function(){},
        adFinished:function(){ fin(true); },
        adError:function(){ fin(true); }
      });
    }catch(e){ fin(true); }
  }
  return { boot:boot, start:gameplayStart, stop:gameplayStop, happy:happy, midgame:midgame, canReward:canReward, rewarded:rewarded };
})();

/* 激励视频：全程复用同一个实例（微信官方要求提前创建、别重复 create），
   提前 load 预载，show 失败再 load + show 重试一次。
   回调状态：ended=看完 / skip=中途关掉 / error=广告拉不到 / fallback=没配广告位 */
let rewardAd=null, rewardCb=null;

function initRewardAd(){
  if(!AD_UNIT_ID||!WX.createRewardedVideoAd) return null;
  if(rewardAd) return rewardAd;
  try{ rewardAd=WX.createRewardedVideoAd({ adUnitId:AD_UNIT_ID }); }catch(e){ rewardAd=null; }
  if(!rewardAd) return null;
  rewardAd.onError(function(err){
    const f=rewardCb; rewardCb=null;
    if(f) f("error");
    console.warn("激励视频 广告加载失败", err);
  });
  rewardAd.onClose(function(res){
    const f=rewardCb; rewardCb=null;
    /* 老基础库 iOS 上 res 可能为空，按“看完”处理 */
    const ended = (!res || res.isEnded===true);
    if(f) f(ended?"ended":"skip");
  });
  preloadRewardAd();
  return rewardAd;
}

function preloadRewardAd(){
  if(!rewardAd||!rewardAd.load) return;
  try{
    const p=rewardAd.load();
    if(p&&p.catch) p.catch(function(){});
  }catch(e){}
}

function showRewarded(cb){
  if(PLATFORM==="web"&&window.__BFM_PORTAL__){ Portal.rewarded(function(ok){ cb(ok?"ended":"skip"); }); return; }
  if(!initRewardAd()){ cb("fallback"); return; }
  rewardCb=function(state){ cb(state); };
  let p=null;
  try{ p=rewardAd.show(); }catch(e){ p=null; }
  if(p&&p.catch){
    p.catch(function(){
      try{
        rewardAd.load().then(function(){ return rewardAd.show(); }).catch(function(err){
          /* 用 warn 不用 error：开发者工具 3.18.2 的 reporter 钩子挂在 console.error 上，
             一旦有 error 上报就会自己递归，把真实问题盖成 "Maximum call stack size exceeded" */
          console.warn("激励视频 广告显示失败", err);
          const f=rewardCb; rewardCb=null;
          if(f) f("error");
        });
      }catch(e2){
        const f=rewardCb; rewardCb=null;
        if(f) f("error");
      }
    });
  }
}

/* ===================== 布局 ===================== */
function layout(){
  /* 大窗口（桌面网页 / 横版 CraZyGames 视口）按比例缩小“逻辑画布”，
     这样 13px 的 HUD 文案不会被拉远成蚂蚁字；小游戏竖屏尺寸不受影响 */
  const cssW=SYS.windowWidth, cssH=SYS.windowHeight;
  DPR=Math.min(SYS.pixelRatio||1, DPR_CAP);
  const LOGICAL_MAX=1440;
  const big=Math.max(cssW,cssH);
  const k=big>LOGICAL_MAX ? LOGICAL_MAX/big : 1;
  W=Math.max(240,Math.round(cssW*k)); H=Math.max(240,Math.round(cssH*k));
  const px=Math.round(cssW*DPR), py=Math.round(cssH*DPR);
  cv.width=px; cv.height=py;
  const s=px/W;
  UISCALE=s;
  if(ctx.setTransform) ctx.setTransform(s,0,0,s,0,0); else ctx.scale(s,s);
  ctx.imageSmoothingEnabled=true;

  const portrait=H>=W;
  L.W=W; L.H=H; L.portrait=portrait;
  L.cs=clamp(Math.min(W/(portrait?380:520),H/(portrait?760:520)),.62,1.55);

  L.groundY=H*(portrait?.665:.60);
  L.beltTop=L.groundY;
  L.beltH=clamp(H*.036,20,34);
  L.catX=W*(portrait?.262:.175);

  L.waterY   =H*(portrait?.455:.525);
  L.pondB    =H*(portrait?.715:.760);
  L.catFeetY =L.waterY-6*L.cs;   /* 抬到近岸浅滩面上，不再脚踩水面线 */
  L.playCatX =W*(portrait?.21:.15);
  L.basketX  =W*.5;
  L.basketY  =H*(portrait?.805:.825);
  L.basketW  =clamp(W*.46,148,300);

  L.foodR=clamp(22*L.cs,16,34);
  L.spawnX=W+70;

  UI.titleY=H*.135;
  UI.btnW=Math.min(300,W*.72);
}

/* ===================== 网页端尺寸自适应 ===================== */
/* 小游戏固定竖屏，走不到这里；网页版窗口一变大变小就必须重排，否则画面被拉伸、点击对不上 */
let webLastW = 0, webLastH = 0;
function webRelayout(force){
  if (PLATFORM !== "web" || typeof window === "undefined") return;
  let w = Math.round(window.innerWidth || 0), h = Math.round(window.innerHeight || 0);
  /* 页面把画布框在固定尺寸的容器里时（手机预览、嵌入页），以画布实际尺寸为准 */
  if(cv&&cv.getBoundingClientRect){
    const r=cv.getBoundingClientRect();
    if(r.width>40&&r.height>40){ w=Math.round(r.width); h=Math.round(r.height); }
  }
  if (!w || !h) return;
  if (!force && w === webLastW && Math.abs(h - webLastH) < 80) return;
  webLastW = w; webLastH = h;
  SYS.windowWidth = w; SYS.windowHeight = h;
  SYS.pixelRatio = window.devicePixelRatio || 1;
  layout();
}
if (PLATFORM === "web" && typeof window !== "undefined"){
  window.__webRelayout = function(){ webRelayout(true); };
  if (window.addEventListener){
    let rt = 0;
    const onResize = function(){
      if (rt) clearTimeout(rt);
      rt = setTimeout(function(){ rt = 0; webRelayout(false); }, 120);
    };
    window.addEventListener("resize", onResize);
    window.addEventListener("orientationchange", onResize);
  }
}

/* ===================== 场景 / 输入 ===================== */
var Scene="home";
const HITS=[];
function uiBtn(label,x,y,w,h,fn,primary){
  HITS.push({x,y,w,h,fn});
  ctx.save();
  ctx.beginPath(); rr(ctx,x+2,y+5,w,h,Math.min(h*.5,18));
  ctx.fillStyle="rgba(36,28,24,.30)"; ctx.fill();
  ctx.beginPath(); rr(ctx,x,y,w,h,Math.min(h*.5,18));
  ctx.fillStyle=primary?P.orange:"rgba(255,251,242,.95)";
  ctx.fill();
  ctx.lineWidth=3; ctx.strokeStyle=P.ink; ctx.stroke();
  ctx.font="900 "+Math.round(h*.40)+"px "+FONT;
  ctx.textAlign="center"; ctx.textBaseline="middle";
  ctx.fillStyle=primary?"#FFF6E8":P.ink;
  ctx.fillText(label,x+w/2,y+h/2+1);
  ctx.restore();
}
function uiCard(x,y,w,h){
  ctx.save();
  ctx.beginPath(); rr(ctx,x+3,y+7,w,h,22);
  ctx.fillStyle="rgba(36,28,24,.35)"; ctx.fill();
  ctx.beginPath(); rr(ctx,x,y,w,h,22);
  ctx.fillStyle=P.paper; ctx.fill();
  ctx.lineWidth=3; ctx.strokeStyle=P.ink; ctx.stroke();
  ctx.restore();
}
function sticker(txt,x,y,size,fill,maxW){
  ctx.save();
  ctx.font="900 "+size+"px "+FONT;
  ctx.textAlign="center"; ctx.textBaseline="middle";
  if(maxW){
    const tw=ctx.measureText(txt).width+size*.40;
    if(tw>maxW&&tw>0){ size=Math.max(10,size*maxW/tw); ctx.font="900 "+size+"px "+FONT; }
  }
  ctx.lineJoin="round"; ctx.lineWidth=size*.20; ctx.strokeStyle=P.ink;
  ctx.strokeText(txt,x,y);
  ctx.fillStyle=fill||P.orange; ctx.fillText(txt,x,y);
  ctx.restore();
  return size;
}
function onPointer(x,y){
  if(Game.mode==="perform"){ if(Game.perform.t>1.15) finishPerform(); return; }
  if(Game.mode!=="play"||Scene!=="play") return;
  if(Game.tug){ resolveTug(true); return; }

  let best=null,bd=1e9;
  for(const f of Game.fish){
    if(f.state==="fly"||f.state==="drag") continue;
    if(f.fakeT>0) continue;
    const d=Math.hypot(f.x-x,f.y-y);
    if(d<f.r*3.0&&d<bd){ bd=d; best=f; }
  }
  if(!best){ Sfx.whiff(); return; }

  if(best.state==="jump"){
    if(best.jt<best.riseT){ startle(best); return; }
    if(best.locked&&!best.feint){
      const remP=best.pawT-best.jt;
      if(remP<=0){ Sfx.whiff(); return; }
      if(remP<=.15&&(best.airT-best.jt)>remP){ startTug(best); return; }
    }
    catchFish(best,false); return;
  }
  startle(best);
}

function onTap(x,y){
  Sfx.resume();
  if(!Voice.armed){
    Voice.armed=true;
    if(Scene==="tut") Voice.play("tut_t"+TUT.step);
  }
  for(let i=HITS.length-1;i>=0;i--){
    const h=HITS[i];
    if(x>=h.x&&x<=h.x+h.w&&y>=h.y&&y<=h.y+h.h){ h.fn(); return; }
  }
  if(Scene==="tut"){ tapTut(x,y); return; }
  if(Game.paused) return;
  if(Scene==="play"&&Game.mode==="play") onPointer(x,y);
}

/* ===================== 首页 ===================== */
function drawHome(dt){
  /* 兜底：任何入口回到小院，姿态都得回“在家”。以前排行榜的“返回小院”只切了 Scene，
     Game.mode 还停在 play/clear/over，首页就按局内站位算猫脚（水面线），
     猫整个被顶到按钮组后面。这里再兜一层，杜绝同类漏改。 */
  if(Game.mode!=="home"){ Game.mode="home"; Game.paused=false; }
  ctx.fillStyle="#FDF6E8"; ctx.fillRect(0,0,W,H);
  drawHomeWater(dt);
  drawHomeBank();          /* 猫脚下的岸，得压在水面之上 */
  drawDeco();
  drawCatScene(dt);
  drawHomeActFX();
  drawPerk();
  drawPawLayer();
  drawParticles(); drawFloaters();

  const cx=W*.5, port=(H>=W);
  const ts=Math.min(W*.155,port?62:58);
  const onHome=(Scene==="home");
  /* 竖屏把标题、按钮整块往上收，给猫和池塘留出完整的一段 */
  const titleY=port?(SAFE_ON?Math.max(H*.108,SAFE.top+72):H*.108):H*.128;
  /* 只有在首页才画标题：地图 / 怎么玩 / 衣柜 / 排行榜是叠在首页上的面板，标题会被卡片切断 */
  if(onHome){
    const tts=sticker("不许抢我的鱼",cx,titleY,ts,P.orange,W*.88);
    ctx.save();
    ctx.textAlign="center"; ctx.textBaseline="middle";
    ctx.font="800 "+Math.round(Math.min(W*.045,16))+"px "+FONT;
    ctx.fillStyle="rgba(36,28,24,.45)";
    ctx.fillText("DON'T STEAL MY FISH",cx,titleY+tts*.72);
    ctx.restore();
  }

  // 声音开关（真机挪到左上角，否则被微信右上角胶囊按钮整个盖住、点不到）
  const son=!save.muted;
  const SBX=SAFE_ON?12:W-88, SBY=SAFE_ON?HUD_Y:14;
  if(onHome) HITS.push({x:SBX,y:SBY,w:74,h:30,fn:function(){
    save.muted=!save.muted; persist(); Sfx.setMuted(!!save.muted);
    if(!save.muted) Sfx.pop();
    toast(save.muted?"声音已关":"声音已开");
  }});
  if(onHome){
  ctx.save();
  ctx.beginPath(); rr(ctx,SBX,SBY,74,30,15);
  ctx.fillStyle="rgba(255,251,242,.92)"; ctx.fill();
  ctx.lineWidth=2.4; ctx.strokeStyle=P.ink; ctx.stroke();
  ctx.font="800 12px "+FONT; ctx.textAlign="center"; ctx.textBaseline="middle";
  ctx.fillStyle=P.ink;
  ctx.fillText(son?"声音 ON":"声音 OFF",SBX+37,SBY+16);
  ctx.restore();
  }

  const r=saveRecText();
  const bw=UI.btnW, bh=clamp(H*(port?.058:.062),42,56), gap=port?12:16;
  let by=H*(port?.256:.30);
  const canGo = r.done>0 && r.done<LEVEL_N;
  const allDone = r.done>=LEVEL_N;
  const nextLv = clamp((r.done||0)+1,1,LEVEL_N);
  uiBtn(allDone?"选关重打":(canGo?("继续第 "+nextLv+" 关"):"开始抢鱼"),cx-bw/2,by,bw,bh,function(){
    Sfx.step();
    /* 点一下就直接进关，不再先跳到路线图里多点一次；12 关全通后回路线图挑关刷星 */
    if(allDone){ openMap(); return; }
    if(save.tut){ startLevel(canGo?nextLv:1); }
    else { startTut(); }
  },true);
  /* 主按钮下面直接报进度：什么时候该继续、还差多少星，一眼看到 */
  if(canGo||r.done>0){
    ctx.save();
    ctx.textAlign="center"; ctx.textBaseline="middle";
    ctx.font="800 "+Math.round(clamp(W*.030,10,12))+"px "+FONT;
    ctx.fillStyle="rgba(201,123,46,.95)";
    ctx.fillText("已通 "+r.done+"/"+LEVEL_N+" 关 · ★"+r.starSum,cx,by+bh+13);
    ctx.restore();
    by+=16;
  }
  by+=bh+gap;
  uiBtn("好友排行榜",cx-bw/2,by,bw,bh*.86,function(){ Sfx.step(); openRank(); },false);
  by+=bh*.86+gap;
  const hw=(bw-22)/3;
  uiBtn("猫咪动作",cx-bw/2,by,hw,bh*.78,function(){ Sfx.step(); openShop(); },false);
  uiBtn("关卡路线",cx-bw/2+hw+11,by,hw,bh*.78,function(){ Sfx.step(); openMap(); },false);
  uiBtn("怎么玩",cx-bw/2+(hw+11)*2,by,hw,bh*.78,function(){ Sfx.step(); Scene="how"; },false);
  by+=bh*.78;

  /* 按钮和猫之间原来是空的，换成一张提示条：告诉人"点猫"这个彩蛋 */
  if(onHome){
    const hy=by+(port?14:16), hh=clamp(H*.032,24,30);
    ctx.save();
    ctx.beginPath(); rr(ctx,cx-bw/2,hy,bw,hh,hh/2);
    ctx.fillStyle="rgba(255,251,242,.78)"; ctx.fill();
    ctx.lineWidth=1.8; ctx.strokeStyle="rgba(36,28,24,.22)"; ctx.stroke();
    ctx.font="800 "+Math.round(clamp(W*.030,10,12))+"px "+FONT;
    ctx.textAlign="center"; ctx.textBaseline="middle";
    ctx.fillStyle="rgba(36,28,24,.55)";
    ctx.fillText("点一下猫，它会演给你看",cx,hy+hh/2+1);
    ctx.restore();
  }

  /* 猫的点击热区按真实站位算，别再拿 H 的比例硬猜 */
  if(onHome){
    const csf=catScale(), cyp=catGround(), cxp=catXNow();
    HITS.push({x:Math.max(4,cxp-104*csf),y:cyp-158*csf,w:208*csf,h:160*csf,fn:function(){
      /* 演到一半再点：直接切下一个，别吞掉——吞了就像"点了没反应"。
         只挡开演 0.18 秒内的重复触发，防手抖连点把动作抖没 */
      if(Home.act&&Home.act.t<0.18) return;
      Home.act=null; Home.fly=null; Game.poseHold=null;
      startHomeAct(nextHomeAct());
      Sfx.step();
    }});
  }

  ctx.save();
  ctx.textAlign="center"; ctx.textBaseline="middle";
  ctx.font="700 "+Math.round(Math.min(W*.032,12))+"px "+FONT;
  ctx.fillStyle="rgba(255,251,242,.88)";
  /* 两行统计压在水面深处：底部整体压暗（渐变压暗比一块圆角卡片自然），文字再描一层边 */
  ctx.save();
  var gbot=ctx.createLinearGradient(0,H-104,0,H);
  gbot.addColorStop(0,"rgba(8,24,22,0)");
  gbot.addColorStop(.55,"rgba(8,24,22,.34)");
  gbot.addColorStop(1,"rgba(8,24,22,.62)");
  ctx.fillStyle=gbot; ctx.fillRect(0,H-104,W,104);
  ctx.font="800 "+Math.round(clamp(W*.031,10.5,13))+"px "+FONT;
  ctx.textAlign="center"; ctx.textBaseline="middle";
  ctx.fillStyle="rgba(255,251,242,.96)";
  ctx.lineWidth=3; ctx.strokeStyle="rgba(8,22,20,.6)"; ctx.lineJoin="round";
  ctx.strokeText("已通关 "+r.done+"/"+LEVEL_N+" · 累计抢鱼 "+r.catches+" 条 · 最高连击 ×"+r.combo,cx,H-42-BOT);
  ctx.fillText("已通关 "+r.done+"/"+LEVEL_N+" · 累计抢鱼 "+r.catches+" 条 · 最高连击 ×"+r.combo,cx,H-42-BOT);
  ctx.restore();
  ctx.fillStyle="rgba(250,241,224,.88)";
  ctx.font="700 "+Math.round(Math.min(W*.032,12))+"px "+FONT;
  ctx.lineWidth=3; ctx.strokeStyle="rgba(8,22,20,.55)"; ctx.lineJoin="round";
  ctx.strokeText("单指 · 时机 · 断网可玩",cx,H-23-BOT);
  ctx.fillText("单指 · 时机 · 断网可玩",cx,H-23-BOT);
  ctx.restore();
}

/* ===================== 首页：池塘与猫的小剧场 ===================== */
/* 首页不再是一张静止的封面：水里有鱼游、随时有鱼跃出水面，岸上的猫自己找事做 */
const Home={
  fish:null, bubbles:null, leap:null, leapT:2.2,
  act:null, idleT:2.4, last:"", fly:null, say:null
};
const HOME_ACT_DUR={stretch:2.2,lick:1.7,yawn:2.0,hop:1.1,pounceA:1.9,look:2.4};
const HOME_RAND=["stretch","lick","yawn","hop","pounceA","look"];
const BODY_ACTS={hop:1,pounceA:1};

function homeActId(){ return save.catAct||""; }

/* 点猫时该演哪个：装备的动作先演一次，之后再点就按顺序往下轮，
   别让连点三下全抽到同一个动作——玩家会以为"点了没反应" */
let homeActIdx=-1;
function nextHomeAct(){
  const want=save.catAct;
  if(want&&HOME_ACT_DUR[want]&&Home.last!==want) return want;
  for(let i=0;i<HOME_RAND.length;i++){
    homeActIdx=(homeActIdx+1)%HOME_RAND.length;
    const id=HOME_RAND[homeActIdx];
    if(id!==Home.last) return id;
  }
  return HOME_RAND[0];
}
/* 动作名字：点了就得让人一眼看出"它在做哪个动作"，光靠动画太含糊 */
const HOME_ACT_SAY={stretch:"伸个懒腰~",lick:"舔爪爪",yawn:"哈——欠",hop:"跳一个",pounceA:"抓到了！",look:"嗯？"};
function startHomeAct(id){
  if(!id||!HOME_ACT_DUR[id]) return;
  Home.act={id:id,t:0,dur:HOME_ACT_DUR[id]};
  Home.last=id;
  Home.say={text:HOME_ACT_SAY[id]||"",t:0,dur:Math.min(1.5,HOME_ACT_DUR[id])};
  if(id==="pounceA"){
    const cs=catScale();                       /* 必须跟猫的绘制缩放一致，别再拿 L.cs 放大 */
    Home.fly={x:catXNow()+rand(84,104)*cs, y:catGround()-rand(126,148)*cs,
              t:0, baseX:catXNow(), esc:0, ph:rand(0,6)};
    Sfx.pop();
  }
  else if(id==="hop") Sfx.boing();
  else if(id==="stretch") Sfx.boing();
  else if(id==="lick") Sfx.lick();
  playActVoice(id);
}
/* 每个动作配一句"语气"：舔爪有舔爪的啧，扑和跳是短促的喵，
   伸懒腰是懒懒的一声"嗯"。打哈欠按需求不出声。 */
function playActVoice(id){
  if(id==="lick") CatVoice.play("lick",.85);
  else if(id==="pounceA") CatVoice.play("meow",.55);
  else if(id==="hop") CatVoice.play("meow",.45);
  else if(id==="stretch") CatVoice.play("huh",.5);
}

function updateHome(dt){
  const wy=gnd(), cs=L.cs;
  /* 水下的常驻鱼 */
  if(!Home.fish){
    Home.fish=[];
    for(let i=0;i<3;i++){
      Home.fish.push({x:rand(W*.10,W*.90), y:wy+rand(40,104)*cs, r:L.foodR*rand(.82,1.06),
                      vx:(chance(.5)?1:-1)*rand(12,26)*cs, sp:randi(0,2), ph:rand(0,6)});
    }
  }
  for(const f of Home.fish){
    f.x+=f.vx*dt;
    if(f.x<W*.06){ f.x=W*.06; f.vx=Math.abs(f.vx); }
    if(f.x>W*.94){ f.x=W*.94; f.vx=-Math.abs(f.vx); }
  }
  /* 偶尔有一条约出水面，落回时溅一圈 */
  Home.leapT-=dt;
  if(Home.leapT<=0){
    Home.leapT=rand(2.6,4.8);
    Home.leap={x:rand(W*.16,W*.82), t:0, dur:rand(.92,1.16),
               dir:chance(.5)?1:-1, sp:randi(1,3), h:rand(14,22)*cs};
    spawnSplash(Home.leap.x,wy,4);
  }
  if(Home.leap){
    const l=Home.leap; l.t+=dt;
    if(l.t>=l.dur){ spawnSplash(l.x+l.dir*22*cs,wy,3); Home.leap=null; }
  }
  /* 猫自己的小动作 */
  if(Home.act){
    const a=Home.act, k0=a.t/a.dur;
    a.t+=dt;
    const k1=a.t/a.dur;
    if(a.id==="pounceA"&&Home.fly){
      Home.fly.t+=dt;
      if(k1>.52) Home.fly.esc=Math.min(1,Home.fly.esc+dt*2.2);
    }
    const land=(a.id==="hop"&&k0<.72&&k1>=.72)||(a.id==="pounceA"&&k0<.78&&k1>=.78);
    if(land){
      spawnDust(catXNow(),catGround()-3*cs,5,"#C6A97F");
      Sfx.plop();
    }
    if(a.t>=a.dur){
      Home.act=null; Home.fly=null; Game.poseHold=null;
      Home.idleT=rand(1.5,3.2);
    }
  }else{
    Home.idleT-=dt;
    if(Home.idleT<=0){
      let id=HOME_RAND[randi(0,HOME_RAND.length-1)];
      if(id===Home.last) id=HOME_RAND[(HOME_RAND.indexOf(id)+1)%HOME_RAND.length];
      startHomeAct(id);
    }
  }
  if(Home.say){
    Home.say.t+=dt;
    if(Home.say.t>=Home.say.dur) Home.say=null;
  }
}

/* 动作 → 帧/位移/压扁。位移单位是"猫自身缩放"，调用方再乘自己的 scale */
function actPose(id,k,fly){
  const o={pose:"idle",dx:0,dy:0,sx:1,sy:1,tilt:null,lean:0};
  if(id==="stretch"){
    /* 伸懒腰 = 先塌下去、再把前身往前送、头压低。只有 stride 的 reach 帧，
       所以靠"拉长 + 下压 + 低头"三样一起做，才不像准备扑 */
    if(k<.24){ o.pose="crouch"; o.sy=.93; o.sx=1.03; o.dy=2; o.tilt=.10; }
    else if(k<.72){
      const e=Math.sin(Math.PI*clamp((k-.24)/.48,0,1));
      o.pose="reach"; o.dy=2.4*e; o.sy=1+.055*e; o.sx=1-.03*e;
      o.tilt=.13-.02*e; o.lean=.05*e;
    }else{
      const e=(k-.72)/.28;
      o.sy=1-.02*Math.sin(e*Math.PI);
      o.tilt=.05*(1-e);
    }
  }else if(id==="lick"){
    /* 低头、前身往下压，把头送向前爪，不然只是"站在那儿吐舌头" */
    const e=Math.sin(Math.PI*k);
    o.tilt=.20+.11*e; o.lean=.05+.05*e; o.dy=1.6*e; o.sy=1-.014*e;
  }else if(id==="yawn"){
    /* 打哈欠 = 图集自带的 yawn 帧（闭眼、张嘴、仰头都在原画里），
       这里只叠一点整体呼吸，不另加转头/抬头的表演，也不另画嘴 */
    /* tilt=0 是"不叠加转头"，不是表演：headTilt 是跨动作残留的状态，
       不清零的话上一个动作的点头会带进打哈欠（原画本来就仰头，再低头就拧了） */
    o.pose="yawn"; o.tilt=0; o.sy=1+.008*Math.sin(k*Math.PI);
  }else if(id==="hop"){
    if(k<.22){ o.pose="crouch"; o.sy=.92; o.sx=1.04; }
    else if(k<.72){
      /* 原地起跳：帧还是站着的待机帧，靠整只猫的位移 + 轻微拉伸表达，
         换 leap 帧会变成横着飞出去 */
      const e=(k-.22)/.50;
      o.dy=-Math.sin(Math.PI*e)*22;
      o.sy=1.03-0.01*e; o.sx=.995;
    }else{
      const e=(k-.72)/.28;
      o.pose="land"; o.sy=1-.05*(1-e); o.sx=1+.04*(1-e);
    }
  }else if(id==="pounceA"){
    if(k<.30){ o.pose="crouch"; o.sy=.93; o.sx=1.04; o.tilt=-.07; }
    else if(k<.78){
      const e=(k-.30)/.48, arc=Math.sin(Math.PI*Math.min(1,e*1.04));
      o.pose=(e>.62)?"reach":"leap";
      o.dy=-arc*28;
      o.dx=arc*((fly?clamp(fly.x-fly.baseX,-30,42):30)*1.3);
      o.sy=1.03; o.sx=.99;
    }else{
      const e=(k-.78)/.22;
      o.pose="land"; o.sy=1-.05*(1-e); o.sx=1+.045*(1-e);
    }
  }else if(id==="look"){
    o.tilt=Math.sin(k*Math.PI*2.6)*.20;
    o.lean=Math.sin(k*Math.PI*2.0)*.06;
  }
  return o;
}
function homeActPose(){
  const a=Home.act;
  if(!a) return null;
  return actPose(a.id,clamp(a.t/a.dur,0,1),Home.fly);
}

/* 扑的那只蝴蝶：扑空了自己飞走 */
function drawHomeFly(){
  const f=Home.fly;
  if(!f) return;
  const cs=L.cs, t=f.t;
  const x=f.x+Math.sin(t*6.4+f.ph)*9*cs+Math.sin(t*2.7)*5*cs;
  const y=f.y+Math.sin(t*4.6+f.ph)*7*cs-f.esc*46*cs;
  const a=1-f.esc*.9;
  if(a<=.05) return;
  const flap=Math.abs(Math.sin(t*17));
  ctx.save();
  ctx.globalAlpha=a;
  ctx.translate(x,y);
  ctx.rotate(Math.sin(t*3.2)*.18);
  for(const s of [-1,1]){
    ctx.save();
    ctx.scale(s*(.35+.65*flap),1);
    ctx.beginPath(); ellipse(ctx,7.4*cs,-2.6*cs,8.6*cs,6.2*cs,-.5);
    ctx.fillStyle="#FFE9A8"; ctx.fill();
    ctx.lineWidth=1.6*cs; ctx.strokeStyle=P.ink; ctx.stroke();
    ctx.beginPath(); ellipse(ctx,6.4*cs,-2*cs,3.4*cs,2.6*cs,-.5);
    ctx.fillStyle="rgba(242,164,106,.95)"; ctx.fill();
    ctx.restore();
  }
  ctx.beginPath(); ellipse(ctx,0,0,1.9*cs,4.2*cs);
  ctx.fillStyle=P.ink; ctx.fill();
  ctx.strokeStyle=P.ink; ctx.lineWidth=1.3*cs;
  ctx.beginPath(); ctx.moveTo(0,-3.6*cs); ctx.lineTo(-3.4*cs,-8.4*cs);
  ctx.moveTo(0,-3.6*cs); ctx.lineTo(3.4*cs,-8.4*cs); ctx.stroke();
  ctx.restore();
}
/* 动作的嘴部：只剩舔爪（吐舌 + 爪上湿痕）。
   打哈欠的张嘴已经画在图集 yawn 帧里，这里不再叠任何嘴或"z"，否则等于在
   原画上另画一张嘴，会和原画那张嘴错位成两张嘴 */
function drawActMouthAt(id,k,t,cx,cy,s){
  if(id!=="lick") return;
  const mx=cx+42*s, my=cy-92*s;
  ctx.save();
  {
    const o=.5+.5*Math.sin(t*9);
    ctx.globalAlpha=.96;
    ctx.beginPath(); ellipse(ctx,mx-1*s,my+(2+2.8*o)*s,4.2*s,(4.4+3.8*o)*s);
    ctx.fillStyle="#E86A78"; ctx.fill();
    ctx.lineWidth=1.4*s; ctx.strokeStyle=P.ink; ctx.stroke();
    /* "啧、啧"两个拟声字：位图猫没有抬爪帧，硬补一只爪会像贴片，
       改用字+声把"在舔"点出来，跟 cat_lick.mp3 的啧啧声对上 */
    ctx.font="800 "+Math.round(Math.max(9,10*s))+"px "+FONT;
    for(let i=0;i<2;i++){
      const z=k*2.4-i*.55;
      if(z>0&&z<2){
        ctx.globalAlpha=clamp(1.5-Math.abs(z-.5),0,1)*.72;
        ctx.fillStyle="rgba(36,28,24,.6)";
        ctx.fillText("啧",mx+(46+i*10)*s,my-(14+i*12)*s);
      }
    }
    /* 爪上被舔湿的一道水光：原来的白色在浅爪上看不见，换成偏青的亮边 */
    ctx.globalAlpha=.34+.24*o;
    const px=cx+42*s, py=cy-46*s;
    ctx.beginPath(); ellipse(ctx,px,py,7.4*s,3.2*s,-.22);
    ctx.fillStyle="#BFE9EC"; ctx.fill();
    ctx.globalAlpha=.5+.2*o;
    ctx.beginPath(); ellipse(ctx,px-2*s,py-1*s,3.6*s,1.4*s,-.22);
    ctx.fillStyle="#FFFDF4"; ctx.fill();
  }
  ctx.restore();
}
/* 舔爪的嘴部表现：跟着动作进度走。打哈欠、伸懒腰的口型都在图集帧里，不再叠画 */
function drawHomeActMouth(){
  const a=Home.act;
  if(!a||a.id!=="lick") return;
  if(Home.fly) return;
  /* 位图猫是 3/4 侧脸，嘴在身体中心偏右一点；这里单独算，别蹭闯关那套偏移。
     缩放必须用 catScale()：猫是按 catScale 画的，用 L.cs 会把打哈欠的嘴画到头顶上去 */
  const k=clamp(a.t/a.dur,0,1), cs=catScale(), hp=homeActPose();
  drawActMouthAt(a.id,k,a.t,catXNow()+(hp?hp.dx*cs:0),catGround(),cs);
}
/* 动作名气泡：点了猫必须让它"说一句"自己在干什么 */
function drawHomeSay(){
  const s=Home.say;
  if(!s||!s.text) return;
  const cs=L.cs, k=clamp(s.t/s.dur,0,1);
  const a=k<.14?k/.14:(k>.78?Math.max(0,(1-k)/.22):1);
  ctx.save();
  ctx.globalAlpha=a;
  ctx.font="800 "+Math.round(13*cs)+"px "+FONT;
  const tw=ctx.measureText(s.text).width;
  const w=tw+24*cs, h=26*cs;
  /* 摆在猫的右上方：头顶是小按钮，气泡压上去会被按钮吃掉 */
  const x=catXNow()+146*cs, y=catGround()-146*cs-Math.sin(Math.PI*Math.min(1,k*2.4))*4*cs;
  ctx.beginPath(); rr(ctx,x-w/2,y-h/2,w,h,h/2);
  ctx.fillStyle="#FFFDF4"; ctx.fill();
  ctx.lineWidth=2*cs; ctx.strokeStyle=P.ink; ctx.stroke();
  /* 小尾巴指向猫 */
  ctx.beginPath();
  ctx.moveTo(x-w/2+6*cs,y+h/2-2*cs); ctx.lineTo(x-w/2-6*cs,y+h/2+9*cs); ctx.lineTo(x-w/2+16*cs,y+h/2-2*cs);
  ctx.closePath(); ctx.fillStyle="#FFFDF4"; ctx.fill();
  ctx.beginPath(); ctx.moveTo(x-w/2+6*cs,y+h/2-1*cs); ctx.lineTo(x-w/2-6*cs,y+h/2+9*cs); ctx.lineTo(x-w/2+16*cs,y+h/2-1*cs);
  ctx.lineWidth=2*cs; ctx.strokeStyle=P.ink; ctx.stroke();
  ctx.textAlign="center"; ctx.textBaseline="middle"; ctx.fillStyle=P.ink;
  ctx.fillText(s.text,x,y+1);
  ctx.restore();
}
function drawHomeActFX(){ drawHomeActMouth(); drawHomeFly(); drawHomeSay(); }

/* 首页池塘：和闯关同一套有礁石、有水草的水体，只是水线更低、看得更远 */
function drawHomePond(wy,dt){
  const cs=L.cs, pb=H;
  const g=ctx.createLinearGradient(0,wy,0,pb);
  g.addColorStop(0,"#2E857D"); g.addColorStop(.38,"#1F625F"); g.addColorStop(1,"#14494B");
  ctx.fillStyle=g; ctx.fillRect(0,wy,W,pb-wy);

  /* 水面浮萍：几片睡莲叶，贴着水线漂 */
  const pads=[[.13,.006,13],[.32,.018,9],[.86,.010,12],[.63,.022,8]];
  for(let i=0;i<pads.length;i++){
    const px2=W*pads[i][0]+Math.sin(Game.t*.5+i*2.1)*6*L.cs;
    const py2=wy+pads[i][1]*H*(H>600?1:.8);
    const pr=pads[i][2]*L.cs;
    ctx.save(); ctx.globalAlpha=.72;
    ctx.beginPath(); ctx.ellipse(px2,py2,pr,pr*.42,0,0,TAU);
    ctx.fillStyle="#4F8A5B"; ctx.fill();
    ctx.beginPath(); ctx.moveTo(px2,py2);
    ctx.lineTo(px2+pr*.9,py2-pr*.1); ctx.lineTo(px2+pr*.9,py2+pr*.12); ctx.closePath();
    ctx.fillStyle="#2E857D"; ctx.fill();
    ctx.globalAlpha=.35; ctx.lineWidth=1.4*L.cs; ctx.strokeStyle="#86C793";
    ctx.beginPath(); ctx.ellipse(px2,py2,pr*.98,pr*.40,0,0,TAU); ctx.stroke();
    ctx.restore();
  }

  /* 焦散光带 */
  ctx.save();
  ctx.globalCompositeOperation="lighter";
  for(let i=0;i<4;i++){
    const ph=Game.t*.30+i*1.9, x0=W*(.05+i*.26)+Math.sin(ph)*20*cs;
    const bw=(16+i*7)*cs;
    const grd=ctx.createLinearGradient(x0,wy,x0+bw*.8,pb);
    grd.addColorStop(0,"rgba(206,246,238,.12)");
    grd.addColorStop(.5,"rgba(206,246,238,.04)");
    grd.addColorStop(1,"rgba(196,242,233,0)");
    ctx.fillStyle=grd;
    ctx.beginPath();
    ctx.moveTo(x0,wy); ctx.lineTo(x0+bw,wy);
    ctx.quadraticCurveTo(x0+bw*1.4+Math.sin(ph*1.3)*14*cs,wy+(pb-wy)*.6,x0+bw*1.1,pb);
    ctx.lineTo(x0-bw*.15,pb);
    ctx.quadraticCurveTo(x0+bw*.15,wy+(pb-wy)*.6,x0,wy);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();

  /* 水草 */
  ctx.save();
  const weed=[[.06,.9],[.22,.68],[.38,.95],[.56,.6],[.72,.86],[.9,.72]];
  for(let i=0;i<weed.length;i++){
    const bx=W*weed[i][0], hh=(H-wy)*.62*weed[i][1], ph=Game.t*.8+i*1.7;
    ctx.globalAlpha=.22; ctx.fillStyle="#0E3833";
    ellipse(ctx,bx,pb-2*cs,18*cs*weed[i][1],4.6*cs); ctx.fill();
    for(let b=0;b<4;b++){
      const q=b/3, ox=(q-.5)*22*cs;
      const bh=hh*(.48+.52*Math.abs(Math.sin(b*1.7+i*1.1)));
      const sway=Math.sin(ph+b*.55)*9*cs, w0=(3.4-1.7*q)*cs;
      ctx.globalAlpha=.5-.24*q;
      ctx.fillStyle=(b%2)?"#3E8156":"#2A6A47";
      ctx.beginPath();
      ctx.moveTo(bx+ox-w0,pb+2*cs);
      ctx.quadraticCurveTo(bx+ox+sway*.5-w0*.45,pb-bh*.55,bx+ox+sway,pb-bh);
      ctx.quadraticCurveTo(bx+ox+sway*.5+w0*.45,pb-bh*.55,bx+ox+w0,pb+2*cs);
      ctx.closePath(); ctx.fill();
    }
  }
  ctx.restore();

  /* 河底礁石 */
  ctx.save();
  const rocks=[[.12,.84,30,1.0],[.80,.88,38,1.06],[.46,.66,22,.7],[.95,.60,18,.6]];
  for(const rk of rocks){
    const RX=W*rk[0], RY=lerp(wy+40*cs,pb-4*cs,rk[1]), RR=rk[2]*cs*rk[3];
    ctx.save(); ctx.globalAlpha=.24; ctx.fillStyle="#06282C";
    ellipse(ctx,RX+2*cs,RY+RR*.40,RR*1.05,RR*.32); ctx.fill(); ctx.restore();
    const g1=ctx.createLinearGradient(0,RY-RR*.9,0,RY+RR*.5);
    g1.addColorStop(0,"#82907F"); g1.addColorStop(.45,"#65756B"); g1.addColorStop(1,"#3E4E4B");
    ctx.fillStyle=g1;
    ctx.beginPath();
    ctx.moveTo(RX-RR,RY+RR*.32);
    ctx.quadraticCurveTo(RX-RR*1.04,RY-RR*.56,RX-RR*.40,RY-RR*.86);
    ctx.quadraticCurveTo(RX+RR*.10,RY-RR*1.02,RX+RR*.56,RY-RR*.72);
    ctx.quadraticCurveTo(RX+RR*1.04,RY-RR*.34,RX+RR,RY+RR*.32);
    ctx.closePath(); ctx.fill();
    ctx.save(); ctx.globalAlpha=.24; ctx.fillStyle="#CFD9C8";
    ellipse(ctx,RX-RR*.18,RY-RR*.62,RR*.60,RR*.20); ctx.fill(); ctx.restore();
    ctx.save(); ctx.globalAlpha=.28; ctx.fillStyle="#4C7A48";
    ellipse(ctx,RX+RR*.28,RY-RR*.16,RR*.40,RR*.15); ctx.fill(); ctx.restore();
  }
  ctx.restore();

  /* 气泡 */
  if(!Home.bubbles){
    Home.bubbles=[];
    for(let i=0;i<10;i++)
      Home.bubbles.push({x:rand(0,W),y:rand(wy+20*cs,pb-10*cs),r:rand(1.2,2.8)*cs,sp:rand(6,16)*cs,ph:rand(0,TAU)});
  }
  ctx.save(); ctx.fillStyle="#DFF6F0";
  for(const b of Home.bubbles){
    b.y-=b.sp*(dt||.016); if(b.y<wy+8*cs){ b.y=pb-rand(0,16*cs); b.x=rand(0,W); }
    ctx.globalAlpha=.14+.12*Math.abs(Math.sin(Game.t*.9+b.ph));
    ellipse(ctx,b.x+Math.sin(Game.t*1.2+b.ph)*3*cs,b.y,b.r,b.r); ctx.fill();
  }
  ctx.restore();

  /* 水面亮带 + 波光 */
  const sg=ctx.createLinearGradient(0,wy-4*cs,0,wy+20*cs);
  sg.addColorStop(0,"rgba(222,248,241,.52)");
  sg.addColorStop(.42,"rgba(126,206,196,.26)");
  sg.addColorStop(1,"rgba(18,74,72,0)");
  ctx.fillStyle=sg; ctx.fillRect(0,wy-4*cs,W,24*cs);
  ctx.save(); ctx.fillStyle="#EAFBF6";
  for(let i=0;i<14;i++){
    const bx=((i*173)%W)+Math.sin(Game.t*.85+i)*8;
    const by=wy+2*cs+((i*57)%10)*cs;
    const kk=.35+.65*Math.abs(Math.sin(Game.t*1.5+i*.8));
    ctx.globalAlpha=.16+.30*kk;
    ellipse(ctx,bx,by,(4+7*kk)*cs*.5,1.3*cs); ctx.fill();
  }
  ctx.restore();

  /* 水面线 */
  ctx.save();
  ctx.strokeStyle=P.cream; ctx.lineWidth=3.4; ctx.lineCap="round";
  ctx.beginPath();
  for(let x=0;x<=W;x+=8){
    const y=wy+Math.sin(x*.043+Game.t*1.5)*2.4+Math.sin(x*.115-Game.t*1.0)*1.3;
    if(x===0) ctx.moveTo(x,y); else ctx.lineTo(x,y);
  }
  ctx.stroke();
  ctx.restore();
}

/* 首页的鱼：水下慢游 + 偶尔跃出水面（没有锁定线、没有准星，纯装饰） */
function drawHomeFish(){
  const wy=gnd(), cs=L.cs;
  if(Home.fish){
    for(const f of Home.fish){
      ctx.save(); ctx.globalAlpha=.34;
      ctx.translate(f.x,f.y+Math.sin(Game.t*1.7+f.ph)*3*cs);
      ctx.rotate(Math.sin(Game.t*1.4+f.ph)*.08);
      if(f.vx<0) ctx.scale(-1,1);
      drawFood(0,0,"fish",f.r*.9,0,{sp:f.sp});
      ctx.restore();
    }
  }
  const l=Home.leap;
  if(l){
    const k=clamp(l.t/l.dur,0,1);
    const x=l.x+l.dir*38*cs*(k-.5);
    const y=wy-Math.sin(Math.PI*k)*l.h;
    const rot=-l.dir*Math.cos(Math.PI*k)*.85;
    ctx.save();
    ctx.translate(x,y); ctx.rotate(rot);
    drawFood(0,0,"fish",L.foodR*1.02,0,{sp:l.sp,dir:l.dir});
    ctx.restore();
  }
}

/* ===================== 玩法说明 ===================== */
/* 这里的每一条都要跟当前实现对上，改了玩法记得同步：
   目标条数/时间/扣秒见 levelCfg()，假跳出/双鱼/佯攻的起始关卡也在那里 */
const HOW_RULES=[
  "姜太公把鱼钓出水面。鱼身上的绿环缩完，它就脱钩落回水里。",
  "猫会伸爪抢鱼：爪影连着虚线的鱼就要被抢，抓住时机点它。",
  "爪快落下的瞬间点中＝拔河，再点一下把鱼抢回来，连击 +2。",
  "抢够目标条数过关（第 1~3 关 6 条，越往后越多）。猫抢走一条扣 3~6 秒。",
  "时间不够可看一次视频补 15 秒，每关一次。",
  "第 5 关起鱼会假跳出，第 7 关起两条前后脚出水，第 10 关起猫爪会佯攻——看着要落，其实没落。",
  "排行榜分全服榜和好友榜，昵称头像直接用你的微信资料，好友一眼认出你。",
  "猫咪动作在货架里买，点猫就演；声音柜里能单独听 8 段猫叫。"
];
function wrapText(text,maxW,font){
  ctx.save(); ctx.font=font;
  const out=[]; let cur="";
  const NOHEAD="。，、；：！？）】」’”%";
  for(let i=0;i<text.length;i++){
    const ch=text[i];
    if(ctx.measureText(cur+ch).width>maxW&&cur){
      if(NOHEAD.indexOf(ch)>=0){ cur+=ch; continue; }
      out.push(cur); cur=ch;
    }else cur+=ch;
  }
  if(cur) out.push(cur);
  ctx.restore();
  return out;
}
function drawHow(){
  HITS.length=0;
  ctx.fillStyle="rgba(36,28,24,.55)"; ctx.fillRect(0,0,W,H);
  const w=Math.min(W-32,430), pad=22, inner=w-pad*2;
  const bodyFont="600 12.8px "+FONT, lh=19.8;

  let blocks=[];
  let total=0;
  for(let i=0;i<HOW_RULES.length;i++){
    const lines=wrapText((i+1)+"  "+HOW_RULES[i],inner-8,bodyFont);
    blocks.push(lines);
    total+=lines.length*lh+7;
  }
  /* 高度跟着条数走，底部固定留出「再听一遍 / 知道了」的位置，不会压在一起 */
  const h=Math.min(H-72, 76+total+124);
  const x=(W-w)/2, y=(H-h)/2;
  uiCard(x,y,w,h);

  ctx.save();
  ctx.textAlign="left"; ctx.textBaseline="top";
  ctx.fillStyle=P.ink; ctx.font="900 20px "+FONT;
  ctx.fillText("怎么抢",x+pad,y+20);
  ctx.font="700 11.5px "+FONT; ctx.fillStyle="rgba(36,28,24,.45)";
  ctx.fillText("单指点击 · 时机比手速重要",x+pad,y+48);

  ctx.font=bodyFont;
  let cy=y+76;
  for(let i=0;i<blocks.length;i++){
    const lines=blocks[i];
    for(let k=0;k<lines.length;k++){
      ctx.fillStyle=k===0?"rgba(36,28,24,.85)":"rgba(36,28,24,.72)";
      ctx.fillText(lines[k],x+pad,cy);
      cy+=lh;
    }
    cy+=9;
  }
  ctx.restore();

  uiBtn("知道了",x+pad,y+h-64,w-pad*2,46,function(){ Sfx.step(); goHome(); },true);
  HITS.push({x:x+pad,y:y+h-108,w:w-pad*2,h:36,fn:function(){ Sfx.step(); startTut(); }});
  ctx.save();
  ctx.font="800 12px "+FONT; ctx.textAlign="center"; ctx.textBaseline="middle";
  ctx.fillStyle="rgba(36,28,24,.5)";
  ctx.fillText("再听一遍新手教学",x+w/2,y+h-90);
  ctx.restore();
}

/* ===================== 关卡地图 ===================== */
const LEVEL_N=12;
function mapPos(n){
  const i=n-1, row=Math.floor(i/3), col=i%3;
  return {x:[52,150,248][row%2===0?col:2-col], y:52+row*99};
}
function openMap(){ Scene="map"; }
function drawMap(){
  HITS.length=0;
  ctx.fillStyle="rgba(36,28,24,.55)"; ctx.fillRect(0,0,W,H);
  const w=Math.min(W-24,430), ph=Math.min(H*.58,W*1.02), h=ph+118;
  const x=(W-w)/2, y=(H-h)/2;
  uiCard(x,y,w,h);

  ctx.save();
  ctx.textAlign="left"; ctx.textBaseline="middle";
  ctx.fillStyle=P.ink; ctx.font="900 19px "+FONT;
  ctx.fillText("抢鱼路线",x+18,y+30);
  ctx.font="700 11.5px "+FONT; ctx.fillStyle="rgba(36,28,24,.55)";
  const r=saveRecText();
  const nlv=clamp(save.maxLevel||1,1,LEVEL_N);
  ctx.fillText("通关 "+r.done+"/"+LEVEL_N+"  ★"+r.starSum+"   ·   点亮的关卡都能重打",x+18,y+50);
  ctx.restore();

  const bx=x+18, by=y+64, bw=w-36, bh=ph*0.92;
  const kx=bw/300, ky=bh/400;

  // 路线
  const pts=[];
  for(let n=1;n<=LEVEL_N;n++) pts.push(mapPos(n));
  ctx.save();
  ctx.strokeStyle="rgba(36,28,24,.24)"; ctx.lineWidth=3.2; ctx.lineCap="round";
  ctx.setLineDash([6,9]);
  ctx.beginPath();
  ctx.moveTo(bx+pts[0].x*kx,by+pts[0].y*ky);
  for(let i=1;i<pts.length;i++){
    const a=pts[i-1], b=pts[i];
    const mx=(a.x+b.x)/2, my=(a.y+b.y)/2;
    ctx.quadraticCurveTo(bx+(mx-(b.y-a.y)*.14)*kx, by+(my+(b.x-a.x)*.14)*ky, bx+b.x*kx, by+b.y*ky);
  }
  ctx.stroke();
  ctx.restore();

  /* 章节名：每 3 关一段，竖排在每行左端 */
  ctx.save();
  ctx.textAlign="center"; ctx.textBaseline="middle";
  ctx.font="900 10px "+FONT;
  for(let row=0;row<CHAPTERS.length;row++){
    const ch=CHAPTERS[row];
    const lx=bx+25, lc=by+(52+row*99+44)*ky;
    for(let ci=0;ci<ch.name.length;ci++){
      ctx.fillStyle="rgba(36,28,24,"+(row<2?".38":".30")+")";
      ctx.fillText(ch.name.charAt(ci), lx, lc+(ci-(ch.name.length-1)/2)*11);
    }
  }
  ctx.restore();

  const rad=Math.min(27, bw*.085);
  for(let n=1;n<=LEVEL_N;n++){
    const p=pts[n-1];
    const nx=bx+p.x*kx, ny=by+p.y*ky;
    const st=(save.stars&&save.stars[n])||0;
    const unlocked=n<=(save.maxLevel||1);
    const cls=!unlocked?"lock":(st>0?"done":"now");
    ctx.save();
    ctx.beginPath(); ctx.arc(nx,ny+4,rad,0,TAU);
    ctx.fillStyle="rgba(36,28,24,.22)"; ctx.fill();
    ctx.beginPath(); ctx.arc(nx,ny,rad,0,TAU);
    ctx.fillStyle=cls==="done"?P.gold:(cls==="now"?P.orange:"#D2C7B6");
    ctx.fill();
    ctx.lineWidth=3; ctx.strokeStyle=P.ink; ctx.stroke();
    ctx.textAlign="center"; ctx.textBaseline="middle";
    ctx.font="900 "+Math.round(rad*.72)+"px "+FONT;
    ctx.fillStyle=cls==="lock"?"rgba(36,28,24,.35)":"#241C18";
    ctx.fillText(String(n),nx,ny+1);
    // 星：没解锁的关卡不画星，免得和折返路线的虚线缠在一起看着像糊了
    if(unlocked){
      for(let s=0;s<3;s++){
        ctx.font=Math.round(rad*.44)+"px "+FONT;
        ctx.fillStyle=s<st?"#C97B2E":"rgba(36,28,24,.16)";
        ctx.fillText("★",nx+(s-1)*rad*.66,ny+rad+10);
      }
    }
    ctx.restore();
    if(unlocked){
      HITS.push({x:nx-rad,y:ny-rad,w:rad*2,h:rad*2,fn:(function(lv){
        return function(){ Sfx.step(); startLevel(lv); };
      })(n)});
    }else{
      HITS.push({x:nx-rad,y:ny-rad,w:rad*2,h:rad*2,fn:function(){ toast("先打过前一关"); }});
    }
  }
  /* 路线图不只是一张图：左下角直接给"开始下一关"，不用再回首页 */
  const mapNext=clamp(save.maxLevel||1,1,LEVEL_N);
  uiBtn("开始第 "+mapNext+" 关",x+18,y+h-56,w-124,40,function(){ Sfx.step(); startLevel(mapNext); },true);
  uiBtn("返回",x+w-92,y+h-56,72,40,function(){ Sfx.step(); goHome(); },false);
}

/* ===================== 新手教学 ===================== */
const TUT={step:1,t:0,phase:"ask",fish:[],ring:1,jx:0,jy:0,jt:0,pawK:0,tug:0,shake:0};
const TUT_STEPS=4;

function startTut(){
  TUT.step=1; TUT.t=0; TUT.phase="ask"; TUT.ring=1; TUT.jt=0; TUT.pawK=0; TUT.tug=0; TUT.shake=0;
  TUT.fish=[{x:W*.34,y:L.waterY+96,vx:34},{x:W*.64,y:L.waterY+140,vx:-26}];
  Game.fish=[];       /* 上一局的鱼别留在这儿，不然引导画面上会多出一条"幽灵鱼线" */
  Scene="tut"; Game.mode="play";
  Voice.play("tut_t1");
}
function tutGo(n){
  TUT.step=n; TUT.t=0; TUT.phase="ask"; TUT.jt=0; TUT.pawK=0; TUT.tug=0; TUT.ring=1;
  if(n===2) Voice.play("tut_t2");
  if(n===3) Voice.play("tut_t3");
  if(n===4){ Voice.play("tut_t4"); Sfx.levelUp(); }
}
function endTut(play){
  save.tut=1; persist(); Voice.stopAll();
  if(play) startLevel(1);
  else { Scene="home"; Game.mode="home"; setMood("cold",0); }
}

function tutMsg(){
  const T=TUT;
  if(T.step===1) return T.phase==="done"?"它跑了——水里的鱼碰不得":"先点一下水里那条鱼试试";
  if(T.step===2) return T.phase==="done"?"抢到了！绿环缩完就脱钩落回水里":"等它被钓出水面，绿环缩完之前点它";
  if(T.step===3){
    if(T.tug) return "拔住了——再点一下就能挣脱";
    if(T.phase==="done") return "挣脱成功，这样能拿 2 连击";
    return T.pawK>.80?"就是现在，点它":"猫爪的虚线快碰到鱼时点它";
  }
  return "抢够 6 条就过关。猫抢走一条扣 3 秒，时间不够可以看视频补 15 秒";
}

function updateTut(dt){
  const T=TUT;
  T.t+=dt; T.shake*=Math.pow(.002,dt);
  if(T.step===1){
    for(const f of T.fish){
      f.x+=f.vx*dt;
      if(f.x<W*.16){ f.x=W*.16; f.vx=Math.abs(f.vx); }
      if(f.x>W*.84){ f.x=W*.84; f.vx=-Math.abs(f.vx); }
    }
    if(T.phase==="done"&&T.t>1.5) tutGo(2);
  }else if(T.step===2){
    if(T.phase==="done"){ if(T.t>1.5) tutGo(3); return; }
    T.jt+=dt/2.2;
    T.jx=W*.5; T.jy=L.waterY-Math.sin(Math.PI*Math.min(1,T.jt))*Math.min(H*.14,120);
    T.ring=1-Math.min(1,T.jt);
    if(T.jt>=1){ T.jt=0; T.ring=1; Sfx.deny(); }
  }else if(T.step===3){
    if(T.phase==="done"){ if(T.t>1.4) tutGo(4); return; }
    if(!T.tug){
      T.pawK+=dt/2.0;
      if(T.pawK>=1){ T.pawK=0; Sfx.slam(); T.shake=1; }
    }
  }
}

function tapTut(x,y){
  const T=TUT;
  if(T.step===1&&T.phase==="ask"){
    for(const f of T.fish){
      if(Math.hypot(f.x-x,f.y-y)<44){
        f.vx=f.vx>0?620:-620; T.phase="done"; T.t=0;
        Sfx.startle(); Sfx.splash(); return;
      }
    }
    Sfx.whiff(); return;
  }
  if(T.step===2&&T.phase==="ask"){
    if(T.ring>0&&Math.hypot(T.jx-x,T.jy-y)<52){
      T.phase="done"; T.t=0; Sfx.pop(); Sfx.combo(1); return;
    }
    Sfx.whiff(); return;
  }
  if(T.step===3){
    if(T.phase==="done") return;
    if(T.tug){
      T.tug=0; T.phase="done"; T.t=0; Sfx.tugWin(); T.shake=.6; return;
    }
    if(T.pawK>.78){
      T.tug=1; Sfx.tugStart(); Sfx.tugStart(); return;
    }
    Sfx.whiff(); return;
  }
}

function drawTutFish(x,y,r,ring){
  drawFood(x,y,"fish",r,0,{});
  if(ring>0&&ring<1){
    ctx.save();
    ctx.beginPath(); ctx.arc(x,y,r*1.55*ring+8,0,TAU);
    ctx.lineWidth=4; ctx.strokeStyle="rgba(62,156,127,.95)";
    ctx.stroke();
    ctx.beginPath(); ctx.arc(x,y,r*1.55,0,TAU);
    ctx.lineWidth=2; ctx.strokeStyle="rgba(36,28,24,.18)"; ctx.stroke();
    ctx.restore();
  }
}

function drawTut(dt){
  HITS.length=0;
  ctx.fillStyle="#FDF6E8"; ctx.fillRect(0,0,W,H);
  drawBG(Game.t);
  drawPond(dt);
  drawNearBank();         /* 猫站的近岸浅滩，得压在水面之上、猫的身下 */
  drawAngler();           /* 教学里也得有人钓，不然鱼凭空出水 */
  drawCatScene(dt);
  drawParticles(); drawFloaters();

  const T=TUT;
  ctx.save();
  if(T.shake>.02){ ctx.translate(rand(-1,1)*T.shake*6,rand(-1,1)*T.shake*6); }

  if(T.step===1){
    for(const f of T.fish) drawTutFish(f.x,f.y,20,0);
    drawRodLine();                       /* 教学第一步：竿也在钓，只是还没中鱼 */
  }else if(T.step===2){
    drawTutFish(T.jx,T.jy,22,T.ring);
    // 水面涟漪
    ctx.beginPath(); ellipse(ctx,T.jx,L.waterY,30,7); ctx.fillStyle="rgba(255,255,255,.35)"; ctx.fill();
    drawRodLine({x:T.jx,y:T.jy});        /* 这条鱼是被提出来的 */
  }else if(T.step===3){
    const fx=W*.60, fy=L.waterY-Math.min(H*.12,100);
    drawTutFish(fx,fy,22,0);
    const mo=mouthPos();
    const px=mo.x+2, py=mo.y;
    const k=clamp(T.pawK,0,1);
    const hx=lerp(px,fx,k)-16*k, hy=lerp(py,fy,k)-10*k;
    ctx.save();
    ctx.setLineDash([6,7]);
    ctx.beginPath(); ctx.moveTo(px,py); ctx.lineTo(hx,hy);
    ctx.lineWidth=2.4; ctx.strokeStyle=T.tug?"rgba(226,84,63,.9)":"rgba(36,28,24,.28)";
    ctx.stroke(); ctx.setLineDash([]);
    drawShadowPaw(hx,hy,0.5,0.9,T.tug?1:.85);
    ctx.restore();
    if(T.tug){
      ctx.save();
      const m=mouthPos();
      ctx.beginPath(); ellipse(ctx,fx,fy,34,26); ctx.lineWidth=3;
      ctx.strokeStyle="rgba(226,84,63,.9)"; ctx.stroke();
      ctx.restore();
    }
    drawRodLine({x:fx,y:fy});
  }
  ctx.restore();

  /* 底部说明卡 */
  const cw=Math.min(W-24,430), ch=128, cx=(W-cw)/2, cy=H-ch-18-BOT;
  uiCard(cx,cy,cw,ch);
  ctx.save();
  ctx.textAlign="left"; ctx.textBaseline="middle";
  ctx.font="900 12.5px "+FONT; ctx.fillStyle=P.orange;
  ctx.fillText("教学 "+T.step+"/"+TUT_STEPS,cx+20,cy+26);
  ctx.font="700 14px "+FONT; ctx.fillStyle=P.ink;
  const msg=tutMsg();
  const lines=wrapText(msg,cw-44,"700 14px "+FONT);
  for(let i=0;i<lines.length;i++) ctx.fillText(lines[i],cx+20,cy+54+i*22);
  ctx.restore();

  // 进度点
  for(let i=0;i<TUT_STEPS;i++){
    ctx.beginPath(); ctx.arc(cx+22+i*13,cy+ch-22,4,0,TAU);
    ctx.fillStyle=i<T.step?P.orange:"rgba(36,28,24,.16)"; ctx.fill();
  }

  if(T.step===4){
    uiBtn("开始第 1 关",cx+cw-150,cy+ch-40,130,34,function(){ endTut(true); },true);
  }else{
    uiBtn("跳过",SAFE_ON?12:W-84,SAFE_ON?HUD_Y:20,64,32,function(){ endTut(false); },false);
  }
}

/* ===================== 橱柜商城 ===================== */
const ACTIONS=[
  {id:"lick",name:"舔爪",price:80,desc:"闲下来就开始舔，越舔越香"},
  {id:"stretch",name:"伸懒腰",price:140,desc:"一伸就是三秒，尾巴跟着打卷"},
  {id:"yawn",name:"打哈欠",price:200,desc:"张嘴能看见后槽牙，传染性极强"},
  {id:"hop",name:"原地蹦",price:260,desc:"高兴就蹦两下，落地还带土"},
  {id:"pounceA",name:"扑蝴蝶",price:320,desc:"扑过去抱了个空，蝴蝶飞走了"}
];
const SHOP={tab:0,t:0};
/* 衣橱顶上的试演台：选中的动作在这里当场演一遍 */
const SHOPDEMO={id:null,start:0};

function ownedKey(){ return "act"; }
function shopList(){ return ACTIONS; }
function isOwned(id){
  const o=(save.owned&&save.owned[ownedKey()])||[];
  return o.indexOf(id)>=0;
}
function isUsing(id){
  return save.catAct===id;
}
function own(id){
  if(!save.owned) save.owned={cat:["orange"],fish:["fish"],act:[]};
  const k=ownedKey();
  if(!save.owned[k]) save.owned[k]=[];
  if(save.owned[k].indexOf(id)<0) save.owned[k].push(id);
  persist();
}
function equip(id){
  save.catAct=id; playPerk(id);
  SHOPDEMO.id=id; SHOPDEMO.start=Game.t;
  persist();
  Sfx.step();
}
function buy(id,price){
  if(save.bones<price){ Sfx.deny(); toast("鱼骨不够，去抢两关"); return; }
  save.bones-=price;
  own(id); equip(id);
  Sfx.unlock(); Sfx.coin();
  toast("已解锁");
}
function openShop(){ Scene="shop"; SHOP.tab=0; Sfx.openPanel(); }

function fitText(t,maxW,font){
  ctx.save(); ctx.font=font;
  if(ctx.measureText(t).width<=maxW){ ctx.restore(); return t; }
  let s2=t;
  while(s2.length>1&&ctx.measureText(s2+"…").width>maxW) s2=s2.slice(0,-1);
  ctx.restore();
  return s2+"…";
}

function drawBrandTop(){
  if(SAFE_ON) return;   /* 真机这一行落在状态栏/胶囊按钮区，放不了，直接不画 */
  ctx.save();
  ctx.font="800 11px "+FONT; ctx.textAlign="center"; ctx.textBaseline="middle";
  ctx.fillStyle="rgba(36,28,24,.34)";
  ctx.fillText("不许抢我的鱼 · 水面抢鱼",W/2,24);
  ctx.restore();
}

function drawShop(){
  HITS.length=0;
  ctx.fillStyle="#FDF6E8"; ctx.fillRect(0,0,W,H);
  ctx.save(); ctx.globalAlpha=.5;
  for(let ix=0;ix<W;ix+=36){
    for(let iy=0;iy<H;iy+=36){
      if(((ix/36)+(iy/36))%2===0){ ctx.fillStyle="rgba(36,28,24,.035)"; ctx.fillRect(ix,iy,18,18); }
    }
  }
  ctx.restore();
  drawBrandTop();
  sticker(SHOP.tab===0?"猫咪小动作":"猫咪的声音",W*.5,86,Math.min(W*.105,36),P.orange);

  const list=shopList();
  const rowH=list.length>5?52:64, footH=70;
  /* 动作页：试演台 146 + 动作行；音效页：说明条 + 3×3 声音格子 */
  const headH=(SHOP.tab===0)?(92+152):410;
  const bodyH=(SHOP.tab===0)?(list.length*rowH):0;
  const w=Math.min(W-24,430);
  const h=Math.min(headH+bodyH+footH,H-176);
  const x=(W-w)/2, y=Math.max(112,(H-h)/2);
  uiCard(x,y,w,h);

  ctx.save();
  ctx.textAlign="left"; ctx.textBaseline="middle";
  ctx.fillStyle=P.ink; ctx.font="900 19px "+FONT;
  ctx.fillText(SHOP.tab===0?("货架 · "+list.length+" 件"):"声音柜 · "+VOICES.length+" 段",x+18,y+30);
  ctx.textAlign="right"; ctx.font="900 13px "+FONT; ctx.fillStyle="#C97B2E";
  ctx.fillText("鱼骨 "+save.bones,x+w-18,y+30);
  ctx.restore();

  const tabs=["猫动作","猫音效"];
  const tw=Math.min(104,w-36);
  for(let i=0;i<tabs.length;i++){
    const tx=x+18+i*(tw+8), ty=y+50;
    ctx.save();
    ctx.beginPath(); rr(ctx,tx,ty,tw,32,16);
    ctx.fillStyle=SHOP.tab===i?P.orange:"rgba(36,28,24,.07)"; ctx.fill();
    if(SHOP.tab===i){ ctx.lineWidth=2.4; ctx.strokeStyle=P.ink; ctx.stroke(); }
    ctx.font="800 12.5px "+FONT; ctx.textAlign="center"; ctx.textBaseline="middle";
    ctx.fillStyle=SHOP.tab===i?"#FFF6E8":"rgba(36,28,24,.7)";
    ctx.fillText(tabs[i],tx+tw/2,ty+17);
    ctx.restore();
    HITS.push({x:tx,y:ty,w:tw,h:32,fn:(function(i){ return function(){ SHOP.tab=i; Sfx.step(); }; })(i)});
  }

  if(SHOP.tab===1){ drawVoicePanel(x+18,y+90,w-36); }

  /* 试演台：150 高才装得下一只看得清动作的猫 */
  if(SHOP.tab===0){ drawActStage(x+18,y+90,w-36,146); }

  const lx=x+18, lw=w-36;
  const bw2=84, bx2=lx+lw-bw2-8;
  const textW=bx2-(lx+74)-10;
  const ly=y+headH;
  for(let i=0;(SHOP.tab===0)&&i<list.length;i++){
    const it=list[i], ry=ly+i*rowH;
    const owned=isOwned(it.id), using=isUsing(it.id);
    ctx.save();
    ctx.beginPath(); rr(ctx,lx,ry,lw,rowH-10,14);
    ctx.fillStyle= using?"rgba(242,193,78,.28)":"rgba(36,28,24,.045)";
    ctx.fill();
    if(using){ ctx.lineWidth=2.4; ctx.strokeStyle="rgba(36,28,24,.5)"; ctx.stroke(); }
    ctx.restore();
    /* 点整行就在试演台里演这个动作（按钮区后压，点按钮不会误触） */
    HITS.push({x:lx,y:ry,w:lw-96,h:rowH-10,fn:(function(id){ return function(){
      /* 试演台只演动作，不出声：猫叫挪到「猫音效」页单独试听 */
      SHOPDEMO.id=id; SHOPDEMO.start=Game.t-(HOME_ACT_DUR[id]||1.6)*.42;
      Sfx.step();
    }; })(it.id)});

    const px=lx+40, py=ry+(rowH-10)/2;
    ctx.save();
    if(!owned) ctx.globalAlpha=.5;
    drawActIcon(px,py,it.id);
    ctx.restore();

    ctx.save();
    ctx.textAlign="left"; ctx.textBaseline="middle";
    ctx.font="900 14px "+FONT; ctx.fillStyle=P.ink;
    ctx.fillText(it.name,lx+74,ry+21);
    ctx.font="600 11.5px "+FONT; ctx.fillStyle="rgba(36,28,24,.5)";
    ctx.fillText(fitText(it.desc,textW,"600 11.5px "+FONT),lx+74,ry+40);
    ctx.restore();

    const by2=ry+(rowH-10)/2-16;
    if(using) uiBtn("使用中",bx2,by2,bw2,32,function(){},false);
    else if(owned) uiBtn("换上",bx2,by2,bw2,32,function(){ equip(it.id); },true);
    else uiBtn(it.price+" 骨",bx2,by2,bw2,32,function(){ buy(it.id,it.price); },false);
  }

  uiBtn("返回",x+w/2-62,y+h-56,124,40,function(){ Sfx.back(); goHome(); },false);
}

function actName(id){
  for(let i=0;i<ACTIONS.length;i++) if(ACTIONS[i].id===id) return ACTIONS[i].name;
  return "待机";
}

/* ---------- 猫的声音：一段一个场景，能在声音柜里试听、单独关掉 ---------- */
const VOICES=[
  {id:"meow",name:"喵",tag:"抢到鱼",scene:"抢到鱼、连击给奖励时轻轻叫一声"},
  {id:"mrrp",name:"咕噜喵",tag:"开局",scene:"开局进关，它先仰头跟你打个招呼，像在说“又来抢啊”"},
  {id:"ha",name:"喵呜",tag:"被抢",scene:"它把你的鱼抢走时，得意地短叫两声"},
  {id:"huh",name:"嗯——",tag:"连抢",scene:"你连着抢它的鱼，它开始不耐烦"},
  {id:"hiss",name:"哈气",tag:"炸毛",scene:"连击冲到 10 以上，它炸毛警告你别太过分"},
  {id:"purr",name:"呼噜",tag:"通关",scene:"通关结算，它认输，呼噜着蹭你"},
  {id:"yowl",name:"嗷呜",tag:"失败",scene:"时间到没抢够，它拖长音冲你抗议"},
  {id:"lick",name:"啧",tag:"点猫",scene:"首页点猫、它演舔爪时的啧、啧两声"}
];
const VOICE_ST={id:"meow",t:0};

/* 声音柜：上面一条"当前这段是什么、用在哪"，下面 3×3 的声音格子 */
function drawVoicePanel(x,y,w){
  const cellW=(w-16)/3, cellH=76, rowGap=8;
  const cur=voiceById(VOICE_ST.id)||VOICES[0];
  /* 说明条 */
  ctx.save();
  ctx.beginPath(); rr(ctx,x,y,w,56,14);
  ctx.fillStyle="rgba(36,28,24,.05)"; ctx.fill();
  ctx.lineWidth=1.8; ctx.strokeStyle="rgba(36,28,24,.16)"; ctx.stroke();
  ctx.textAlign="left"; ctx.textBaseline="middle";
  ctx.font="900 15px "+FONT; ctx.fillStyle=P.ink;
  ctx.fillText(cur.name,x+14,y+18);
  ctx.font="600 11.5px "+FONT; ctx.fillStyle="rgba(36,28,24,.58)";
  ctx.fillText(fitText(cur.scene,w-98,"600 11.5px "+FONT),x+14,y+39);
  ctx.restore();
  /* 开关：管的就是上面这段 */
  const on=!(save.voiceOff&&save.voiceOff[cur.id]);
  uiBtn(on?"开着":"已关",x+w-72,y+13,60,30,function(){
    save.voiceOff=save.voiceOff||{};
    if(on) save.voiceOff[cur.id]=1; else delete save.voiceOff[cur.id];
    persist(); Sfx.step();
    if(!on) CatVoice.play(cur.id,1,true);
  },on);

  /* 3×3 格子 */
  for(let i=0;i<VOICES.length;i++){
    const v=VOICES[i], col=i%3, row=(i/3)|0;
    const cx0=x+col*(cellW+8), cy0=y+64+row*(cellH+rowGap);
    const sel=VOICE_ST.id===v.id, off=(save.voiceOff&&save.voiceOff[v.id]);
    ctx.save();
    ctx.beginPath(); rr(ctx,cx0,cy0,cellW,cellH,12);
    ctx.fillStyle= sel?"rgba(242,193,78,.30)":"rgba(36,28,24,.05)";
    ctx.fill();
    ctx.lineWidth=sel?2.4:1.6;
    ctx.strokeStyle=sel?"rgba(36,28,24,.55)":"rgba(36,28,24,.14)";
    ctx.stroke();
    ctx.textAlign="left"; ctx.textBaseline="middle";
    ctx.font="900 13.5px "+FONT; ctx.fillStyle=off?"rgba(36,28,24,.32)":P.ink;
    ctx.fillText(v.name,cx0+10,cy0+24);
    /* 格子里只放两三个字的场景标签，完整说明看上面那条 */
    ctx.font="900 10.5px "+FONT; ctx.fillStyle=off?"rgba(36,28,24,.2)":"#C97B2E";
    ctx.fillText(v.tag,cx0+10,cy0+44);
    /* 小喇叭 / 静音 */
    ctx.font="900 12px "+FONT; ctx.textAlign="right";
    ctx.fillStyle=off?"rgba(36,28,24,.28)":"#C97B2E";
    ctx.fillText(off?"静音":"▶",cx0+cellW-10,cy0+cellH-14);
    ctx.restore();
    HITS.push({x:cx0,y:cy0,w:cellW,h:cellH,fn:(function(id){ return function(){
      VOICE_ST.id=id; Sfx.step();
      save.voiceOff=save.voiceOff||{};
      if(save.voiceOff[id]) delete save.voiceOff[id];   /* 点一下顺带把它打开 */
      persist();
      CatVoice.play(id,1,true);
    }; })(v.id)});
  }
}
function voiceById(id){
  for(let i=0;i<VOICES.length;i++) if(VOICES[i].id===id) return VOICES[i];
  return null;
}
/* 试演台的播放头：按选中的动作循环播，播完停一拍再来 */
function shopDemoState(){
  const ids=ACTIONS.map(function(a){ return a.id; });
  let id=SHOPDEMO.id||save.catAct||ids[0];
  if(ids.indexOf(id)<0) id="stretch";
  const dur=HOME_ACT_DUR[id]||1.6;
  if(SHOPDEMO.id!==id||!SHOPDEMO.start){ SHOPDEMO.id=id; SHOPDEMO.start=Game.t; }
  let el=Game.t-SHOPDEMO.start;
  if(el>dur+1.2){ SHOPDEMO.start=Game.t; el=0; }
  return {id:id,k:clamp(el/dur,0,1)};
}
function drawActStage(x,y,w,h){
  const demo=shopDemoState();
  ctx.save();
  ctx.beginPath(); rr(ctx,x,y,w,h,14); ctx.clip();
  const g=ctx.createLinearGradient(0,y,0,y+h);
  g.addColorStop(0,"#FBF3E3"); g.addColorStop(.49,"#EFDDBA");
  g.addColorStop(.50,"#2E857D"); g.addColorStop(1,"#123F40");
  ctx.fillStyle=g; ctx.fillRect(x,y,w,h);
  /* 水线 */
  const wy=y+h*.50;
  ctx.save(); ctx.strokeStyle="rgba(247,235,214,.92)"; ctx.lineWidth=2.4; ctx.lineCap="round";
  ctx.beginPath();
  for(let ix=0;ix<=w;ix+=8){
    const yy=wy+Math.sin(ix*.06+Game.t*1.6)*1.6;
    if(ix===0) ctx.moveTo(x+ix,yy); else ctx.lineTo(x+ix,yy);
  }
  ctx.stroke(); ctx.restore();
  /* 水草剪影 */
  for(let i=0;i<5;i++){
    const bx=x+w*(.09+i*.21), hh=h*(.22+.16*Math.abs(Math.sin(i*1.7)));
    ctx.save(); ctx.globalAlpha=.30; ctx.strokeStyle="#3E8156"; ctx.lineWidth=2.6; ctx.lineCap="round";
    ctx.beginPath(); ctx.moveTo(bx,y+h-4);
    ctx.quadraticCurveTo(bx+Math.sin(Game.t*1.2+i)*5,y+h-hh*.6,bx+Math.sin(Game.t*1.2+i)*9,y+h-hh);
    ctx.stroke(); ctx.restore();
  }
  /* 猫 */
  /* 猫：台子只有 88 高时猫才 60 像素，动作根本看不清，现在放宽到 0.62 */
  const sc=clamp(h*.0084,.20,.62);
  const groundY=y+h*.94;
  const pose=actPose(demo.id,demo.k,{x:26,baseX:0});
  ctx.save(); ctx.globalAlpha=.16; ctx.fillStyle="#0C2E33";
  ellipse(ctx,x+w*.5+pose.dx*sc,groundY+2*sc,34*sc,6*sc); ctx.fill(); ctx.restore();
  const c=Game.cat, old={tilt:c.headTilt,lean:c.lean,sq:c.squash,flip:c.flip};
  ctx.save();
  ctx.translate(x+w*.5+pose.dx*sc,groundY+pose.dy*sc);
  ctx.scale(sc,sc);
  c.flip=false; c.lean=pose.lean; c.squash=pose.sy;
  if(pose.tilt!=null) c.headTilt=pose.tilt;
  Game.poseHold=pose.pose;
  drawCat(c,save.catSkin);
  Game.poseHold=null;
  ctx.restore();
  c.headTilt=old.tilt; c.lean=old.lean; c.squash=old.sq; c.flip=old.flip;
  /* 试演台只给舔爪补舌头：打哈欠的张嘴在图集 yawn 帧上，再叠一张就是两张嘴 */
  if(demo.id==="lick") drawActMouthAt(demo.id,demo.k,clamp(Game.t-SHOPDEMO.start,0,99),
                 x+w*.5+pose.dx*sc,groundY+pose.dy*sc,sc);
  ctx.restore();
  /* 边框 + 角标 */
  ctx.save();
  ctx.beginPath(); rr(ctx,x,y,w,h,14);
  ctx.lineWidth=2.2; ctx.strokeStyle="rgba(36,28,24,.32)"; ctx.stroke();
  ctx.font="900 11px "+FONT; ctx.textAlign="left"; ctx.textBaseline="middle";
  ctx.fillStyle="rgba(36,28,24,.72)";
  ctx.fillText("试演 · "+actName(demo.id),x+12,y+14);
  ctx.textAlign="right"; ctx.fillStyle="rgba(36,28,24,.34)";
  ctx.font="700 10.5px "+FONT;
  ctx.fillText("点这里换动作",x+w-12,y+14);
  ctx.restore();
  HITS.push({x:x,y:y,w:w,h:h,fn:function(){
    const ids=ACTIONS.map(function(a){ return a.id; });
    const cur=SHOPDEMO.id||save.catAct||ids[0];
    const nx=ids[(ids.indexOf(cur)+1)%ids.length];
    SHOPDEMO.id=nx; SHOPDEMO.start=Game.t-(HOME_ACT_DUR[nx]||1.6)*.42;
    Sfx.step();
  }});
}

function drawCatChip(x,y,id){  const s=SKIN[id]||SKIN.orange;
  ctx.save(); ctx.translate(x,y);
  // 耳朵
  ctx.beginPath(); ctx.moveTo(-15,-6); ctx.lineTo(-11,-20); ctx.lineTo(-2,-11); ctx.closePath();
  ctx.fillStyle=s.fur; ctx.fill(); ctx.lineWidth=2; ctx.strokeStyle=P.ink; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(15,-6); ctx.lineTo(11,-20); ctx.lineTo(2,-11); ctx.closePath();
  ctx.fillStyle=s.fur; ctx.fill(); ctx.stroke();
  // 脸
  if(s.blocky){
    ctx.beginPath(); rr(ctx,-14,-11,28,26,6);
  }else{
    ctx.beginPath(); ctx.arc(0,2,14,0,TAU);
  }
  ctx.fillStyle=s.fur; ctx.fill(); ctx.lineWidth=2.2; ctx.strokeStyle=P.ink; ctx.stroke();
  if(s.muscle){
    ctx.beginPath(); ctx.ellipse(-17,10,5,4,0,0,TAU); ctx.ellipse(17,10,5,4,0,0,TAU);
    ctx.fillStyle=s.fur; ctx.fill(); ctx.stroke();
  }
  if(s.bald){
    ctx.beginPath(); ctx.ellipse(-5,-7,5,3,-.5,0,TAU);
    ctx.fillStyle="rgba(255,255,255,.7)"; ctx.fill();
  }
  ctx.beginPath(); ctx.arc(-5,0,1.8,0,TAU); ctx.arc(5,0,1.8,0,TAU);
  ctx.fillStyle=P.ink; ctx.fill();
  ctx.beginPath(); ctx.moveTo(-3,5); ctx.lineTo(3,5); ctx.lineTo(0,8); ctx.closePath();
  ctx.fillStyle="#C9645A"; ctx.fill();
  ctx.restore();
}

function drawActIcon(x,y,id){
  ctx.save();
  ctx.translate(x,y);
  ctx.beginPath(); ctx.arc(0,0,22,0,TAU);
  ctx.fillStyle="rgba(247,235,214,.95)"; ctx.fill();
  ctx.lineWidth=2.2; ctx.strokeStyle=P.ink; ctx.stroke();
  ctx.fillStyle=P.orange;
  ctx.textAlign="center"; ctx.textBaseline="middle";
  if(id==="lick"){ ctx.font="16px "+FONT; ctx.fillText("舌",0,1); }
  else if(id==="stretch"){ ctx.font="16px "+FONT; ctx.fillText("伸",0,1); }
  else if(id==="hop"){ ctx.font="16px "+FONT; ctx.fillText("蹦",0,1); }
  else if(id==="pounceA"){ ctx.font="16px "+FONT; ctx.fillText("蝶",0,1); }
  else { ctx.font="16px "+FONT; ctx.fillText("哈",0,1); }
  ctx.restore();
}

/* 猫动作 */
const PERK_DUR={lick:1.2,stretch:1.4,yawn:1.6};
function playPerk(id){
  if(!id) return;
  if(BODY_ACTS[id]){ startHomeAct(id); return; }   /* 蹦 / 扑蝶这类有位移的动作交给首页状态机 */
  Game.perk={id:id,t:PERK_DUR[id]||1.2,dur:PERK_DUR[id]||1.2};
  if(id==="lick") Sfx.lick();
  else if(id==="stretch") Sfx.boing();
}
function updatePerk(dt){
  const p=Game.perk;
  if(!p) return;
  p.t-=dt;
  if(p.t<=0) Game.perk=null;
}
function drawPerk(){
  const p=Game.perk;
  if(!p) return;
  const m=mouthPos(), k=1-clamp(p.t/p.dur,0,1);
  ctx.save();
  ctx.globalAlpha=Math.min(1,p.t*2.2);
  if(p.id==="lick"){
    ctx.beginPath(); ellipse(ctx,m.x+3,m.y+7+Math.sin(k*Math.PI*4)*2,6,9);
    ctx.fillStyle="#E86A78"; ctx.fill();
    ctx.lineWidth=1.8; ctx.strokeStyle=P.ink; ctx.stroke();
  }else if(p.id==="stretch"){
    const yy=mouthPos().y-96;
    ctx.beginPath();
    ctx.moveTo(m.x-40,yy); ctx.quadraticCurveTo(m.x,yy-22,m.x+40,yy);
    ctx.lineWidth=3; ctx.strokeStyle="rgba(226,84,63,.75)";
    ctx.setLineDash([5,6]); ctx.stroke(); ctx.setLineDash([]);
  }
  ctx.restore();
}

/* ===================== 对局 ===================== */
function hudPill(x,y,w,h,text,fill){
  ctx.beginPath(); rr(ctx,x,y,w,h,h/2);
  ctx.fillStyle=fill||"rgba(255,251,242,.94)"; ctx.fill();
  ctx.lineWidth=2.5; ctx.strokeStyle=P.ink; ctx.stroke();
  ctx.fillStyle=P.ink;
  ctx.font="900 13.5px "+FONT;
  ctx.textAlign="center"; ctx.textBaseline="middle";
  ctx.fillText(text,x+w/2,y+h/2+1);
}
function drawPlayHUD(){
  ctx.save();
  hudPill(12,HUD_Y,116,32,"第 "+Game.level+" 关  "+Game.caught+"/"+(Game.target||6));
  hudPill(12,HUD_Y2,98,30,"连击 ×"+Game.combo, Game.combo>=2?"#F2C14E":"rgba(255,251,242,.94)");
  hudPill(BONES_X,BONES_Y,80,BONES_H,"鱼骨 "+save.bones);
  const tw=W-24, ty=TY;
  ctx.beginPath(); rr(ctx,12,ty,tw,12,6);
  ctx.fillStyle="rgba(36,28,24,.14)"; ctx.fill();
  const p=clamp(Game.tLeft/Game.total,0,1);
  if(p>.01){
    ctx.beginPath(); rr(ctx,12,ty,Math.max(8,tw*p),12,6);
    ctx.fillStyle=Game.tLeft<=10?P.red:"#3E9C7F"; ctx.fill();
  }
  ctx.beginPath(); rr(ctx,12,ty,tw,12,6);
  ctx.lineWidth=2.6; ctx.strokeStyle=P.ink; ctx.stroke();
  if(Game.timeFlash>0){
    ctx.save();
    ctx.globalAlpha=Math.min(1,Game.timeFlash*1.6);
    ctx.beginPath(); rr(ctx,12,ty,tw,12,6);
    ctx.lineWidth=4.5; ctx.strokeStyle=P.red; ctx.stroke();
    ctx.restore();
  }
  ctx.font="900 12.5px "+FONT; ctx.fillStyle=P.ink;
  ctx.textAlign="right"; ctx.textBaseline="alphabetic";
  ctx.fillText(Math.max(0,Math.ceil(Game.tLeft))+"s",W-12,ty-6);
  ctx.restore();

  if(Game.introT>0&&Game.mode==="play"){
    const a=Math.min(1,Game.introT*1.7);
    /* 横幅靠左放：右边要给姜太公和那根鱼竿让位，以前居中会把竿从卡片中间切断 */
    const bwd=Math.min(W-118,268), bhd=84, bxd=12, byd=TY+18;
    const ch=chapterOf(Game.level), meta=levelMeta(Game.level);
    const bx2=bxd+bwd/2;
    ctx.save();
    ctx.globalAlpha=a;
    ctx.beginPath(); rr(ctx,bxd,byd,bwd,bhd,18);
    ctx.fillStyle="rgba(20,32,30,.93)"; ctx.fill();
    ctx.lineWidth=3; ctx.strokeStyle="rgba(242,193,78,.85)"; ctx.stroke();
    ctx.textAlign="center"; ctx.textBaseline="middle";
    ctx.font="800 11px "+FONT; ctx.fillStyle="rgba(247,235,214,.62)";
    ctx.fillText("第 "+Game.level+" 关 · "+ch.name+" "+ch.mark,bx2,byd+17);
    ctx.font="900 23px "+FONT; ctx.fillStyle="#FFF6E8";
    ctx.fillText(meta.name,bx2,byd+43);
    ctx.font="700 11.5px "+FONT; ctx.fillStyle="#F2C14E";
    ctx.fillText(meta.tag,bx2,byd+66);
    ctx.restore();
  }

  if(Game.toastT>0){
    ctx.save();
    ctx.globalAlpha=Math.min(1,Game.toastT*2);
    ctx.font="800 13px "+FONT; ctx.textAlign="center"; ctx.textBaseline="middle";
    const w2=ctx.measureText(Game.toastText).width+34;
    ctx.beginPath(); rr(ctx,W/2-w2/2,H*.30,w2,34,17);
    ctx.fillStyle="rgba(20,32,30,.9)"; ctx.fill();
    ctx.fillStyle=P.cream; ctx.fillText(Game.toastText,W/2,H*.30+1);
    ctx.restore();
  }

  /* 暂停（只在对局里出现，随时能退） */
  if(Game.mode==="play"&&!Game.paused){
    const bx=W-136, by=SAFE_ON?HUD_Y:12, bw=36, bh=32;
    HITS.push({x:bx-6,y:by-8,w:bw+12,h:bh+16,fn:function(){ Sfx.step(); Game.paused=true; Portal.stop(); }});
    ctx.save();
    ctx.beginPath(); rr(ctx,bx,by,bw,bh,16);
    ctx.fillStyle="rgba(255,251,242,.94)"; ctx.fill();
    ctx.lineWidth=2.5; ctx.strokeStyle=P.ink; ctx.stroke();
    ctx.beginPath();
    rr(ctx,bx+12,by+9,4.5,14,2); ctx.fillStyle=P.ink; ctx.fill();
    rr(ctx,bx+20,by+9,4.5,14,2); ctx.fill();
    ctx.restore();
  }
}

/* 暂停面板：继续 / 重来 / 回家 */
function drawPause(){
  ctx.fillStyle="rgba(36,28,24,.55)"; ctx.fillRect(0,0,W,H);
  const w=Math.min(W-56,330), h=272, x=(W-w)/2, y=(H-h)/2;
  uiCard(x,y,w,h);
  const cx=x+w/2;
  ctx.save();
  ctx.textAlign="center"; ctx.textBaseline="middle";
  ctx.fillStyle=P.ink; ctx.font="900 22px "+FONT;
  ctx.fillText("歇一下",cx,y+42);
  ctx.font="600 12.5px "+FONT; ctx.fillStyle="rgba(36,28,24,.58)";
  ctx.fillText("猫也停了，时间不走",cx,y+70);
  ctx.font="700 12px "+FONT; ctx.fillStyle="rgba(36,28,24,.40)";
  ctx.fillText("第 "+Game.level+" 关 · 还剩 "+Math.ceil(Game.tLeft)+" 秒 · 已抢 "+Game.caught+"/"+(Game.target||6),cx,y+94);
  ctx.restore();

  uiBtn("继续抢",x+26,y+116,w-52,48,function(){ Sfx.step(); Game.paused=false; Portal.start(); },true);
  uiBtn("重来本关",x+26,y+172,w-52,40,function(){ Sfx.step(); Game.paused=false; startLevel(Game.level); },false);
  const phw=(w-52-10)/2;
  uiBtn("回家",x+26,y+220,phw,36,function(){ Sfx.step(); Game.paused=false; goHome(); },false);
  uiBtn(save.muted?"声音关":"声音开",x+26+phw+10,y+220,phw,36,function(){
    save.muted=!save.muted; persist(); Sfx.setMuted(!!save.muted);
    if(!save.muted) Sfx.pop();
  },false);
}

function drawPlay(dt){
  drawBG(Game.t);
  drawPond(dt);
  drawNearBank();         /* 猫站的近岸浅滩：脚落在沙上，人才信它是岸上探身去抢 */
  drawFarShore();         /* 两岸之间那条远景岸线：把左沙洲和右土坡连成同一条对岸 */
  drawAngler();           /* 钓鱼的老头在鱼和猫后面：猫从他前面走过去才正常 */
  drawBasket();
  drawFishAll("under");   /* 水里游的鱼压在猫下面：猫在岸边更靠前，水里那层不该糊在猫身上 */
  drawRodLine();          /* 鱼线压在鱼身上，鱼才像"被钩着提上来的" */
  drawCatScene(dt);
  drawFishAll("over");    /* 被提出水面/飞走的鱼画在猫之上：跳起来的鱼得看得见、点得到 */
  drawBonePile();
  drawShadowLayer();
  drawPawLayer();
  drawParticles();
  drawFloaters();
  if(Game.mode==="play"){ drawComboFish(); drawHint(); }
  drawPlayHUD();
  if(Game.paused) drawPause();
}

/* ===================== 结算 / 失败 ===================== */
function drawClear(){
  HITS.length=0;
  ctx.fillStyle="rgba(36,28,24,.45)"; ctx.fillRect(0,0,W,H);
  const w=Math.min(W-32,400), h=clamp(Math.round(H*.70),432,476);
  const x=(W-w)/2, y=(H-h)/2;
  uiCard(x,y,w,h);
  const cx=x+w/2, st=Game.resStars||1, lv=Game.level;
  const meta=levelMeta(lv), nextMeta=lv<LEVEL_N?levelMeta(lv+1):null;

  ctx.save();
  ctx.textAlign="center"; ctx.textBaseline="middle";
  for(let i=0;i<3;i++){
    ctx.font=Math.round(Math.min(w*.12,40))+"px "+FONT;
    ctx.fillStyle=i<st?"#F2C14E":"rgba(36,28,24,.13)";
    const k=i===st-1?1+Math.min(.18,(Game.comboPop||0)*.06):1;
    ctx.save(); ctx.translate(cx+(i-1)*Math.min(w*.15,46),y+48); ctx.scale(k,k);
    ctx.fillText("★",0,0); ctx.restore();
  }
  ctx.fillStyle=P.ink; ctx.font="900 21px "+FONT;
  ctx.fillText("第 "+lv+" 关 · "+meta.name,cx,y+92);
  ctx.font="800 12px "+FONT; ctx.fillStyle="#C97B2E";
  ctx.fillText(st===3?"猫一条都没抢到":(st===2?"差一点就三星":(st===1?"过是过了，有点险":"过关")),cx,y+114);
  ctx.font="600 12px "+FONT; ctx.fillStyle="rgba(36,28,24,.60)";
  ctx.fillText("抢到 "+Game.caught+"/"+(Game.target||6)+" 条 · 猫抢走 "+Game.catBones+" 条 · 挣脱 "+Game.crit+" 次",cx,y+136);

  ctx.beginPath(); ctx.setLineDash([5,6]);
  ctx.moveTo(x+34,y+156); ctx.lineTo(x+w-34,y+156);
  ctx.strokeStyle="rgba(36,28,24,.20)"; ctx.lineWidth=2; ctx.stroke();
  ctx.setLineDash([]);

  const rec=saveRecText();
  const rewardLabel="本关奖励"+(Game.resFirst?"·首通":"")+(Game.resGift?"·宝箱":"")+(Game.resCombo?"·连击":"");
  const rows=[
    [rewardLabel,"+鱼骨 "+(Game.resGain||(10+st*10))+(Game.resCombo?"（含连击 "+Game.resCombo+"）":"")],
    ["本关最高连击","×"+Game.maxCombo],
    ["通关进度",rec.done+"/"+LEVEL_N+"  ★"+rec.starSum],
    ["累计抢鱼",rec.catches+" 条"]
  ];
  ctx.textAlign="left"; ctx.font="700 12.5px "+FONT;
  for(let i=0;i<rows.length;i++){
    const ry=y+174+i*22;
    ctx.fillStyle="rgba(36,28,24,.45)"; ctx.fillText(rows[i][0],x+38,ry);
    ctx.textAlign="right"; ctx.fillStyle=P.ink; ctx.fillText(rows[i][1],x+w-38,ry);
    ctx.textAlign="left";
  }

  if(st<3){
    const tip=Game.catBones>0?"三星提示：一条都别让猫吃到":(Game.crit<1?"三星提示：至少 1 次临界挣脱":"三星提示：再快 0.1 秒");
    ctx.font="600 11px "+FONT; ctx.fillStyle="rgba(226,84,63,.85)";
    ctx.textAlign="center"; ctx.fillText(tip,cx,y+258);
  }else{
    ctx.font="700 11px "+FONT; ctx.fillStyle="rgba(62,156,127,.95)";
    ctx.textAlign="center"; ctx.fillText("三星到手 · 这关完胜，直接去下一关",cx,y+258);
  }

  /* 下一关预告：给「再来一关」一个具体理由 */
  const py2=y+h-166;
  ctx.beginPath(); rr(ctx,x+30,py2,w-60,44,12);
  ctx.fillStyle="rgba(242,193,78,.16)"; ctx.fill();
  ctx.lineWidth=2; ctx.strokeStyle="rgba(201,123,46,.45)"; ctx.stroke();
  ctx.textAlign="center";
  if(nextMeta){
    ctx.font="800 10.5px "+FONT; ctx.fillStyle="rgba(36,28,24,.55)";
    ctx.fillText("下一关 · 第 "+(lv+1)+" 关 · "+chapterOf(lv+1).name,cx,py2+13);
    ctx.font="900 13.5px "+FONT; ctx.fillStyle=P.ink;
    ctx.fillText(nextMeta.tag,cx,py2+32);
  }else{
    ctx.font="800 10.5px "+FONT; ctx.fillStyle="rgba(36,28,24,.55)";
    ctx.fillText("12 关全部通关",cx,py2+13);
    ctx.font="900 14px "+FONT; ctx.fillStyle=P.ink;
    ctx.fillText(rec.starSum>=36?"全三星 · 鱼塘霸主":"回头刷满三星，宝箱还能补",cx,py2+32);
  }
  ctx.restore();

  const bw=w-56, bw4=(bw-24)/4;
  uiBtn(nextMeta?"进入第 "+(lv+1)+" 关":"回到路线",x+28,y+h-110,bw,46,function(){
    Sfx.step();
    if(Game.level>=LEVEL_N){ openMap(); return; }
    startLevel(Game.level+1);
  },true);
  uiBtn(st<3?"刷三星":"重打本关",x+28,y+h-54,bw4,38,function(){ Sfx.step(); startLevel(Game.level); },false);
  uiBtn("翻倍",x+28+bw4+8,y+h-54,bw4,38,claimDouble,false);
  uiBtn("晒成绩",x+28+(bw4+8)*2,y+h-54,bw4,38,function(){ Sfx.step(); shareScore(); },false);
  uiBtn("路线",x+28+(bw4+8)*3,y+h-54,bw4,38,function(){ Sfx.step(); openMap(); },false);
  /* 翻倍按钮的角标：还能领就亮一个红点，领过划掉 */
  if(Game.resDoubleAvail&&!Game.resDouble){
    const dx=x+28+bw4+8+bw4-9, dy=y+h-54+9;
    ctx.beginPath(); ctx.arc(dx,dy,4.5,0,Math.PI*2);
    ctx.fillStyle="#E2543F"; ctx.fill();
  }
}
function drawOver(){
  HITS.length=0;
  ctx.fillStyle="rgba(36,28,24,.45)"; ctx.fillRect(0,0,W,H);
  const showAd=!Game.adUsed;
  const w=Math.min(W-32,400), h=showAd?344:288;
  const x=(W-w)/2, y=(H-h)/2;
  uiCard(x,y,w,h);
  const cx=x+w/2, tg=Game.target||6, gap=Math.max(0,tg-Game.caught);
  const lost=Game.catBones*(Game.penalty||0);

  ctx.save();
  ctx.textAlign="center"; ctx.textBaseline="middle";
  ctx.fillStyle=P.ink; ctx.font="900 22px "+FONT;
  ctx.fillText(lost>=8?"时间被猫吃光了":"时间到了",cx,y+56);
  ctx.font="600 12.5px "+FONT; ctx.fillStyle="rgba(36,28,24,.66)";
  ctx.fillText("目标 "+tg+" 条，你抢到 "+Game.caught+" 条，还差 "+gap+" 条",cx,y+88);
  ctx.font="700 12px "+FONT; ctx.fillStyle="rgba(36,28,24,.42)";
  ctx.fillText("猫抢走 "+Game.catBones+" 条，倒计时扣了 "+lost+" 秒 · 最高连击 ×"+Game.maxCombo,cx,y+112);
  ctx.restore();

  const bw=w-56;
  let by=y+134;
  if(showAd){
    uiBtn((AD_UNIT_ID||Portal.canReward())?"看视频 · 补 15 秒":"免费补 15 秒（本关 1 次）",x+28,by,bw,48,function(){
      Sfx.step(); showRewarded(function(state){
        if(state==="skip"){ toast("看完整条才给奖励"); return; }
        Game.adUsed=true; Game.mercy=true; Game.tLeft+=15;
        toast(state==="error"?"广告没出来，这次直接续 15 秒":"续 15 秒 · 时间回来了");
        Game.mode="play"; Game.overDelay=0; Game.tug=null; Scene="play";
        Portal.start();
        Game.paw.state="rest"; Game.paw.item=null;
        for(const f of Game.fish){
          if(f.state!=="swim"){ f.state="swim"; f.locked=false; f.feint=false; f.jt=0; }
          f.pendingJump=0; f.fakeT=0; f.scared=0;
        }
        Portal.start();
      });
    },true);
    by+=56;
  }
  const hw=(bw-10)/2;
  uiBtn("重来一次",x+28,by,bw,44,function(){ Sfx.step(); startLevel(Game.level); },showAd?false:true);
  by+=44+12;
  uiBtn("回家",x+28,by,hw,40,function(){ Sfx.step(); goHome(); },false);
  uiBtn("路线",x+28+hw+10,by,hw,40,function(){ Sfx.step(); openMap(); },false);
}

function goHome(){
  Game.mode="home"; Scene="home"; Game.paused=false;
  Portal.stop();
  Game.fish=[]; Game.deco=[]; Game.decoTimer=.15; Game.tug=null;
  Game.paw.state="rest"; Game.paw.item=null;
  setMood("cold",0);
  /* 启动时没在首页冒出来的签到提示，回到首页补冒一次 */
  if(Game.pendDaily){ toast(Game.pendDaily,2.6); Game.pendDaily=""; }
}

/* ===================== 排行榜：全服榜（在线） + 好友榜 ===================== */
/* 微信端走「云开发」：云函数 rank + scores 集合，微信里直接可用，不花钱、不用域名备案，
   免登录、免鉴权，客户端不需要配置任何域名白名单。
   网页端走 LeanCloud 国际版「开发版」：3 万请求/天、1GB 存储、免备案域名、浏览器可直连；
   填了 appId / appKey 才会开启，否则面板落到好友榜，不影响其它功能。 */
const RANK_CFG = {
  /* 微信云开发：环境 ID 与云函数名（已部署，改环境才需要动） */
  env: "cloud1-d7g53fxcufce26bb6", fn: "rank",
  /* 抖音 / 支付宝 / 网页：自建 HTTP 榜（server/rank-api.mjs），填了 base 才开启；
     两端都要在各自后台把 base 的域名加进 request 白名单（必须 https）。 */
  http: { base: "", key: "" },
  /* 网页端 LeanCloud：空着 = 未开启（有 http 榜时优先用 http） */
  appId: "", appKey: "", cls: "Score",
  limit: 50,
  base: ""            /* 调试用：指向本地 mock，如 http://127.0.0.1:8144/1.1 */
};

const Rank = { tab:0, state:"off", err:"", list:[], at:0, myRank:0, mine:null, gap:0, lastRank:0, stale:false, loadingAt:0 };

function rankBase(){
  if(RANK_CFG.base) return RANK_CFG.base.replace(/\/+$/,"");
  if(!RANK_CFG.appId) return "";
  return "https://"+String(RANK_CFG.appId).slice(0,8).toLowerCase()+".api.lncldglobal.com/1.1";
}
function rankOn(){ return !!rankBase(); }

/* 自建 HTTP 榜（抖音 / 支付宝 / 网页） */
function rankHttpBase(){
  const b=String((RANK_CFG.http&&RANK_CFG.http.base)||"").trim().replace(/\/+$/,"");
  return b;
}

/* 微信端云开发（小游戏内置 wx.cloud，基础库 2.2.3+） */
function rankCloud(){
  if(!IS_WECHAT) return null;
  try{ if(typeof wx!=="undefined" && wx.cloud) return wx.cloud; }catch(e){}
  return null;
}
function rankMode(){
  /* 微信端优先走客户端直连云数据库（理由见 cloudDb 上方注释）。
     集合没建好或权限没开时，rankFetchGo 会回落一次云函数。 */
  if(rankCloud() && RANK_CFG.env) return "db";
  if(rankHttpBase()) return "http";
  if(rankOn()) return "lean";
  return "";
}
function rankModeOn(){ return !!rankMode(); }
let cloudReady=false;
/* 不再主动预热云函数。
   排行榜读写已经全走客户端直连云数据库，云函数只剩下两个按需用途：
   直连失败时的回落、以及昵称头像的后台异步复核，两者都失败静默。
   以前 boot 里要 ping 一次，等于每次启动都白跑一趟注定超 3 秒的云函数，
   控制台每次都刷一条 145 红字，纯属自找。 */

/* 微信云开发数据库直连。
   为什么不再走云函数：免费额度下云函数超时只有 3 秒，而且这 3 秒连冷启动一起算。
   Node 16 + wx-server-sdk 冷启动就要 1.5~3 秒，再叠加一次数据库往返，
   必然超点被云端掐掉，报出来就是 "145 code exit unexpected"。
   客户端直连没有冷启动，一次查询两百毫秒量级，超时按客户端算（15 秒）。
   云函数只留给内容安全（msgSecCheck / imgSecCheck）用。 */
const RANK_DB_COL="scores";
/* 集合没建好 / 权限没开时，云开发会在控制台刷一条 database 报错。
   这类错误不是"每次都会变好"，所以记一个冷却期：判定库不可用后
   10 分钟内的读写直接跳过，不反复去撞，也就不会反复刷红字。 */
let rankDbDead=0;
function rankDbUsable(){ return Date.now()-(rankDbDead||0)>10*60*1000; }
function rankDbMark(e){
  const raw=String((e&&(e.errMsg||e.message))||e||"");
  if(/collection|not exist|not found|-502005|PERMISSION_DENIED|-502003/i.test(raw)) rankDbDead=Date.now();
  return raw;
}
function cloudDb(){
  const c=rankCloud();
  if(!c) return null;
  try{
    if(!cloudReady){ c.init({ env:RANK_CFG.env, traceUser:false }); cloudReady=true; }
    return c.database();
  }catch(e){ return null; }
}
function rankRowOf(r){
  return { id:r.uid||r._openid, n:r.name||"神秘玩家", st:r.star||0, sec:r.sec||0,
           s:r.score||0, f:r.fish||0, c:r.combo||0, a:r.avatar||"", t:r.at||0,
           me:!!(save.uid&&r.uid===save.uid) };
}
function cloudCall(data,cb){
  const c=rankCloud();
  if(!c){ cb(new Error("微信云开发不可用"),null); return; }
  try{
    if(!cloudReady){ c.init({ env:RANK_CFG.env, traceUser:false }); cloudReady=true; }
    c.callFunction({ name:RANK_CFG.fn||"rank", data:data,
      success:function(r){
        const v=(r&&r.result)||null;
        /* 云函数内部抛错时，success 里拿到的是 {errCode,errMsg}，以前一律当成"云函数返回异常"，
           真实原因被吞掉，真机上永远只看到"没连上"。这里把平台错误码原样带出去。 */
        if(v&&v.errCode){ cb(new Error(String(v.errMsg||("云函数错误码 "+v.errCode)).slice(0,160)),null); return; }
        cb(null,v);
      },
      fail:function(e){ cb(new Error(String((e&&(e.errMsg||e.message))||"云函数调用失败").slice(0,160)),null); } });
  }catch(e){ cb(e,null); }
}

/* ===================== 内容安全：昵称 + 头像 =====================
   平台审核明确要求：用户自定义昵称、头像等 UGC 必须有过滤政治有害 /
   色情 / 赌博 / 违法信息的机制。这里做三层：
     1) 本地词根表 + 字符规则：零延迟先挡明显违规，断网也有效；
     2) 微信端调用云函数 msgSecCheck(v2) / imgSecCheck：真正的内容安全接口，
        access_token 只在服务端，客户端拿不到；
     3) 云函数 submit 再验一次昵称，客户端被改包也绕过不了。
   判定违规的内容不落盘、不上榜；接口自身异常时放行（本地层已过），避免误伤正常玩家。 */
const SEC_WORDS = [
  /* 政治有害 */
  "反华","反共","法轮","台独","藏独","疆独","港独","东突","邪教","暴恐",
  /* 色情低俗 */
  "约炮","裸聊","黄片","色情","援交","一夜情","成人片","出来卖",
  /* 赌博 */
  "博彩","赌球","六合彩","时时彩","百家乐","网赌","棋牌室","开盘口",
  /* 违法违禁 */
  "代开发票","办证","枪支","弹药","迷药","冰毒","毒品","摇头丸","k粉","假钞"
];

/* 归一化：全角转半角、去空格与符号，防"赌 博""赌.博"这类简单绕过 */
function secNorm(s){
  let t=String(s==null?"":s);
  t=t.replace(/[\uFF01-\uFF5E]/g,function(ch){ return String.fromCharCode(ch.charCodeAt(0)-0xFEE0); });
  return t.toLowerCase().replace(/[\s\.\-_\*·、,，。!！?？~～|/\\'"`]+/g,"");
}
function secLocalBad(s){
  const t=secNorm(s);
  if(!t) return true;                      /* 空的或有内容的都当不合适 */
  for(let i=0;i<SEC_WORDS.length;i++){ if(t.indexOf(SEC_WORDS[i])>=0) return true; }
  if(/^[0-9_\-=.]+$/.test(t)) return true; /* 纯数字/纯符号 */
  if(/(.)\1{5,}/.test(t)) return true;     /* 同一个字连续六次以上 */
  return false;
}

/* 昵称校验：cb(ok, 干净昵称或错误提示)
   trusted=true 用于微信授权拿到的昵称：那是微信账号自带的账号名，平台已审过，
   本游戏只是展示，不再送云端复核，也不能让它被 3 秒云函数超时拖死。
   其余昵称走"本地词根表先放行 + 云端异步复核，命中才回滚"，
   云函数再慢再超时也不会卡住改名这条主流程。 */
function secNick(v,cb,trusted){
  const t=String(v==null?"":v).replace(/[\s\r\n]+/g,"").slice(0,10);
  if(!t){ cb(false,"昵称不能为空"); return; }
  if(secLocalBad(t)){ cb(false,"这个昵称不合适，换一个"); return; }
  cb(true,t);
  if(trusted) return;
  if(!IS_WECHAT||!rankCloud()) return;
  cloudCall({ op:"secText", text:t }, function(err,res){
    if(err) return;                       /* 云函数不通就算了，本地已过 */
    if(res&&res.pass===false&&res.suggest!=="error"){
      if(save.nick===t){
        save.nick="抓鱼小猫"+randi(100,999); save.nickSet=0; persist();
        rankSubmit(true);
        toast("这个昵称不合适，已换回默认名",2.8);
      }
    }
  });
}

/* 头像校验：cb(ok, 错误提示)
   和昵称同理：先用上，云端异步复核，命中才换回默认头像。
   绝不把"检查头像"这一步放在用户点授权的位置上，那会撞云函数 3 秒超时。 */
function secAvatarFile(path,cb){
  cb(true,"");
  if(!IS_WECHAT||!rankCloud()) return;
  let fs=null;
  try{ fs=WX.getFileSystemManager&&WX.getFileSystemManager(); }catch(e){}
  if(!fs||typeof fs.readFile!=="function") return;
  try{
    fs.readFile({ filePath:path, encoding:"base64",
      success:function(r){
        const b64=String((r&&r.data)||"");
        if(!b64||b64.length>1400000) return;
        cloudCall({ op:"secImage", b64:b64, ct:"image/png" }, function(err,res){
          if(err) return;
          if(res&&res.pass===false&&res.suggest!=="error"){
            save.avatar=""; save.avatarPath=""; persist();
            rankSubmit(true);
            toast("这张图不合适，已换回默认头像",3);
          }
        });
      },
      fail:function(){} });
  }catch(e){}
}

function rankInit(){
  let dirty=false;
  if(!save.uid){ save.uid="u"+Math.random().toString(36).slice(2,10); dirty=true; }
  if(!save.nick){ save.nick="抓鱼小猫"+randi(100,999); dirty=true; }
  /* 历史存档里的昵称也过一遍本地词根表：命中就重置成默认名 */
  if(save.nick && secLocalBad(save.nick)){ save.nick="抓鱼小猫"+randi(100,999); save.nickSet=0; dirty=true; }
  if(dirty) persist();
}

function rankRename(){
  const ok=function(v){
    v=String(v||"").replace(/[\s\r\n]+/g,"").slice(0,10);
    if(!v) return;
    secNick(v,function(pass,out){
      if(!pass){ toast(out||"这个昵称不合适，换一个",2.6); Sfx.back(); return; }
      save.nick=out||v; save.nickSet=1; persist(); Sfx.step();
      rankSubmit(true); rankFetch(true);
    });
  };
  if(PLATFORM==="web" && typeof window!=="undefined" && window.prompt){
    const v=window.prompt("起个名字（最多 10 个字）",save.nick||"");
    if(v!==null) ok(v);
    return;
  }
  const api=HOST.api;
  /* 小游戏没有 input 组件，wx.showModal 的 editable 只有小程序支持：
     以前走 showModal 拿到的是空 content，于是"点了改昵称没反应"。改用原生键盘。 */
  if(api && typeof api.showKeyboard==="function"){
    if(kbEdit({ value:save.nick||"", max:10, tip:"起个名字（最多 10 个字）", onOk:ok })) return;
  }
  if(api && typeof api.showModal==="function"){
    try{
      api.showModal({ title:"起个名字", editable:true, placeholderText:"最多 10 个字", content:save.nick||"",
        success:function(r){ if(r&&r.confirm) ok(r.content); } });
      return;
    }catch(e){}
  }
  toast("当前端不支持改名，去网页版改一下");
}

/* ===== 昵称输入层 =====
   小游戏只能用 wx.showKeyboard（抖音/支付宝同名接口），输入内容得自己画出来：
   键盘一弹起就盖住下半屏，卡片固定放在屏幕上部 22% 处。 */
const KB={on:false,text:"",tip:"",max:10,onOk:null,handlers:null};
function kbEdit(o){
  const api=HOST.api;
  if(!api||typeof api.showKeyboard!=="function") return false;
  KB.on=true; KB.text=String(o.value||""); KB.tip=o.tip||"输入内容";
  KB.max=o.max||10; KB.onOk=o.onOk||function(){};
  const onIn=function(r){ if(!KB.on) return; KB.text=String((r&&r.value)!=null?r.value:KB.text).slice(0,KB.max); };
  const onDone=function(r){
    if(!KB.on) return;
    const v=String((r&&r.value)!=null?r.value:KB.text);
    const cb=KB.onOk;
    kbClose();
    cb(v);
  };
  const onEnd=function(){ setTimeout(function(){ if(KB.on) kbClose(); },60); };
  KB.handlers={onIn:onIn,onDone:onDone,onEnd:onEnd};
  try{
    api.onKeyboardInput&&api.onKeyboardInput(onIn);
    api.onKeyboardConfirm&&api.onKeyboardConfirm(onDone);
    api.onKeyboardComplete&&api.onKeyboardComplete(onEnd);
    api.showKeyboard({ defaultValue:KB.text, maxLength:KB.max, multiple:false, confirmHold:false, confirmType:"done" });
  }catch(e){ kbClose(); return false; }
  return true;
}
function kbClose(){
  const api=HOST.api, hd=KB.handlers;
  KB.on=false; KB.handlers=null;
  if(hd&&api){
    try{ api.offKeyboardInput&&api.offKeyboardInput(hd.onIn); }catch(e){}
    try{ api.offKeyboardConfirm&&api.offKeyboardConfirm(hd.onDone); }catch(e){}
    try{ api.offKeyboardComplete&&api.offKeyboardComplete(hd.onEnd); }catch(e){}
  }
  try{ api&&api.hideKeyboard&&api.hideKeyboard({}); }catch(e){}
}
function drawKb(){
  if(!KB.on) return;
  ctx.save();
  ctx.fillStyle="rgba(20,14,10,.46)"; ctx.fillRect(0,0,W,H);
  const cw=Math.min(W-52,340), ch=112, cx=(W-cw)/2, cy=H*.20;
  uiCard(cx,cy,cw,ch);
  ctx.textAlign="center"; ctx.textBaseline="middle";
  ctx.font="800 11px "+FONT; ctx.fillStyle="rgba(36,28,24,.50)";
  ctx.fillText(KB.tip,cx+cw/2,cy+24);

  const t=KB.text||"";
  const show=t||"（在这里打字）";
  ctx.font="900 19px "+FONT;
  const tw=ctx.measureText(show).width;
  ctx.fillStyle=t?P.ink:"rgba(36,28,24,.28)";
  ctx.fillText(show,cx+cw/2,cy+58);
  /* 光标：跟在文字后面，闪一下让人知道在输入 */
  if(t && Math.floor(Date.now()/420)%2===0){
    const gx=cx+cw/2+tw/2+4;
    ctx.fillStyle=P.orange; ctx.fillRect(gx,cy+58-13,2.4,26);
  }
  ctx.font="800 10px "+FONT; ctx.fillStyle="rgba(36,28,24,.40)";
  ctx.fillText("键盘右上角点「完成」保存 · 最多 "+KB.max+" 个字",cx+cw/2,cy+90);
  ctx.restore();
  HITS.length=0;   /* 输入层独占领点击，别让下面的按钮被点穿 */
}

function rankHeaders(){
  return { "X-LC-Id":RANK_CFG.appId, "X-LC-Key":RANK_CFG.appKey, "Content-Type":"application/json" };
}

/* 统一网络层：小游戏走宿主 request，网页走 fetch */
function netReq(o,cb){
  const api=HOST.api, url=o.url, method=o.method||"GET", headers=o.headers||{}, body=o.body||null;
  if(PLATFORM!=="web" && api && typeof api.request==="function"){
    const cfg={ url:url, method:method, timeout:8000,
      success:function(r){ cb(null,r.data); },
      fail:function(e){ cb(new Error((e&&(e.errMsg||e.errorMessage))||"网络错误"),null); } };
    if(body) cfg.data=body;
    if(IS_ALIPAY) cfg.headers=headers; else cfg.header=headers;
    try{ api.request(cfg); }catch(e){ cb(e,null); }
    return;
  }
  if(typeof fetch==="function"){
    fetch(url,{ method:method, headers:headers, body:body?JSON.stringify(body):undefined })
      .then(function(res){ return res.text().then(function(txt){
        let d=null; try{ d=JSON.parse(txt); }catch(e){ d=txt; }
        if(res.ok) cb(null,d); else cb(new Error("HTTP "+res.status),d);
      }); })
      .catch(function(e){ cb(e,null); });
    return;
  }
  cb(new Error("当前环境没有网络能力"),null);
}

function rankNorm(d){
  const rows=(d&&d.results)||[];
  const map={}, out=[];
  for(let i=0;i<rows.length;i++){
    const r=rows[i]; if(!r) continue;
    const uid=r.uid||r.objectId||("x"+i);
    const it={ id:uid, n:String(r.name||"神秘玩家").slice(0,10),
      s:+r.score||0, st:+r.star||0, sec:+r.sec||0, f:+r.fish||0, c:+r.combo||0, t:+r.at||0 };
    if(!map[uid]||map[uid].s<it.s) map[uid]=it;
  }
  for(const k in map) out.push(map[k]);
  out.sort(function(a,b){ return (b.st-a.st)||((a.sec||1e9)-(b.sec||1e9))||(b.s-a.s); });
  return out;
}

/* 云端 / 自建榜返回的行结构统一成 {id,n,s,st,sec,f,c,t,me} */
function rankMapRows(list){
  return (list||[]).slice(0,RANK_CFG.limit).map(function(p){
    const id=String(p.id||p.uid||"");
    return { id:id, n:String(p.n||p.name||"神秘玩家").slice(0,10),
             s:+p.s||0, st:+p.st||0, sec:+p.sec||0, f:+p.f||0, c:+p.c||0, t:+p.t||0,
             a:String(p.a||p.avatar||""),
             me:!!p.me || (!!save.uid && id===save.uid) };
  });
}

/* ---------- 榜单本地缓存：网络慢时先让你看到上次的结果，而不是干等白屏 ---------- */
const RANK_CACHE_KEY="bfmcat_rankcache_v2";
function rankCacheLoad(){
  try{
    const raw=WX.getStorageSync(RANK_CACHE_KEY);
    if(!raw) return;
    const d=JSON.parse(raw);
    if(!d||!d.list||!d.list.length) return;
    if(Date.now()-(d.at||0)>6*3600*1000) return;
    Rank.list=d.list; Rank.myRank=+d.rank||0; Rank.mine=d.mine||null; Rank.gap=+d.gap||0;
    Rank.state="ok"; Rank.cachedAt=d.at||0; Rank.stale=true;
  }catch(e){}
}
function rankCacheSave(){
  try{
    if(!Rank.list||!Rank.list.length) return;
    WX.setStorageSync(RANK_CACHE_KEY, JSON.stringify({
      list:Rank.list.slice(0,RANK_CFG.limit), rank:Rank.myRank, mine:Rank.mine, gap:Rank.gap, at:Date.now()
    }));
  }catch(e){}
}
function rankAgo(ms){
  const s=Math.max(1,Math.round((Date.now()-ms)/1000));
  if(s<60) return s+" 秒前";
  if(s<3600) return Math.round(s/60)+" 分钟前";
  return Math.round(s/3600)+" 小时前";
}

/* ===== 手动刷新 =====
   榜单是"拉"出来的：星星和关卡虽然一有变化就往上写，但别人看到的那张表要靠拉。
   给一个能自己按的刷新，并且一次刷新之后锁 30 秒，别让连点把云开发打爆。 */
const RANK_CD_KEY="bfmcat_refreshat";
const RANK_REFRESH_CD=30000;
let rankRefreshAt=(function(){
  try{ return +WX.getStorageSync(RANK_CD_KEY)||0; }catch(e){ return 0; }
})();
function rankRefreshCd(){
  return Math.max(0,RANK_REFRESH_CD-(Date.now()-(rankRefreshAt||0)));
}
function rankRefreshManual(){
  if(!rankMode() && Rank.tab===0){ Sfx.back(); toast("在线榜还没开通"); return; }
  const cd=rankRefreshCd();
  if(cd>0){ Sfx.back(); toast("刷新太勤了，"+Math.ceil(cd/1000)+" 秒后再来"); return; }
  if(Rank.tab===0 && Rank.state==="loading" && Date.now()-(Rank.loadingAt||0)<4000){
    Sfx.back(); toast("正在拉最新排名，稍等一下"); return;
  }
  rankRefreshAt=Date.now();
  try{ WX.setStorageSync(RANK_CD_KEY,rankRefreshAt); }catch(e){}
  Sfx.step();
  /* 刷榜之前先把自己刚打的成绩补写上去，否则刷出来的还是"旧的自己" */
  uploadScoreSoon();
  if(Rank.tab===1){
    /* 好友榜的数据在开放数据域里：让它重新问一次微信，而不是复用上一份 */
    rankSent=false; rankSentAt=0; frErr=""; frWaitT=0;
    if(IS_WECHAT) askFriendAuth(function(){ rankSent=false; rankSentAt=0; });
    toast("正在刷新好友成绩");      /* 好友榜没有骨架屏，不给一句话就像点了没反应 */
  }else{
    rankFetch(true);
    toast("正在刷新全服排名");
  }
}

function rankFetch(force){
  const mode=rankMode();
  if(!mode) return;
  /* 只有"真的还在请求中"才跳过；超过 15 秒没结果就当卡死了，允许重发 */
  if(Rank.state==="loading" && Date.now()-(Rank.loadingAt||0)<15000) return;
  if(!force && Rank.list.length && Date.now()-(Rank.at||0)<30000) return;
  rankFetchGo(mode,0);
}

/* 15 秒超时：真机 4G 下云函数冷启动 + 4~5 次数据库查询，9 秒经常不够，
   一到点就报"请求超时"，看着像服务挂了，其实云端还在算。
   超时只把界面切成"慢"，不封死请求——晚到的结果照样上屏。 */
function rankFetchGo(mode,attempt){
  Rank.state="loading"; Rank.err=""; Rank.loadingAt=Date.now();
  let closed=false;        /* 已经有最终结果（成功或明确失败） */
  let timedOut=false;      /* 只是慢了，还在等 */
  const timer=setTimeout(function(){
    if(closed) return;
    timedOut=true;
    Rank.err="云端还在算（超过 15 秒）· 点这里再催一次";
    Rank.state=Rank.list.length?"ok":"err";
    Rank.stale=Rank.list.length>0;
    Rank.loadingAt=0;      /* 立刻允许重试，不用再等节流 */
  },15000);

  function ok(list,rank,mine,gap){
    if(closed) return; closed=true; clearTimeout(timer); timedOut=false;
    Rank.list=rankMapRows(list);
    Rank.myRank=+rank||0; Rank.mine=mine||null; Rank.gap=+gap||0;
    Rank.state="ok"; Rank.at=Date.now(); Rank.cachedAt=0; Rank.stale=false;
    rankCacheSave();
  }
  function fail(e){
    if(closed) return; closed=true; clearTimeout(timer);
    /* 以前这里会自动重试一次，结果同一次失败被微信上报两遍（控制台两串红字，
       还把真正的错误盖住）。失败就失败，信息留全，交给用户点重试。 */
    const msg=String((e&&e.message)||e||"网络错误");
    Rank.err=msg;
    Rank.state=Rank.list.length?"ok":"err";
    Rank.stale=Rank.list.length>0;
    /* 失败原因原样落到存档：控制台被平台报错刷掉、截图也看不清时，
       还能从 bfmcat_lasterr 里取到真正的那一条 */
    try{ WX.setStorageSync("bfmcat_lasterr", JSON.stringify({t:Date.now(),mode:mode,msg:msg})); }catch(err){}
  }

  if(mode==="db"){
    const d=cloudDb();
    if(!d){ fail(new Error("云数据库不可用")); return; }
    d.collection(RANK_DB_COL).orderBy("star","desc").limit(100).get({
      success:function(res){
        const rows=((res&&res.data)||[]).map(rankRowOf).sort(function(a,b){
          if(a.st!==b.st) return b.st-a.st;
          const ax=a.sec||0, bx=b.sec||0;
          if(ax&&bx&&ax!==bx) return ax-bx;
          if(ax&&!bx) return -1;
          if(!ax&&bx) return 1;
          return (b.s||0)-(a.s||0);
        }).slice(0,RANK_CFG.limit);
        let myRank=0, mine=null, gap=0;
        for(let i=0;i<rows.length;i++){
          if(rows[i].me){
            myRank=i+1;
            mine={ n:rows[i].n, s:rows[i].s, st:rows[i].st, sec:rows[i].sec, c:rows[i].c, a:rows[i].a };
            if(myRank>1){ const up=rows[0]; gap=Math.max(0,(up.st||0)-(rows[i].st||0)); mine.upName=up.n; }
            break;
          }
        }
        ok(rows,myRank,mine,gap);
      },
      fail:function(e){
        /* 集合没建 / 权限没开：把原因直接上屏，不再回落云函数。
           云函数只有 3 秒预算，回落必然再超一次，除了多刷一条红字什么也换不回来。 */
        if(closed) return;
        closed=true; clearTimeout(timer);
        const raw=rankDbMark(e);
        const msg=(!rankDbUsable()&&/collection|not exist|not found|-502005|PERMISSION|-502003/i.test(raw))
          ? "成绩库还没建好（scores 集合），去云开发控制台建一下"
          : (raw||"读云数据库失败").slice(0,160);
        Rank.err=msg;
        Rank.state=Rank.list.length?"ok":"err";
        Rank.stale=Rank.list.length>0;
        try{ WX.setStorageSync("bfmcat_lasterr", JSON.stringify({t:Date.now(),mode:mode,msg:raw})); }catch(err){}
      }
    });
    return;
  }
  if(mode==="cloud"){
    cloudCall({ op:"list", limit:RANK_CFG.limit }, function(err,res){
      if(err||!res||!res.ok){ fail(new Error((err&&err.message)||(res&&res.msg)||"云函数返回异常")); return; }
      ok(res.list,res.rank,res.mine,res.gap);
    });
    return;
  }
  if(mode==="http"){
    netReq({ url:rankHttpBase()+"/rank?limit="+RANK_CFG.limit+"&uid="+encodeURIComponent(save.uid||"") },
      function(err,data){
        if(err||!data||!data.ok){ fail(new Error((err&&err.message)||(data&&data.msg)||"榜单服务返回异常")); return; }
        ok(data.list,data.rank,data.mine,data.gap);
      });
    return;
  }
  netReq({ url:rankBase()+"/classes/"+RANK_CFG.cls+"?order=-score&limit="+RANK_CFG.limit+
      "&keys=uid,name,score,star,fish,combo,at", headers:rankHeaders() },
    function(err,data){
      if(err){ fail(new Error((err&&err.message)||err)); return; }
      ok(rankNorm(data),0,null,0);
    });
}

/* 头像字段只接受三种：内置预设 p0~p7、云存储 fileID、https 网络图。
   其它一律清空，避免把本地临时路径传到榜上变成破图。 */
function avatarValue(a){
  const s=String(a||"");
  return (presetId(s)>=0||s.slice(0,8)==="cloud://"||/^https?:\/\//i.test(s))?s:"";
}

/* 提交：一个 uid 只留一行（微信端由云函数按 openid 覆盖，网页端按 objectId 覆盖）
   判重看「星数 + 最快用时」而不是抓鱼数：星星涨了、用时缩短了都要上榜 */
function rankSubmit(force){
  const mode=rankMode();
  if(!mode) return;
  const r=saveRecText(), s=(save.catches||0), lv=ownLevel();
  /* 判重把关卡进度也算进去：只推了一关（星数没涨）也要立刻上墙，
     否则"闯关数实时更新"就变成只在自己手机上更新 */
  const stamp=r.starSum+":"+r.timeSum+":"+lv;
  if(!force && stamp===(save.rankStamp||"")) return;
  const done=function(res){
    save.rankStamp=stamp; save.ranked=s; persist();
    /* 服务端判定昵称不合规时会把名字换成默认值，本地跟着改，避免两边不一致 */
    if(res && res.nameReset && res.name){ save.nick=res.name; save.nickSet=0; persist(); toast("昵称没通过内容检查，已重置",3); }
    const nr=+((res&&res.rank)||0);
    if(nr){
      const prev=Rank.lastRank||0;
      if(prev&&nr<prev){ toast("反超 "+(prev-nr)+" 人，全服第 "+nr+" 名"); }
      Rank.lastRank=nr; Rank.myRank=nr;
    }
  };
  if(mode==="db"){
    const d=cloudDb();
    const payload={ uid:save.uid, name:save.nick||"抓鱼小猫", score:s,
        star:r.starSum, sec:r.timeSum, fish:r.catches, combo:r.combo,
        lv:lv, done:r.done,
        avatar:avatarValue(save.avatar),
        at:Date.now() };
    if(!d||!rankDbUsable()){ done({}); return; }
    const col=d.collection(RANK_DB_COL);
    const quiet=function(){ done({}); };
    const dbFail=function(e){ rankDbMark(e); done({}); };
    col.where({ uid: save.uid }).limit(1).get({
      success:function(res){
        const cur=((res&&res.data)||[])[0];
        if(!cur){
          /* 第一次上榜：add 会由云开发自动补 _openid，配合"仅创建者可写"的权限 */
          col.add({ data: payload, success:quiet, fail:dbFail });
          return;
        }
        /* 成绩只有更好才覆盖；昵称头像每次都同步，改名换头像能立刻上墙 */
        const better=(payload.star!==(cur.star||0)) ? payload.star>(cur.star||0)
              : ((payload.sec&&cur.sec&&payload.sec!==cur.sec) ? payload.sec<cur.sec
              : (payload.score||0)>(cur.score||0));
        const patch={ name:payload.name };
        if(payload.avatar) patch.avatar=payload.avatar;
        /* 关卡进度只增不减：它和"成绩"是两回事，星数没涨也得把新关卡写上，
           否则好友看到的永远是上次提交时的进度 */
        const lvNow=Math.max(lv,(cur.lv||0));
        if(lvNow!==(cur.lv||0)) patch.lv=lvNow;
        if((r.done||0)>(cur.done||0)) patch.done=r.done;
        if(better){
          patch.star=payload.star; patch.sec=payload.sec; patch.score=payload.score;
          patch.fish=payload.fish; patch.combo=payload.combo; patch.at=payload.at;
        }
        col.doc(cur._id).update({ data:patch, success:quiet, fail:dbFail });
      },
      fail:dbFail
    });
    return;
  }
  if(mode==="cloud"){
    cloudCall({ op:"submit", uid:save.uid, name:save.nick||"抓鱼小猫",
        score:s, star:r.starSum, sec:r.timeSum, fish:r.catches, combo:r.combo, lv:lv, done:r.done,
        avatar:(presetId(save.avatar)>=0||String(save.avatar||"").slice(0,8)==="cloud://"?save.avatar:"") },
      function(err,res){
        if(!err && res && res.ok) done(res);
      });
    return;
  }
  if(mode==="http"){
    const headers={"Content-Type":"application/json"};
    if(RANK_CFG.http&&RANK_CFG.http.key) headers["x-rank-key"]=RANK_CFG.http.key;
    netReq({ url:rankHttpBase()+"/rank", method:"POST", headers:headers,
        body:{ uid:save.uid, name:save.nick||"抓鱼小猫", score:s,
               star:r.starSum, sec:r.timeSum, fish:r.catches, combo:r.combo, avatar:(presetId(save.avatar)>=0||String(save.avatar||"").slice(0,8)==="cloud://"?save.avatar:"") } },
      function(err,res){
        if(!err && res && res.ok) done(res);
      });
    return;
  }
  const body={ uid:save.uid, name:save.nick||"抓鱼小猫", score:s,
    star:r.starSum, sec:r.timeSum, fish:r.catches, combo:r.combo, avatar:(presetId(save.avatar)>=0||String(save.avatar||"").slice(0,8)==="cloud://"?save.avatar:""), at:Date.now() };
  const base=rankBase()+"/classes/"+RANK_CFG.cls;
  netReq({ url:base, method:"POST", headers:rankHeaders(),
      body:{ objectId:save.uid, uid:body.uid, name:body.name, score:body.score,
             star:body.star, sec:body.sec, fish:body.fish, combo:body.combo, avatar:body.avatar, at:body.at } },
    function(err){
      if(!err){ done(null); return; }
      netReq({ url:base+"/"+save.uid, method:"PUT", headers:rankHeaders(), body:body },
        function(e2){ if(!e2) done(null); });
    });
}

/* 本周编号（ISO 周）：榜首奖励一周只能领一次 */
function crownWeekNow(){
  const d=new Date();
  const t=new Date(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate()));
  const day=t.getUTCDay()||7;
  t.setUTCDate(t.getUTCDate()+4-day);
  const y0=new Date(Date.UTC(t.getUTCFullYear(),0,1));
  const wk=Math.ceil(((t-y0)/86400000+1)/7);
  return t.getUTCFullYear()*100+wk;
}
function crownReady(){
  return rankMode() && (Rank.myRank||rankMyPos())===1 && save.crownWeek!==crownWeekNow();
}
function claimCrown(){
  if(!crownReady()){ Sfx.fail(); return; }
  save.crownWeek=crownWeekNow();
  save.bones=(save.bones||0)+100;
  persist();
  Sfx.levelUp(); Sfx.coin(); toast("榜首奖励 +100 骨头，本周守住第一名");
}

function rankMyPos(){
  if(Rank.myRank) return Rank.myRank;
  for(let i=0;i<Rank.list.length;i++){
    const p=Rank.list[i];
    if(p.me || (save.uid && p.id===save.uid)) return i+1;
  }
  return 0;
}

/* 我上面那一位是谁：云端没给名字时就从列表里就地找 */
function rankUpName(){
  const r=saveRecText();
  for(let i=0;i<Rank.list.length;i++){
    const p=Rank.list[i];
    if(p.me || (save.uid && p.id===save.uid)) continue;
    if((p.st||0)>(r.starSum||0)) return p.n;
    if((p.st||0)===(r.starSum||0) && r.timeSum && p.sec && p.sec<r.timeSum) return p.n;
  }
  return "";
}

let rankSent=false, rankEmpty=0, rankT=0, rankSentW=0, rankSentH=0, rankSentDpr=0, rankSentSig="", rankSentAt=0;

/* ===================== 自定义头像 ===================== */
/* 微信端：相册/拍照 → 缩到 160×160 → 存本机（下次启动还在）→ 传云存储换 fileID 上榜。
   榜单里别人的头像：按 fileID 下载一次，落到本机文件，之后不再走网络。 */
const AV_DIR=(function(){
  try{ if(typeof wx!=="undefined" && wx.env && wx.env.USER_DATA_PATH) return wx.env.USER_DATA_PATH; }catch(e){}
  return "";
})();
const avImgs={}, avLoading={};

function hashStr(s){
  let h=0; s=String(s||"");
  for(let i=0;i<s.length;i++){ h=(h*31+s.charCodeAt(i))|0; }
  return "h"+(h>>>0).toString(36);
}
/* 造图片对象：以前只试 WX.createImage 和全局 Image —— 小游戏适配层压根没有 createImage，
   全局 Image 也没有，于是恒返回 null，头像（微信的、相册的、云端的）全都画不出来。
   这里和美术资源用的 newImage() 保持同一套能力探测顺序。 */
function makeImg(){
  const api=(WX&&WX.api)?WX.api:null;
  const tries=[
    function(){ return api&&api.createImage?api.createImage():null; },
    function(){ return (typeof wx!=="undefined"&&wx&&wx.createImage)?wx.createImage():null; },
    function(){ return (typeof tt!=="undefined"&&tt&&tt.createImage)?tt.createImage():null; },
    function(){ return (typeof my!=="undefined"&&my&&my.createImage)?my.createImage():null; },
    function(){ return (cv&&cv.createImage)?cv.createImage():null; },
    function(){ return (typeof GameGlobal!=="undefined"&&GameGlobal&&GameGlobal.Image)?new GameGlobal.Image():null; },
    function(){ return (typeof Image!=="undefined")?new Image():null; }
  ];
  for(let i=0;i<tries.length;i++){
    let im=null;
    try{ im=tries[i](); }catch(e){ im=null; }
    if(im) return im;
  }
  return null;
}

/* 网络头像（微信头像那种 http(s) 链接）：image 加载网络图不走 downloadFile 域名白名单，
   直接 createImage 就能画，不需要落盘、不需要配域名。失败就记住 null，别每帧重试。 */
function netAvatarImg(url){
  const u=String(url||"");
  if(!/^https?:\/\//i.test(u)) return null;
  if(u in avImgs) return avImgs[u];
  if(avLoading[u]) return null;
  const img=makeImg();
  if(!img){ avImgs[u]=null; return null; }
  avLoading[u]=1;
  img.onload=function(){ avImgs[u]=img; delete avLoading[u]; };
  img.onerror=function(){ avImgs[u]=null; delete avLoading[u]; };
  try{ img.src=u; }catch(e){ avImgs[u]=null; delete avLoading[u]; }
  return null;
}

/* 自己：优先本机头像文件 */
function selfAvatarImg(){
  const p=save.avatarPath;
  if(!p) return null;
  if(avImgs[p]) return avImgs[p];
  if(avLoading[p]) return null;
  avLoading[p]=1;
  const img=makeImg();
  if(!img) return null;
  img.onload=function(){ avImgs[p]=img; };
  img.onerror=function(){ delete avLoading[p]; };
  img.src=p;
  return null;
}

/* 别人：fileID → 本机缓存文件 → Image */
function rankAvatarImg(fileID){
  if(!fileID) return null;
  if(avImgs[fileID]) return avImgs[fileID];
  if(avLoading[fileID]) return null;
  avLoading[fileID]=1;
  const local=AV_DIR?("/av_"+hashStr(fileID)+".png"):"";
  const loadLocal=function(path){
    const img=makeImg();
    if(!img){ delete avLoading[fileID]; return; }
    img.onload=function(){ avImgs[fileID]=img; };
    img.onerror=function(){ delete avLoading[fileID]; };
    img.src=path;
  };
  const download=function(){
    const c=rankCloud();
    if(!c||!c.downloadFile){ delete avLoading[fileID]; return; }
    c.downloadFile({ fileID:fileID,
      success:function(r){
        const tmp=r&&r.tempFilePath;
        if(!tmp){ delete avLoading[fileID]; return; }
        try{
          const fs=WX.getFileSystemManager&&WX.getFileSystemManager();
          if(fs&&local) fs.saveFile({ tempFilePath:tmp, filePath:local,
            success:function(){ loadLocal(local); },
            fail:function(){ loadLocal(tmp); } });
          else loadLocal(tmp);
        }catch(e){ loadLocal(tmp); }
      },
      fail:function(){ delete avLoading[fileID]; } });
  };
  if(AV_DIR && WX.getFileSystemManager){
    try{
      const fs=WX.getFileSystemManager();
      if(fs&&fs.access){
        fs.access({ path:local,
          success:function(){ loadLocal(local); },
          fail:function(){ download(); } });
        return null;
      }
    }catch(e){}
  }
  download();
  return null;
}

/* 预设头像：不方便给相册权限、或懒得挑图时用。纯代码绘制，跨端一致、不用上传。 */
const PRESETS=[
  { bg:"#F7B77A", fur:"#E8763C", eye:"#3A2A20", mood:"smile" },
  { bg:"#CBD6DE", fur:"#8E9AA4", eye:"#2E3238", mood:"smile" },
  { bg:"#F6E7C8", fur:"#E7D3AC", eye:"#4A3A28", mood:"wink"  },
  { bg:"#5C5551", fur:"#3B3532", eye:"#F4D35E", mood:"smile" },
  { bg:"#F3C9C1", fur:"#E09C90", eye:"#4A2E28", mood:"grin"  },
  { bg:"#BFD8C9", fur:"#8FBCA3", eye:"#2C3A32", mood:"smile" },
  { bg:"#C9C6E8", fur:"#9B95CE", eye:"#302C44", mood:"wink"  },
  { bg:"#F2D7A8", fur:"#D9A55E", eye:"#3A2A14", mood:"grin"  }
];
function presetId(a){
  const s=String(a||"");
  if(s.length===2 && s.charAt(0)==="p"){
    const n=s.charCodeAt(1)-48;
    if(n>=0&&n<PRESETS.length) return n;
  }
  return -1;
}

function drawPresetAvatar(id,x,y,s){
  const p=PRESETS[id]||PRESETS[0];
  const cx=x+s/2, cy=y+s/2, r=s/2;
  ctx.save();
  ctx.beginPath(); ctx.arc(cx,cy,r,0,TAU); ctx.fillStyle=p.bg; ctx.fill();
  ctx.save(); ctx.beginPath(); ctx.arc(cx,cy,r,0,TAU); ctx.clip();
  /* 耳朵 */
  ctx.fillStyle=p.fur;
  ctx.beginPath();
  ctx.moveTo(cx-r*.68,cy-r*.24); ctx.lineTo(cx-r*.46,cy-r*.92); ctx.lineTo(cx-r*.12,cy-r*.46); ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(cx+r*.68,cy-r*.24); ctx.lineTo(cx+r*.46,cy-r*.92); ctx.lineTo(cx+r*.12,cy-r*.46); ctx.closePath(); ctx.fill();
  /* 脸盘 */
  ctx.beginPath(); ctx.ellipse(cx,cy+r*.16,r*.66,r*.58,0,0,TAU); ctx.fill();
  /* 眼睛 */
  ctx.strokeStyle=p.eye; ctx.fillStyle=p.eye; ctx.lineWidth=Math.max(1.6,s*.045); ctx.lineCap="round";
  const ey=cy+r*.02, ex=r*.30;
  const eye=function(dir){
    if(p.mood==="wink"&&dir>0){
      ctx.beginPath(); ctx.moveTo(cx+ex-4,ey); ctx.quadraticCurveTo(cx+ex,ey+4,cx+ex+4,ey); ctx.stroke();
    }else{
      ctx.beginPath(); ctx.arc(cx+dir*ex,ey,Math.max(1.8,s*.075),0,TAU); ctx.fill();
    }
  };
  eye(-1); eye(1);
  /* 鼻子 + 嘴 */
  ctx.beginPath();
  ctx.moveTo(cx,cy+r*.26); ctx.lineTo(cx-r*.075,cy+r*.17); ctx.lineTo(cx+r*.075,cy+r*.17); ctx.closePath();
  ctx.fillStyle="#C0503C"; ctx.fill();
  ctx.beginPath();
  if(p.mood==="grin"){ ctx.moveTo(cx-r*.16,cy+r*.34); ctx.quadraticCurveTo(cx,cy+r*.60,cx+r*.16,cy+r*.34); ctx.stroke(); }
  else { ctx.moveTo(cx-r*.10,cy+r*.36); ctx.quadraticCurveTo(cx,cy+r*.46,cx+r*.10,cy+r*.36); ctx.stroke(); }
  ctx.restore();
  ctx.beginPath(); ctx.arc(cx,cy,r-1,0,TAU); ctx.lineWidth=2; ctx.strokeStyle="rgba(36,28,24,.35)"; ctx.stroke();
  ctx.restore();
}

/* 统一入口：a 是 "p3" 这种预设，或云存储 fileID；self 时优先本机图片 */
function drawUserAvatar(a,label,x,y,s,self){
  const pid=presetId(a);
  if(pid>=0){ drawPresetAvatar(pid,x,y,s); return; }
  const str=String(a||"");
  /* 微信头像这类 http(s) 链接：直接按网络图加载，不走云存储那套 */
  if(/^https?:\/\//i.test(str)){
    drawRoundAvatar(netAvatarImg(str),label,x,y,s,self?"#F6D8C2":"#E8DDC8",self?"#B4542A":undefined);
    return;
  }
  const img = self ? (selfAvatarImg()||(str.slice(0,8)==="cloud://"?rankAvatarImg(a):null))
    : (a?rankAvatarImg(a):null);
  drawRoundAvatar(img,label,x,y,s,self?"#F6D8C2":"#E8DDC8",self?"#B4542A":undefined);
}

/* 选图 → 压缩 → 落盘 → 上传 */
function pickAvatar(){
  /* 2026-12-21：微信端彻底关掉相册选图。昵称头像只认微信授权，
     隐私指引里就不再声明“选中的照片或视频信息”，声明与实现一一对应。 */
  if(IS_WECHAT){ toast("昵称头像只能用微信资料，点资料面板的「一键更新」重新授权",3); return; }
  const api=HOST.api;
  if(!api){ toast("这个端暂不支持选头像"); return; }
  const afterPrivacy=function(){
    if(typeof api.chooseMedia==="function"){
      try{
        api.chooseMedia({ count:1, mediaType:["image"], sizeType:["compressed"], sourceType:["album","camera"],
          success:function(res){
            const f=(res&&res.tempFiles&&res.tempFiles[0])||null;
            const p=(f&&(f.tempFilePath||f.path))||"";
            if(p) shrinkAvatar(p,applyAvatar); else toast("没取到图片");
          },
          fail:function(e){ fallbackChoose(e); } });
        return;
      }catch(e){}
    }
    fallbackChoose(null);
  };
  const fallbackChoose=function(firstErr){
    if(typeof api.chooseImage!=="function"){
      toast(pickHint(firstErr||{errMsg:"当前版本不支持相册选图"}));
      return;
    }
    try{
      api.chooseImage({ count:1, sizeType:["compressed"], sourceType:["album","camera"],
        success:function(res){
          const p=(res&&res.tempFilePaths&&res.tempFilePaths[0])||(res&&res.apFilePaths&&res.apFilePaths[0]);
          if(p) shrinkAvatar(p,applyAvatar); else toast("没取到图片");
        },
        fail:function(e){ toast(pickHint(e||firstErr||{})); } });
    }catch(e){ toast("选图失败："+((e&&e.message)||"未知错误")); }
  };

  /* 微信隐私协议：没同意过相册权限时，接口会直接失败，先申请一次 */
  if(typeof api.requirePrivacyAuthorize==="function"){
    try{
      api.requirePrivacyAuthorize({ success:afterPrivacy, fail:function(e){ toast(pickHint(e||{})); } });
      return;
    }catch(e){}
  }
  afterPrivacy();
}

/* 把失败原因翻成人话，并给出下一步该去哪配 */
function pickHint(e){
  const m=String((e&&(e.errMsg||e.errmsg||e.message))||"");
  if(/privacy|scope|隐私/i.test(m)) return IS_WECHAT?"读不到微信资料，点「一键更新微信昵称和头像」重新授权":"先在微信后台「服务内容声明→用户隐私保护指引」勾选“选中的照片或视频信息”";
  if(/cancel/i.test(m)) return "";
  if(/auth|deny|denied/i.test(m)) return "相册权限被拒绝了，可在系统设置里打开";
  return m?("选图失败："+m.slice(0,40)):"选图失败，先挑一个预设头像吧";
}

function shrinkAvatar(path,cb){
  try{
    if(!WX.createCanvas||!WX.canvasToTempFilePath){ cb(path); return; }
    const c=WX.createCanvas(); c.width=160; c.height=160;
    const g=c.getContext("2d");
    const img=makeImg();
    if(!img){ cb(path); return; }
    img.onload=function(){
      try{
        const iw=img.width||160, ih=img.height||160;
        const s=Math.min(iw,ih);
        g.clearRect(0,0,160,160);
        g.drawImage(img,(iw-s)/2,(ih-s)/2,s,s,0,0,160,160);
        WX.canvasToTempFilePath({ canvas:c, x:0, y:0, width:160, height:160,
          destWidth:160, destHeight:160, fileType:"png",
          success:function(r){ cb((r&&r.tempFilePath)||path); },
          fail:function(){ cb(path); } });
      }catch(e){ cb(path); }
    };
    img.onerror=function(){ cb(path); };
    img.src=path;
  }catch(e){ cb(path); }
}

/* 选完图先过内容安全，通过才落盘/上云；不通过直接丢弃 */
function applyAvatar(tmpPath){
  secAvatarFile(tmpPath,function(pass,msg){
    if(!pass){ toast(msg||"这张图不能当头像，换一张",2.6); Sfx.back(); return; }
    applyAvatarGo(tmpPath);
  });
}

function applyAvatarGo(tmpPath){
  const useLocal=function(p){
    save.avatar="local";           /* 先让本机立刻显示，上传成功后再换成 fileID */
    save.avatarPath=p; persist();
    const img=makeImg();
    if(img){ img.onload=function(){ avImgs[p]=img; }; img.src=p; }
  };
  try{
    const fs=WX.getFileSystemManager&&WX.getFileSystemManager();
    if(fs&&AV_DIR){
      const dst=AV_DIR+"/me_avatar_"+Date.now()+".png";
      fs.saveFile({ tempFilePath:tmpPath, filePath:dst,
        success:function(r){ const p=(r&&r.savedFilePath)||dst; useLocal(p); pushAvatar(p); },
        fail:function(){ useLocal(tmpPath); pushAvatar(tmpPath); } });
      return;
    }
  }catch(e){}
  useLocal(tmpPath); pushAvatar(tmpPath);
}

function pushAvatar(localPath){
  const c=rankCloud();
  if(!c||!c.uploadFile){ Sfx.step(); toast("头像已换（本机可见），此端暂不支持上榜"); return; }
  try{ if(!cloudReady){ c.init({ env:RANK_CFG.env, traceUser:false }); cloudReady=true; } }catch(e){}
  const cp="avatar/"+String(save.uid||"u")+"_"+Date.now()+".png";
  c.uploadFile({ cloudPath:cp, filePath:localPath,
    success:function(r){
      save.avatar=(r&&r.fileID)||"";
      persist(); Sfx.coin();
      toast("头像已更新，已上榜");
      rankSubmit(true); rankFetch(true);
    },
    fail:function(){ toast("头像上传失败，先存在本机"); } });
}

/* 挑一个预设头像：不用相册权限，立刻上榜 */
function setPresetAvatar(i){
  save.avatar="p"+i; save.avatarPath=""; persist();
  Sfx.coin(); toast("头像已换");
  rankSubmit(true); rankFetch(true);
}

/* 圆形头像绘制：没图就画名字首字 */
function drawRoundAvatar(img,label,x,y,s,fill,ink){
  const cx=x+s/2, cy=y+s/2;
  ctx.save();
  ctx.beginPath(); ctx.arc(cx,cy,s/2,0,TAU); ctx.fillStyle=fill||"#E8DDC8"; ctx.fill();
  if(img){
    ctx.save(); ctx.beginPath(); ctx.arc(cx,cy,s/2-1,0,TAU); ctx.clip();
    ctx.drawImage(img,x,y,s,s); ctx.restore();
  }else if(label){
    ctx.font="900 "+Math.round(s*0.44)+"px "+FONT;
    ctx.textAlign="center"; ctx.textBaseline="middle"; ctx.fillStyle=ink||"rgba(36,28,24,.5)";
    ctx.fillText(String(label).slice(0,1),cx,cy+1);
  }
  ctx.beginPath(); ctx.arc(cx,cy,s/2-0.6,0,TAU);
  ctx.lineWidth=2; ctx.strokeStyle="rgba(36,28,24,.35)"; ctx.stroke();
  ctx.restore();
}

/* ===================== 好友关系授权（scope.WxFriendInteraction） ===================== */
/* 官方文档两条硬规则决定了这个榜能不能出数据：
   1) wx.getFriendCloudStorage 需要 scope.WxFriendInteraction（"使用你的微信朋友信息"）授权；
   2) 该接口只在开放数据域可用，而开放数据域没有 UI，授权框根本弹不出来。
   所以授权必须在主域先要。1.9.1 及以前从没申请过这个 scope：
   没授权过时子域拿到空数组、拒绝过时直接进 fail，两种都表现成
   "榜上只有自己那一行，好友位全空"，界面上还没有一句解释。 */
const FR_SCOPE="scope.WxFriendInteraction";
let frAuth="unknown";     /* unknown / ok / deny / na */
let frWhy="";
let frAuthAt=0;
let frAskBusy=false;
let frErr="";             /* 开放数据域回报的取数失败原因 */
let frWaitT=0;            /* 好友榜开了多久还没拿到数据（面板尺寸变化会清 rankEmpty，这里单独计） */

/* 子域取数失败会把原因发回来，这里只存不打日志：界面要给出一条能点的出路。
   ⚠ 官方限制：开放数据域不能向主域发送消息，真机上 wx.postMessage 收不到。
   所以下面的分支只是"万一某天通道开了"的兜底，判断用户是否授权一律用主域自己
   的 frAuthState（getSetting），不要反着依赖这里。 */
(function(){
  const api=HOST.api;
  if(!IS_WECHAT||!api||typeof api.onMessage!=="function") return;
  try{
    api.onMessage(function(m){
      if(!m||!m.type) return;
      if(m.type==="frerr"){ frErr=String(m.msg||"fail").slice(0,60); rankSentAt=0; }
      /* 子域能取到数据本身就说明授权是通的，别再用主域那个读不准的状态去提示用户 */
      else if(m.type==="frok"){ frErr=""; frAuth="ok"; }
      /* 子域回报的"自己托管数据条数"：0 说明好友那边根本看不到我，必须给出重传入口 */
      else if(m.type==="selfkv"){ frSelfKv=(typeof m.n==="number")?m.n:-1; }
    });
  }catch(e){}
})();

/* 读授权状态：true 已授权 / false 拒过 / null 没问过（读不到也按没问过处理） */
function frAuthState(cb){
  const api=HOST.api;
  if(!IS_WECHAT||!api||typeof api.getSetting!=="function"){ cb(null); return; }
  try{
    api.getSetting({
      success:function(res){
        const s=(res&&res.authSetting)||{};
        cb(s[FR_SCOPE]===true?true:(s[FR_SCOPE]===false?false:null));
      },
      fail:function(){ cb(null); }
    });
  }catch(e){ cb(null); }
}

/* 主动要一次授权（未问过时微信会弹官方授权框）；cb(ok) */
function askFriendAuth(cb){
  const api=HOST.api;
  if(!IS_WECHAT||!api){ frAuth="na"; cb&&cb(false); return; }
  if(frAuth==="ok"){ cb&&cb(true); return; }
  if(frAskBusy||Date.now()-(frAuthAt||0)<3000){ cb&&cb(false); return; }  /* 防抖，别连着弹 */
  const finish=function(ok,why){
    frAskBusy=false; frAuth=ok?"ok":(why?"deny":"unknown"); frWhy=why||"";
    frAuthAt=Date.now();
    track("fr_auth",{ ok:ok?1:0, why:String(why||"").slice(0,40) });
    cb&&cb(ok);
  };
  const run=function(){
    if(typeof api.authorize!=="function"){ finish(false,"这个基础库没有授权接口"); return; }
    frAskBusy=true;
    try{
      api.authorize({ scope:FR_SCOPE,
        success:function(){ finish(true,""); },
        fail:function(e){
          const m=String((e&&(e.errMsg||e.message))||"");
          /* 开发者工具/老基础库可能压根没有这个 scope：当成"没问过"，别给用户看假的拒绝 */
          if(/not support|unsupported|invalid scope|scope/i.test(m) && !/deny|denied|拒绝/i.test(m)){ finish(false,""); return; }
          finish(false, /deny|denied|拒绝/i.test(m)?"你拒绝了「微信朋友信息」授权":("授权没成功："+m.slice(0,40)));
        }
      });
    }catch(e){ finish(false,"授权调用异常"); }
  };
  frAuthState(function(v){
    if(v===true){ frAskBusy=false; frAuth="ok"; frWhy=""; frAuthAt=Date.now(); cb&&cb(true); }
    else run();
  });
}

/* 拒过之后只能去设置页开回来：这是微信的规定，开发者不能再弹授权框 */
function openFriendSetting(cb){
  const api=HOST.api;
  if(!IS_WECHAT||!api||typeof api.openSetting!=="function"){
    toast("去右上角「…」→ 设置里打开「使用你的微信朋友信息」",3);
    return;
  }
  try{
    api.openSetting({
      success:function(res){
        const s=(res&&res.authSetting)||{};
        if(s[FR_SCOPE]===true){
          frAuth="ok"; frWhy=""; rankSent=false; rankSentAt=0;
          toast("授权好了，好友榜这就刷新",2);
          cb&&cb(true);
        }else{
          toast("还没打开「使用你的微信朋友信息」",2.5);
        }
      },
      fail:function(){ toast("设置页没打开，去右上角「…」→ 设置里找",3); }
    });
  }catch(e){ toast("设置页打不开，去右上角「…」→ 设置里找",3); }
}

function openRank(){
  Scene="rank"; rankT=0; rankSent=false; rankEmpty=0; frWaitT=0;
  rankInit();
  /* 进榜先要一次好友授权：榜里的好友数据全靠它 */
  if(IS_WECHAT) askFriendAuth(function(ok){ if(ok){ rankSent=false; rankSentAt=0; } });
  Rank.tab = rankMode() ? 0 : (WX&&WX.getOpenDataContext ? 1 : 0);
  /* 看榜前先把自己的托管数据补一遍：自己刚打完的那局可能是几分钟前的事，
     好友榜只认托管数据，不补就会出现"我有成绩但榜上没我/好友看不到我" */
  uploadScoreSoon();
  rankCacheLoad();   /* 先把上次的成绩铺出来，网络慢也不至于白屏 */
  rankFetch(true);
}

/* ===================== 微信资料门禁：没有昵称和头像不给开局 ===================== */
/* 产品规则（2026-12-21）：游戏内的昵称与头像只能来自微信授权，
   不提供相册选图、内置预设头像、自定义改名。
   首次进入必须完成一次授权（硬门禁，不可关闭）；
   之后只能在资料面板点「一键更新」重新授权。 */
function hasWxProfile(){
  return !!(save.authWx===1 && save.nick);
}
function canWxBtn(){
  return !!(IS_WECHAT && HOST.api && typeof HOST.api.createUserInfoButton==="function");
}
/* 微信在 2022-10 之后可能只回匿名资料，这时没有真实昵称可用。
   为了不把人堵在门外，用「微信用户+uid 尾号」当昵称、用微信给的默认头像当头像，
   仍然算"微信授权来的资料"，但界面上一句自定义入口都不给。 */
function wxAnonNick(){
  const tail=String(save.uid||"").replace(/[^0-9a-z]/gi,"").slice(-4)||"0000";
  return "微信用户"+tail;
}
let gateMsg="";          /* 门禁里的状态提示（失败原因等） */

function openGate(){
  if(!IS_WECHAT||hasWxProfile()) return;   /* 抖音/支付宝/网页没有微信资料，不设门禁 */
  Scene="gate";
  gateMsg="";
  Sfx.openPanel();
}
function leaveGate(){
  if(Scene!=="gate") return;
  destroyProfBtn();
  Sfx.unlock();
  /* 资料刚到手就立刻写一次托管数据：这是好友能看到你的唯一原料。
     以前只在启动/结算写，新玩家授权完直接开打、中途退出，好友那边就永远是个空位。 */
  if(hasWxProfile()){ uploadScoreSoon(); rankSubmit(); }
  if(!save.tut){ startTut(); return; }     /* 授权完接着走新手教学 */
  Scene="home";
}

function drawGate(dt){
  HITS.length=0;
  drawHome(dt);                        /* 背景沿用首页，别让人以为进了另一个 App */
  HITS.length=0;                       /* 首页的所有按钮全部作废：这是硬门禁 */
  /* 背景压成暖米色而不是灰黑：避免后面那些"看似能点"的首页按钮露出深色块 */
  ctx.fillStyle="rgba(246,234,214,.95)"; ctx.fillRect(0,0,W,H);
  ctx.fillStyle="rgba(20,14,10,.10)"; ctx.fillRect(0,0,W,H);

  const cw=Math.min(W-40,400), ch=372, cx=(W-cw)/2, cy=Math.max(SAFE_ON?SAFE.top+8:20,(H-ch)/2);
  uiCard(cx,cy,cw,ch);

  ctx.textAlign="center"; ctx.textBaseline="middle";
  ctx.font="900 "+Math.min(21,Math.round(cw*.058))+"px "+FONT; ctx.fillStyle=P.ink;
  ctx.fillText("先用微信昵称和头像",cx+cw/2,cy+34);
  ctx.font="800 10.5px "+FONT; ctx.fillStyle="rgba(36,28,24,.5)";
  ctx.fillText("本游戏只使用微信资料，不支持自定义",cx+cw/2,cy+56);

  /* 头像展示位：授权前是灰色问号圈，授权后立刻变成微信头像 */
  const s=84, ax=cx+cw/2-s/2, ay=cy+72;
  const gotWx=(save.authWx===1);
  if(gotWx&&(save.avatar||save.nick)) drawUserAvatar(save.avatar,String(save.nick||"?").slice(0,1),ax,ay,s,true);
  else{
    ctx.save();
    ctx.beginPath(); ctx.arc(ax+s/2,ay+s/2,s/2,0,TAU);
    ctx.fillStyle="#EFE4D2"; ctx.fill();
    ctx.lineWidth=3; ctx.strokeStyle="rgba(36,28,24,.22)"; ctx.stroke();
    ctx.font="900 30px "+FONT; ctx.fillStyle="rgba(36,28,24,.30)";
    ctx.textAlign="center"; ctx.textBaseline="middle";
    ctx.fillText("?",ax+s/2,ay+s/2+1);
    ctx.restore();
  }

  /* 昵称行 */
  ctx.textAlign="center"; ctx.textBaseline="middle";
  ctx.font="900 15px "+FONT; ctx.fillStyle=gotWx?P.ink:"rgba(36,28,24,.45)";
  ctx.fillText(fitText(String(gotWx?(save.nick||""):"还没授权"),cw-60,"900 15px "+FONT),cx+cw/2,cy+178);

  /* 一键授权按钮：真正会弹微信确认框的是盖在上面的原生按钮 */
  const bw=Math.min(cw-64,252), bh=48, bx=cx+(cw-bw)/2, by=cy+198;
  if(canWxBtn()){
    uiBtn("一键使用微信昵称和头像",bx,by,bw,bh,function(){},true);
    const sr=uiToScreen(bx-3,by-3,bw+6,bh+6);
    placeProfBtn(sr.x,sr.y,sr.w,sr.h,"一键使用微信昵称和头像");
  }else{
    destroyProfBtn();
    uiBtn("一键使用微信昵称和头像",bx,by,bw,bh,function(){
      Sfx.step();
      toast("当前微信版本不支持授权，请升级微信后再进游戏",3);
    },true);
  }

  /* 状态/说明 */
  ctx.textAlign="center"; ctx.textBaseline="middle";
  ctx.font="800 10.5px "+FONT;
  if(gateMsg){
    ctx.fillStyle="#C0472A";
    ctx.fillText(fitText(gateMsg,cw-56,"800 10.5px "+FONT),cx+cw/2,by+bh+22);
  }else{
    ctx.fillStyle="rgba(36,28,24,.5)";
    ctx.fillText("点一下，微信会弹确认框",cx+cw/2,by+bh+22);
  }
  ctx.fillStyle="rgba(36,28,24,.42)";
  ctx.fillText("授权只用于在本游戏里显示你的昵称和头像",cx+cw/2,by+bh+42);

  /* 页脚：告知之后怎么改 */
  const fy=cy+ch-30;
  ctx.save();
  ctx.beginPath(); rr(ctx,cx+14,fy-16,cw-28,1.5,1); ctx.fillStyle="rgba(36,28,24,.10)"; ctx.fill();
  ctx.restore();
  ctx.font="800 10px "+FONT; ctx.fillStyle="rgba(36,28,24,.45)";
  ctx.fillText("授权后可随时在排行榜「资料」里一键更新",cx+cw/2,fy+4);
}

/* ===================== 资料面板：只读展示 + 一键更新 ===================== */
let profileFrom="home";

function openProfile(from){
  if(!hasWxProfile()){ openGate(); return; }   /* 还没授权就先过门禁 */
  profileFrom=from||"home";
  Scene="profile";
  Sfx.openPanel();
}
function closeProfile(toRank){
  persist();
  destroyProfBtn();
  Scene=(toRank&&profileFrom==="rank")?"rank":"home";
  if(Scene==="rank") rankFetch(true);
}

function drawProfile(dt){
  HITS.length=0;                     /* 遮罩层自己接管点击，别让下面的按钮穿透 */
  ctx.fillStyle="rgba(20,14,10,.52)"; ctx.fillRect(0,0,W,H);

  const cw=Math.min(W-40,400), ch=376, cx=(W-cw)/2, cy=Math.max(SAFE_ON?SAFE.top+8:24,(H-ch)/2);
  /* 点卡片外面就是关闭：先注册，命中检测从后往前找，卡片里的按钮永远比它优先 */
  HITS.push({x:0,y:0,w:W,h:H,fn:function(){ Sfx.back(); closeProfile(false); }});
  uiCard(cx,cy,cw,ch);

  ctx.textAlign="center"; ctx.textBaseline="middle";
  ctx.font="900 "+Math.min(20,Math.round(cw*.055))+"px "+FONT; ctx.fillStyle=P.ink;
  ctx.fillText("我的微信资料",cx+cw/2,cy+30);
  ctx.font="800 10.5px "+FONT; ctx.fillStyle="rgba(36,28,24,.45)";
  ctx.fillText("只使用微信昵称和头像 · 不支持自定义",cx+cw/2,cy+50);

  /* 右上角关闭键：以前只有底部一行灰色小字，用户找不到出口 */
  const ks=30, kx=cx+cw-ks-12, ky=cy+10;
  ctx.save();
  ctx.beginPath(); ctx.arc(kx+ks/2,ky+ks/2,ks/2,0,TAU);
  ctx.fillStyle="rgba(36,28,24,.07)"; ctx.fill();
  ctx.lineWidth=2; ctx.strokeStyle="rgba(36,28,24,.22)"; ctx.stroke();
  ctx.lineCap="round"; ctx.lineWidth=2.6; ctx.strokeStyle="rgba(36,28,24,.55)";
  ctx.beginPath();
  ctx.moveTo(kx+ks/2-5.5,ky+ks/2-5.5); ctx.lineTo(kx+ks/2+5.5,ky+ks/2+5.5);
  ctx.moveTo(kx+ks/2+5.5,ky+ks/2-5.5); ctx.lineTo(kx+ks/2-5.5,ky+ks/2+5.5);
  ctx.stroke();
  ctx.restore();
  HITS.push({x:kx-8,y:ky-8,w:ks+16,h:ks+16,fn:function(){ Sfx.back(); closeProfile(false); }});

  /* 大头像：只读，点它不会弹任何选择器 */
  const s=86, ax=cx+cw/2-s/2, ay=cy+68;
  drawUserAvatar(save.avatar,String(save.nick||"猫").slice(0,1),ax,ay,s,true);

  /* 昵称：同样只读 */
  const ny=ay+s+20;
  ctx.textAlign="center"; ctx.textBaseline="middle";
  ctx.font="900 16px "+FONT; ctx.fillStyle=P.ink;
  ctx.fillText(fitText(String(save.nick||"微信用户"),cw-56,"900 16px "+FONT),cx+cw/2,ny);
  ctx.font="800 9.5px "+FONT; ctx.fillStyle="rgba(36,28,24,.42)";
  ctx.fillText("来自微信授权",cx+cw/2,ny+16);

  /* 唯一动作：一键更新。原生按钮盖在同一位置，只有它才能弹微信确认框。 */
  const bw=Math.min(cw-64,252), bh=44, bx=cx+(cw-bw)/2, by=ny+34;
  if(canWxBtn()){
    uiBtn("一键更新微信昵称和头像",bx,by,bw,bh,function(){},true);
    const sr=uiToScreen(bx-3,by-3,bw+6,bh+6);
    placeProfBtn(sr.x,sr.y,sr.w,sr.h,"一键更新微信昵称和头像");
  }else{
    destroyProfBtn();
    uiBtn("一键更新微信昵称和头像",bx,by,bw,bh,function(){
      Sfx.step(); toast("当前微信版本不支持授权，请升级微信",3);
    },true);
  }
  ctx.textAlign="center"; ctx.textBaseline="middle";
  ctx.font="800 10px "+FONT; ctx.fillStyle="rgba(36,28,24,.45)";
  ctx.fillText("点一次会把微信最新的昵称和头像同步过来",cx+cw/2,by+bh+16);

  /* 底部分隔线：只读面板，不放保存/重置/相册这类会改资料的动作 */
  ctx.save();
  ctx.beginPath(); rr(ctx,cx+14,cy+ch-56,cw-28,1.5,1); ctx.fillStyle="rgba(36,28,24,.10)"; ctx.fill();
  ctx.restore();
  ctx.textAlign="center"; ctx.textBaseline="middle";
  ctx.font="800 10px "+FONT; ctx.fillStyle="rgba(36,28,24,.42)";
  ctx.fillText("点右上角 × 或空白处关闭",cx+cw/2,cy+ch-34);
}

/* 一键重置：清掉授权态，下次进来重新走门禁（内容违规时的兜底） */
function resetProfile(){
  save.nick=""; save.nickSet=0; save.authWx=0;
  save.avatar=""; save.avatarPath=""; persist();
  toast("资料已重置，请重新授权微信昵称和头像");
  rankSubmit(true); rankFetch(true);
}

/* ===== 微信原生「用微信头像和昵称」按钮 =====
   小游戏没有 open-type="chooseAvatar"，只能 createUserInfoButton：必须用户真点一下才弹授权。
   2022-10 之后小游戏拿到的多半是匿名数据（昵称"微信用户"、无头像），这时自动退到相册选图。 */
let profBtn=null, profBtnRect=null;

function destroyProfBtn(){
  if(!profBtn) return;
  try{ profBtn.destroy(); }catch(e){}
  profBtn=null; profBtnRect=null;
}

/* 逻辑画布坐标 → 屏幕 CSS 像素（原生按钮/输入框只认后者） */
function uiToScreen(x,y,w,h){
  const k=W?((SYS&&SYS.windowWidth?SYS.windowWidth:W)/W):1;
  return { x:x*k, y:y*k, w:w*k, h:h*k };
}

function placeProfBtn(x,y,w,h,label){
  const api=HOST.api;
  if(!api||typeof api.createUserInfoButton!=="function"){ destroyProfBtn(); return; }
  const txt=label||"一键使用微信昵称和头像";
  if(profBtn&&profBtnRect&&Math.abs(profBtnRect.x-x)<1&&Math.abs(profBtnRect.y-y)<1
    &&Math.abs(profBtnRect.w-w)<1&&Math.abs(profBtnRect.h-h)<1&&profBtnRect.t===txt) return;
  destroyProfBtn();
  try{
    profBtn=api.createUserInfoButton({ type:"text", text:txt, withCredentials:false,
      style:{ left:x, top:y, width:w, height:h, lineHeight:h, backgroundColor:"#E8763C",
        color:"#FFF6E8", textAlign:"center", fontSize:15, borderRadius:12 }});
    profBtnRect={x:x,y:y,w:w,h:h,t:txt};
    profBtn.onTap(function(res){
      const u=(res&&res.userInfo)||null;
      destroyProfBtn();
      applyWxProfile(u,false,true);
    });
  }catch(e){ destroyProfBtn(); }
}

/* 把微信资料落到存档。这是昵称和头像的唯一来源：
   没有相册、没有预设、没有改名，用户点一次就完事。 */
function applyWxProfile(u,silent,fromBtn){
  const nick=String((u&&u.nickName)||"");
  const av=String((u&&u.avatarUrl)||"");
  const realNick=!!nick&&!/^微信用户/.test(nick);
  const hasAv=/^https?:\/\//i.test(av);
  if(!nick&&!av){
    gateMsg="微信没有返回资料，请再点一次";
    if(!silent) toast("微信没有返回资料，请再点一次",3);
    return;
  }
  gateMsg="";
  const applyAv=function(){
    if(!hasAv) return;
    if(save.avatar!==av){ save.avatar=av; save.avatarPath=""; netAvatarImg(av); }
  };
  const finish=function(){
    save.authWx=1;
    persist();
    uploadScore();          /* 昵称头像一落地就写进托管数据，好友立刻能看到 */
    rankSubmit(true); rankFetch(true);
    if(Scene==="gate"){
      leaveGate();
      if(fromBtn) toast("已拿到微信昵称和头像，开抢",2.6);
    }else if(fromBtn){
      toast("已更新成微信最新的昵称和头像",2.6);
    }
  };
  if(!realNick){
    /* 微信只给匿名资料：昵称用「微信用户+uid尾号」、头像用微信给的默认图。
       仍然算微信授权来的资料，但不提供任何自定义入口。 */
    save.nick=wxAnonNick(); save.nickSet=1;
    applyAv(); finish();
    if(!silent&&fromBtn) toast("微信只回了默认资料，已用「"+save.nick+"」",3);
    return;
  }
  secNick(nick,function(pass,out){
    /* 昵称通不过内容检查也不能停顿：换成匿名昵称，头像照落，人继续往下走 */
    save.nick=pass?(out||nick):wxAnonNick();
    save.nickSet=1;
    applyAv(); finish();
    if(!silent&&fromBtn&&!pass) toast("微信昵称没通过内容检查，已用「"+save.nick+"」",3);
  },true);   /* true：微信账号自带资料，只过本地词根表，不调云函数 */
}

/* ===== 读微信昵称头像（官方小游戏流程） =====
   官方文档：小游戏不受 2021 年小程序匿名化调整影响，仍可拿真实资料：
     · 已授权 → wx.getUserInfo 直接取
     · 未授权 → 只能用 wx.createUserInfoButton 原生按钮，用户主动点
   两者都要求用户先同意《用户隐私保护指引》；基础库 2.32.3+ 可用
   wx.requirePrivacyAuthorize 主动触发，否则由微信在点按钮时自行弹。
   回调 {ok:true,nick,avatar} 或 {ok:false,why,msg}，why 用来决定下一步提示。 */
function wxProfileFlow(api,cb){
  const done=function(r){ try{ cb(r); }catch(e){} };
  if(!api) return done({ok:false,why:"noapi",msg:"当前环境没有微信接口"});
  const readSelf=function(){
    if(typeof api.getUserInfo!=="function") return done({ok:false,why:"noapi",msg:"基础库没有 getUserInfo"});
    api.getUserInfo({
      success:function(r){
        const u=(r&&(r.userInfo||r))||null;
        const nick=String((u&&u.nickName)||"");
        if(!nick||/^微信用户/.test(nick)) return done({ok:false,why:"anon",msg:"微信只回了匿名资料"});
        done({ok:true,nick:nick,avatar:String(u.avatarUrl||"")});
      },
      fail:function(e){ done({ok:false,why:"deny",msg:String((e&&e.errMsg)||"没拿到授权")}); }
    });
  };
  const askBtn=function(){
    if(typeof api.createUserInfoButton!=="function") return done({ok:false,why:"nobtn",msg:"基础库没有授权按钮"});
    done({ok:false,why:"needbtn",msg:"需要点一下授权按钮"});
  };
  const gate=function(){
    if(typeof api.getSetting!=="function") return askBtn();
    api.getSetting({
      success:function(s){ (s&&s.authSetting&&s.authSetting["scope.userInfo"]===true)?readSelf():askBtn(); },
      fail:function(){ askBtn(); }
    });
  };
  if(typeof api.requirePrivacyAuthorize==="function"){
    api.requirePrivacyAuthorize({
      success:function(){ gate(); },
      fail:function(e){ done({ok:false,why:"privacy",msg:String((e&&e.errMsg)||"没有同意隐私保护指引")}); }
    });
    return;
  }
  gate();
}

/* 已授权后的静默刷新：进资料面板时顺手同步一次微信最新资料，
   只在已经授权过（authWx=1）时执行，没授权一律走门禁，不偷偷写资料 */
function silentWxProfile(){
  const api=HOST.api;
  if(!IS_WECHAT||!api||save.authWx!==1) return;
  if(typeof api.getSetting!=="function"||typeof api.getUserInfo!=="function") return;
  api.getSetting({
    success:function(s){
      if(!(s&&s.authSetting&&s.authSetting["scope.userInfo"]===true)) return;
      api.getUserInfo({
        success:function(r){
          const u=(r&&(r.userInfo||r))||null;
          applyWxProfile(u,true,false);
        }
      });
    }
  });
}

/* 微信头像：一律走开放数据域共享画布。
   以前这里用 wx.getImageInfo 去读微信头像那个第三方域名，
   没配 downloadFile 合法域名就直接 fail；开发者工具 3.18.2 会把这条 fail
   当 error 上报，上报钩子自己递归，控制台就变成
   "reporter error: Maximum call stack size exceeded"。
   开放数据域画布不依赖任何域名白名单，绕开这一整条坑。 */
function takeWechatAvatar(url){
  grabWechatAvatar(false);
}

/* 微信头像兜底：主域拿不到 https 链接时才走这里（开放数据域画共享画布）。
   注意小游戏没有 canvasToTempFilePath，抓出来的像素没法落盘成文件，
   所以只用于临时展示；拿不到就直接引导相册，不再空等 3 秒。 */
let avGrabBusy=false;
const WX_AV_HINT="微信头像没取到，点「一键更新微信昵称和头像」再授权一次";
function grabWechatAvatar(autoPick){
  const doPick=function(){ if(autoPick!==false && !IS_WECHAT) pickAvatar(); };
  const odc=WX.getOpenDataContext?WX.getOpenDataContext():null;
  if(!odc||!WX.createCanvas){
    if(autoPick===false) toast(IS_WECHAT?WX_AV_HINT:"这台设备取不到头像，可以点相册自己选一张",3);
    else doPick();
    return;
  }
  if(avGrabBusy) return;
  avGrabBusy=true;
  const S=96, PIECE=90;              /* 抓 90×90，避开右下角标记点 */
  odc.postMessage({ type:"selfavatar", size:S });
  let tries=0;
  const retry=function(){
    if(tries>=6){
      avGrabBusy=false;
      toast(autoPick===false?WX_AV_HINT:"微信头像没取到，点「一键更新微信昵称和头像」再授权一次",3);
      doPick();
      return;
    }
    setTimeout(check,300);
  };
  const check=function(){
    tries++;
    let ok=false, canvas=null;
    try{
      const c=WX.createCanvas(); c.width=S; c.height=S;
      const g=c.getContext("2d");
      g.clearRect(0,0,S,S);
      /* 共享画布是按 dpr 放大的，取左上角 96×96 逻辑像素那一块 */
      g.drawImage(odc.canvas,0,0,Math.round(S*DPR),Math.round(S*DPR),0,0,S,S);
      const px=g.getImageData(S-1,S-1,1,1).data;
      ok=!!(px && px[0]>150 && px[2]>150 && px[1]<140 && px[3]>150);
      canvas=c;
    }catch(e){ ok=false; }
    if(!ok){ retry(); return; }
    try{
      WX.canvasToTempFilePath({ canvas:canvas, x:0, y:0, width:PIECE, height:PIECE,
        destWidth:160, destHeight:160, fileType:"png",
        success:function(r){
          const p=r&&r.tempFilePath;
          if(!p){ retry(); return; }
          avGrabBusy=false; Sfx.coin();
          applyAvatar(p);
          toast("已换上微信头像");
          rankSent=false;                /* 下一帧重画榜单，把角落里的头像盖掉 */
        },
        fail:function(){ retry(); } });
    }catch(e){ retry(); }
  };
  setTimeout(check,350);
}

function useWechatProfile(){
  /* 微信端只认授权来的资料，不给任何自定义入口；其他端才允许相册选图 */
  if(IS_WECHAT){ toast("点资料面板的「一键更新微信昵称和头像」",3); return; }
  pickAvatar();
}

function drawTab(x,y,w,h,label,on,fn){
  HITS.push({x:x,y:y,w:w,h:h,fn:fn});
  ctx.save();
  ctx.beginPath(); rr(ctx,x,y,w,h,h*.5);
  ctx.fillStyle=on?P.orange:"rgba(36,28,24,.06)"; ctx.fill();
  ctx.lineWidth=on?3:2.5; ctx.strokeStyle=on?P.ink:"rgba(36,28,24,.28)"; ctx.stroke();
  ctx.font=(on?"900 ":"800 ")+Math.round(h*.40)+"px "+FONT;
  ctx.fillStyle=on?"#FFF6E8":"rgba(36,28,24,.62)";
  ctx.textAlign="center"; ctx.textBaseline="middle";
  ctx.fillText(label,x+w/2,y+h/2+1);
  ctx.restore();
}

function drawRank(dt){
  HITS.length=0;
  ctx.fillStyle="#FDF6E8"; ctx.fillRect(0,0,W,H);

  ctx.save();
  ctx.beginPath(); ctx.arc(W/2,44,22,0,TAU);
  ctx.fillStyle=P.gold; ctx.fill(); ctx.lineWidth=3; ctx.strokeStyle=P.ink; ctx.stroke();
  ctx.font="21px "+FONT; ctx.textAlign="center"; ctx.textBaseline="middle";
  ctx.fillStyle=P.ink; ctx.fillText("★",W/2,45);
  ctx.restore();
  sticker("排行榜",W/2,104,Math.min(W*.105,32),P.orange);

  const cw=Math.min(W-28,440), cx=(W-cw)/2;
  const r=saveRecText(), cy=126, chh=62;
  uiCard(cx,cy,cw,chh);
  /* 数据源跟着 tab 走：全服榜里的名次、差距都来自服务器，顶部这颗★也必须是服务器那份，
     否则「我★9」和榜内我★20 同屏打架；好友榜发给开放数据域的就是本地存档，这里也回本地口径 */
  const sv=(Rank.tab===0&&Rank.mine)?Rank.mine:null;
  const tStar=sv?(+sv.st||0):r.starSum;
  const tFish=sv?(+sv.s||0):r.catches;
  const tSec =sv?(+sv.sec||0):(r.timeSum||0);
  /* 有自定义头像就画头像，没有才用猫头 chip；网络头像没加载完时先显示名字首字，别留空圆 */
  if(save.avatar||save.avatarPath) drawUserAvatar(save.avatar,String(save.nick||"我").slice(0,1),cx+12,cy+8,46,true);
  else drawCatChip(cx+34,cy+chh/2,save.catSkin);

  const pos=Rank.myRank||rankMyPos();
  const nickTxt=String((sv&&sv.n)||save.nick||"抓鱼小猫");
  ctx.save();
  /* 「我」徽章：让人一眼认出自己那行 */
  ctx.beginPath(); rr(ctx,cx+56,cy+9,18,16,5);
  ctx.fillStyle=P.orange; ctx.fill();
  ctx.font="900 9.5px "+FONT; ctx.fillStyle="#FFF6E8";
  ctx.textAlign="center"; ctx.textBaseline="middle";
  ctx.fillText("我",cx+65,cy+17.5);
  ctx.textAlign="left"; ctx.font="900 12.5px "+FONT; ctx.fillStyle=P.ink;
  ctx.fillText(fitText(nickTxt,Math.max(72,cw-250),"900 12.5px "+FONT),cx+80,cy+17);
  ctx.font="800 10.5px "+FONT; ctx.fillStyle="rgba(36,28,24,.5)";
  ctx.fillText(fitText("★"+tStar+" · 鱼 "+tFish+" · 用时 "+(tSec?fmtSec(tSec):"--:--"),Math.max(96,cw-160),"800 10.5px "+FONT),cx+80,cy+38);
  /* 这个渲染环境里 textAlign:'right' 会时灵时不灵（实测右端会跑出去压到按钮），
     统一改成量好宽度再左对齐 */
  const RGX=cx+cw-62;
  const rt=function(t,y,font,color){
    ctx.save(); ctx.font=font;
    ctx.textAlign="left"; ctx.textBaseline="middle"; ctx.fillStyle=color;
    ctx.fillText(t,RGX-ctx.measureText(String(t)).width,y);
    ctx.restore();
  };
  if(Rank.tab===1){
    /* 好友榜：别把「全服第几」端到好友面前，那是另一张榜 */
    rt("好友榜",cy+24,"900 11px "+FONT,"rgba(36,28,24,.42)");
    rt("和好友比星",cy+40,"800 8.5px "+FONT,"rgba(232,118,60,.85)");
  }else if(!rankMode()){
    rt("在线榜未开",cy+24,"900 11px "+FONT,"rgba(36,28,24,.35)");
  }else{
    rt(pos?("全服第 "+pos):"打一局就上榜",cy+24,"900 11px "+FONT,pos?P.orange:"rgba(36,28,24,.35)");
    if(pos>1){
      const gap=Rank.gap||0;
      const upName=(Rank.mine&&Rank.mine.upName)||rankUpName();
      rt(gap>0?("差 "+gap+"★ 追上"+(upName||"上一名")):"同分，用时再快点",cy+40,"800 8.5px "+FONT,"rgba(232,118,60,.85)");
    }else if(pos===1){
      rt("守擂中",cy+40,"800 8.5px "+FONT,"#C98A1E");
    }
  }
  ctx.restore();

  const bw=44,bh=25,bx=cx+cw-bw-10,by=cy+(chh-bh)/2;
  ctx.save(); ctx.beginPath(); rr(ctx,bx,by,bw,bh,8);
  ctx.fillStyle="rgba(36,28,24,.06)"; ctx.fill();
  ctx.lineWidth=2; ctx.strokeStyle="rgba(36,28,24,.30)"; ctx.stroke();
  ctx.font="800 10.5px "+FONT; ctx.fillStyle="rgba(36,28,24,.62)";
  ctx.textAlign="center"; ctx.textBaseline="middle";
  ctx.fillText("资料",bx+bw/2,by+bh/2+0.5); ctx.restore();
  HITS.push({x:bx,y:by,w:bw,h:bh,fn:function(){ Sfx.step(); openProfile("rank"); }});

  const ty=cy+chh+12, th=34;
  const crown=crownReady();
  /* 右侧留出 40 给"刷新"：榜单是拉出来的，得给用户一个自己能按的入口 */
  const rw2=40, rgap=8;
  const tabsW=cw-rw2-rgap-(crown?70:0);
  const tw=(tabsW-6)/2;
  drawTab(cx,ty,tw,th,"全服榜",Rank.tab===0,function(){
    if(!rankMode()){ Sfx.step(); toast("在线榜还没开通"); return; }
    Sfx.step(); Rank.tab=0; rankFetch(true);
  });
  drawTab(cx+tw+6,ty,tw,th,"好友榜",Rank.tab===1,function(){ Sfx.step(); Rank.tab=1; rankSent=false;
    /* 切到好友榜才真正需要这份授权，这时候弹框理由最正当 */
    if(IS_WECHAT) askFriendAuth(function(){ rankSent=false; rankSentAt=0; });
  });
  if(crown){
    const bw2=64, bx2=cx+tabsW+6;
    HITS.push({x:bx2,y:ty,w:bw2,h:th,fn:function(){ claimCrown(); }});
    ctx.save(); ctx.beginPath(); rr(ctx,bx2,ty,bw2,th,th*.5);
    const grd=ctx.createLinearGradient(bx2,ty,bx2,ty+th);
    grd.addColorStop(0,"#FFD874"); grd.addColorStop(1,"#E8A62E");
    ctx.fillStyle=grd; ctx.fill();
    ctx.lineWidth=2.5; ctx.strokeStyle=P.ink; ctx.stroke();
    ctx.textAlign="center"; ctx.textBaseline="middle";
    ctx.font="900 12px "+FONT; ctx.fillStyle=P.ink;
    ctx.fillText("领奖",bx2+bw2/2,ty+th/2+1);
    ctx.restore();
  }

  /* ---- 刷新按钮 ----
     三个状态：冷却中显示剩余秒数（点它只提示，不发请求）、
     请求中显示旋转弧、空闲显示"刷新"。 */
  (function(){
    const rx=cx+cw-rw2, ry=ty;
    const cd=rankRefreshCd();
    const busy=(Rank.tab===0 && Rank.state==="loading");
    ctx.save();
    ctx.beginPath(); rr(ctx,rx,ry,rw2,th,10);
    ctx.fillStyle= cd>0?"rgba(36,28,24,.05)":(busy?"rgba(232,118,60,.10)":"rgba(232,118,60,.16)");
    ctx.fill();
    ctx.lineWidth=2;
    ctx.strokeStyle= cd>0?"rgba(36,28,24,.18)":"rgba(232,118,60,.52)";
    ctx.stroke();
    ctx.textAlign="center"; ctx.textBaseline="middle";
    if(busy && !cd){
      const a0=(Game.t*3.4)%TAU;
      ctx.beginPath(); ctx.arc(rx+rw2/2,ry+th/2,8.5,a0,a0+TAU*.7);
      ctx.lineWidth=2.4; ctx.lineCap="round"; ctx.strokeStyle="rgba(206,92,42,.9)"; ctx.stroke();
    }else if(cd>0){
      ctx.font="900 11px "+FONT; ctx.fillStyle="rgba(36,28,24,.34)";
      ctx.fillText(Math.ceil(cd/1000)+"s",rx+rw2/2,ry+th/2+0.5);
    }else{
      ctx.font="900 11px "+FONT; ctx.fillStyle="#C0472A";
      ctx.fillText("刷新",rx+rw2/2,ry+th/2+0.5);
    }
    ctx.restore();
    HITS.push({x:rx,y:ry,w:rw2,h:th,fn:rankRefreshManual});
  })();

  const x=cx, y=ty+th+10, w=cw, h=H-y-72;
  if(Rank.tab===0) drawRankOnline(x,y,w,h,dt);
  else drawRankFriends(x,y,w,h,dt);

  if(Rank.tab===1){
    /* 好友榜最容易“冷场”：只有自己一个人时，把分享做成主按钮，别让人只能干看着 */
    const sw=Math.round((cw-10)*.56);
    uiBtn("分享给好友",cx,y+h+10,sw,42,function(){ Sfx.step(); shareScore(); },true);
    uiBtn("返回小院",cx+sw+10,y+h+10,cw-sw-10,42,function(){ Sfx.back(); goHome(); },false);
  }else{
    uiBtn("返回小院",cx,y+h+10,cw,42,function(){ Sfx.back(); goHome(); },false);
  }
}

function drawRankOnline(x,y,w,h,dt){
  ctx.save();
  ctx.beginPath(); rr(ctx,x,y,w,h,18); ctx.fillStyle=P.paper; ctx.fill(); ctx.clip();
  ctx.textAlign="center"; ctx.textBaseline="middle";

  if(!rankMode()){
    ctx.font="900 14px "+FONT; ctx.fillStyle="rgba(36,28,24,.62)";
    ctx.fillText("全服榜还没开通",x+w/2,y+h/2-26);
    ctx.font="700 11.5px "+FONT; ctx.fillStyle="rgba(36,28,24,.45)";
    ctx.fillText(IS_WECHAT?"微信端已接云开发，重进一次游戏试试":"开通后能看到所有玩家的抓鱼成绩",x+w/2,y+h/2+2);
    ctx.font="700 10px "+FONT; ctx.fillStyle="rgba(36,28,24,.30)";
    ctx.fillText(IS_WECHAT?"仍在失败请检查云函数 rank 是否部署":"开发者：填游戏里 RANK_CFG 的 AppID / AppKey",x+w/2,y+h/2+30);
  }else if(Rank.state==="loading" && !Rank.list.length){
    /* 空面板 + 一行小字最像“卡死了”。先摆几行骨架，让人看见“榜马上就来” */
    const skH=Math.min(54,Math.max(44,h/9));
    ctx.save();
    for(let i=0;i<9;i++){
      const ry=y+8+i*skH, rh=skH-6;
      if(ry+rh>y+h-46) break;
      ctx.beginPath(); rr(ctx,x+8,ry,w-16,rh,12);
      ctx.fillStyle=i%2?"rgba(36,28,24,.035)":"rgba(36,28,24,.055)"; ctx.fill();
      const mid=ry+rh/2;
      ctx.beginPath(); rr(ctx,x+18,mid-8,14,16,5);
      ctx.fillStyle="rgba(36,28,24,.05)"; ctx.fill();
      ctx.beginPath(); ctx.arc(x+48,mid,11,0,TAU);
      ctx.fillStyle="rgba(36,28,24,.06)"; ctx.fill();
      ctx.beginPath(); rr(ctx,x+66,mid-10,Math.min(104,w*.34),10,5);
      ctx.fillStyle="rgba(36,28,24,.05)"; ctx.fill();
      ctx.beginPath(); rr(ctx,x+66,mid+3,Math.min(62,w*.21),8,4);
      ctx.fillStyle="rgba(36,28,24,.04)"; ctx.fill();
      ctx.beginPath(); rr(ctx,x+w-70,mid-8,44,7,3.5);
      ctx.fillStyle="rgba(36,28,24,.045)"; ctx.fill();
    }
    ctx.restore();
    ctx.textAlign="center"; ctx.textBaseline="middle";
    ctx.font="800 12.5px "+FONT; ctx.fillStyle="rgba(36,28,24,.50)";
    ctx.fillText("正在连服务器…",x+w/2,y+h-32);
    ctx.font="700 10px "+FONT; ctx.fillStyle="rgba(36,28,24,.30)";
    ctx.fillText("第一次进来要等云函数醒来，最多 15 秒",x+w/2,y+h-15);
  }else if(Rank.state==="err"){
    ctx.font="800 12.5px "+FONT; ctx.fillStyle="rgba(200,80,60,.85)";
    ctx.fillText("没连上成绩服务器",x+w/2,y+h/2-30);
    /* 把真实原因摆出来：真机上截图就能定位，不用猜。按像素宽折行（不按字数切，
       否则单词会被拦腰斩断），最多两行 */
    const why=String(Rank.err||"").replace(/\s+/g," ").trim();
    if(why){
      ctx.font="700 9.5px "+FONT; ctx.fillStyle="rgba(36,28,24,.42)";
      const maxW=w-36, lines=[];
      let line="";
      for(const ch of why.slice(0,90)){
        if(ctx.measureText(line+ch).width>maxW){
          lines.push(line);
          if(lines.length>=2){ line=""; break; }
          line=ch;
        }else line+=ch;
      }
      if(line&&lines.length<2) lines.push(line);
      for(let i=0;i<lines.length;i++) ctx.fillText(lines[i],x+w/2,y+h/2-14+i*13);
    }
    ctx.font="700 11px "+FONT; ctx.fillStyle="rgba(36,28,24,.40)";
    ctx.fillText(rankMode()==="http"?"点这里重试 · 检查榜单域名是否已加白名单":"点这里重试 · 集合建好就自动恢复",x+w/2,y+h/2+18);
    HITS.push({x:x,y:y,w:w,h:h,fn:function(){ Sfx.step(); rankFetch(true); }});
  }else if(!Rank.list.length){
    ctx.font="800 12.5px "+FONT; ctx.fillStyle="rgba(36,28,24,.50)";
    ctx.fillText("全服榜还是空的，你就是第一个",x+w/2,y+h/2-10);
    ctx.font="700 11px "+FONT; ctx.fillStyle="rgba(36,28,24,.38)";
    ctx.fillText("先抢几条鱼再回来看看",x+w/2,y+h/2+14);
  }else{
    const rows=Rank.list, pad=10;
    const isMine=function(p){ return !!(p && (p.me || (save.uid && p.id===save.uid))); };
    const myRank=Rank.myRank||rankMyPos();
    const showPinned=!rows.some(isMine) && myRank>0;
    const rowH=Math.min(54,Math.max(42,h/9));
    const reserve=showPinned?(rowH+14):0;
    const max=Math.min(rows.length,Math.max(1,Math.floor((h-26-reserve)/rowH)));
    const avS=Math.min(26,rowH-20);

    function rankRow(i,rankNo,name,star,sec,score,mine,ry,avatar){
      if(mine){
        ctx.beginPath(); rr(ctx,x+6,ry+2,w-12,rowH-4,12);
        ctx.fillStyle="rgba(232,118,60,.16)"; ctx.fill();
      }else if(i%2===0){
        ctx.beginPath(); rr(ctx,x+6,ry+2,w-12,rowH-4,12);
        ctx.fillStyle="rgba(36,28,24,.045)"; ctx.fill();
      }
      const rankColor = rankNo===1?"#C98A1E":(rankNo===2?"#8C8C8C":(rankNo===3?"#B4713A":"rgba(36,28,24,.42)"));
      ctx.textAlign="center"; ctx.textBaseline="middle";
      if(rankNo===1){
        /* 第一名挂个小金冠：让"抢第一"这件事有画面感 */
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(x+pad+1,ry+rowH/2-4);
        ctx.lineTo(x+pad+1,ry+rowH/2-14);
        ctx.lineTo(x+pad+6,ry+rowH/2-8);
        ctx.lineTo(x+pad+11,ry+rowH/2-15);
        ctx.lineTo(x+pad+16,ry+rowH/2-8);
        ctx.lineTo(x+pad+21,ry+rowH/2-14);
        ctx.lineTo(x+pad+21,ry+rowH/2-4);
        ctx.closePath();
        ctx.fillStyle="#F2C14E"; ctx.fill();
        ctx.lineWidth=1.6; ctx.strokeStyle="rgba(36,28,24,.6)"; ctx.stroke();
        ctx.restore();
      }
      ctx.font=(rankNo<4?"900 ":"800 ")+(rankNo<4?15:13)+"px "+FONT;
      ctx.fillStyle=rankColor;
      ctx.fillText(String(rankNo),x+pad+11,ry+rowH/2+(rankNo===1?5:0));

      /* 头像：有自定义图就用，没有画首字 */
      const avX=x+pad+26, avY=ry+(rowH-avS)/2;
      drawUserAvatar(mine?(save.avatar||save.avatarPath):avatar,name.slice(0,1),avX,avY,avS,mine);

      const nameX=avX+avS+8;
      const rightW=64;
      ctx.save();
      ctx.beginPath(); ctx.rect(nameX,ry,w-(nameX-x)-rightW,rowH); ctx.clip();
      ctx.textAlign="left"; ctx.font="900 12.5px "+FONT; ctx.fillStyle=P.ink;
      ctx.fillText(name,nameX,ry+rowH/2-7);
      if(mine){
        const nw=Math.min(ctx.measureText(name).width,w*.36);
        ctx.beginPath(); rr(ctx,nameX+nw+6,ry+rowH/2-14,18,14,4);
        ctx.fillStyle=P.orange; ctx.fill();
        ctx.font="900 9px "+FONT; ctx.fillStyle="#FFF6E8";
        ctx.textAlign="center"; ctx.fillText("我",nameX+nw+15,ry+rowH/2-6.5);
      }
      ctx.textAlign="left"; ctx.font="700 10px "+FONT; ctx.fillStyle="rgba(36,28,24,.45)";
      ctx.fillText(sec?("用时 "+fmtSec(sec)):"用时 --:--",nameX,ry+rowH/2+9);
      ctx.restore();

      /* 右侧两行，和好友榜画布一样：上面★（排序依据），下面鱼（累计战果）。
         同样避开 textAlign:'right'，量宽左对齐才不会被裁掉 */
      const rgx=x+w-pad-4;
      const rtRow=function(t,y,font,color){
        ctx.font=font; ctx.textAlign="left"; ctx.textBaseline="middle"; ctx.fillStyle=color;
        ctx.fillText(t,rgx-ctx.measureText(String(t)).width,y);
      };
      rtRow("★"+star,ry+rowH/2-7,"900 13.5px "+FONT,"#C98A1E");
      rtRow("鱼 "+score,ry+rowH/2+9,"700 10px "+FONT,"rgba(36,28,24,.42)");
    }

    for(let i=0;i<max;i++){
      const p=rows[i];
      rankRow(i,i+1,p.n,p.st,p.sec,p.s,isMine(p),y+4+i*rowH,p.a);
    }
    if(showPinned){
      const ry=y+4+max*rowH+8, mr=Rank.mine||{}, rr2=saveRecText();
      ctx.save(); ctx.strokeStyle="rgba(36,28,24,.14)"; ctx.lineWidth=1.5;
      if(ctx.setLineDash) ctx.setLineDash([5,5]);
      ctx.beginPath(); ctx.moveTo(x+18,ry); ctx.lineTo(x+w-18,ry); ctx.stroke();
      if(ctx.setLineDash) ctx.setLineDash([]); ctx.restore();
      rankRow(max+1,myRank,String(mr.n||save.nick||"抓鱼小猫"),
        (+mr.st||rr2.starSum),(+mr.sec||rr2.timeSum),(+mr.s||save.catches),true,ry+6,(mr.a||save.avatar));
    }else{
      /* 榜刚起步（就几个人）时下面空得慌，补一块"往上冲"的提示，别像加载失败 */
      const usedBot=y+4+max*rowH, roomLeft=y+h-28-usedBot;
      if(rows.length<=4&&roomLeft>110){
        const bxx=x+12, bww=w-24, bhh=Math.min(120,roomLeft-30);
        const byy=usedBot+14;
        ctx.save(); ctx.beginPath(); rr(ctx,bxx,byy,bww,bhh,14);
        ctx.fillStyle="rgba(232,118,60,.06)"; ctx.fill();
        if(ctx.setLineDash) ctx.setLineDash([6,5]);
        ctx.lineWidth=2; ctx.strokeStyle="rgba(232,118,60,.42)"; ctx.stroke();
        if(ctx.setLineDash) ctx.setLineDash([]); ctx.restore();
        const c0=byy+bhh/2;
        ctx.textAlign="center"; ctx.textBaseline="middle";
        ctx.font="900 12.5px "+FONT; ctx.fillStyle="rgba(232,118,60,.95)";
        ctx.fillText("榜才刚开张，挤进前列很容易",x+w/2,c0-20);
        ctx.font="700 10.5px "+FONT; ctx.fillStyle="rgba(36,28,24,.52)";
        ctx.fillText("多打几关、把星星攒起来就能往上挪",x+w/2,c0+2);
        ctx.font="700 10px "+FONT; ctx.fillStyle="rgba(36,28,24,.34)";
        ctx.fillText("每周守住第一名，能领 100 鱼骨",x+w/2,c0+22);
      }
      ctx.textAlign="center"; ctx.textBaseline="middle";
      if(Rank.stale && Rank.err){
        /* 拉失败了但手里有上次数据：说明这是旧表，别让人误当实时排名 */
        ctx.font="800 9.5px "+FONT; ctx.fillStyle="rgba(200,80,60,.75)";
        ctx.fillText("上次结果 · "+(Rank.cachedAt?rankAgo(Rank.cachedAt):"刚刚")+" · 点这里重试",x+w/2,y+h-10);
        HITS.push({x:x,y:y+h-26,w:w,h:24,fn:function(){ Sfx.step(); rankFetch(true); }});
      }else if(Rank.state==="loading"){
        ctx.font="800 9.5px "+FONT; ctx.fillStyle="rgba(36,28,24,.35)";
        ctx.fillText(Rank.stale?"下面是上次结果，正在拉最新…":"正在更新…",x+w/2,y+h-10);
      }else{
        ctx.font="700 9.5px "+FONT; ctx.fillStyle="rgba(36,28,24,.30)";
        ctx.fillText("星星多的靠前 · 同星比用时短 · 成绩实时同步",x+w/2,y+h-10);
      }
    }
  }
  ctx.restore();

  ctx.save();
  ctx.beginPath(); rr(ctx,x,y,w,h,18);
  ctx.lineWidth=3; ctx.strokeStyle=P.ink; ctx.stroke();
  ctx.restore();
}

function drawRankFriends(x,y,w,h,dt){
  const odc=WX.getOpenDataContext?WX.getOpenDataContext():null;
  const sc=odc?odc.canvas:null;
  rankEmpty+=dt; frWaitT+=dt;
  let ready=false, scReset=false;

  if(odc){
    /* 共享画布的物理尺寸必须由主域来定：开放数据域里设 width 在部分基础库上不生效，
       那边却仍按 DPR 放大绘制，结果整块榜被放大、右侧和底部被裁掉。
       尺寸变了就重置 rankSent，逼开放数据域按新尺寸重画一遍。 */
    if(sc){
      const pw=Math.round(w*DPR), ph=Math.round(h*DPR);
      if(sc.width!==pw||sc.height!==ph){ sc.width=pw; sc.height=ph; rankSent=false; rankEmpty=0; scReset=true; }
    }
    ready=!!(sc&&sc.width);
    const rr3=saveRecText();
    const msg={type:"show",key:"best",keys:["best","time","meta"],nick:String(save.nick||""),auth:frAuth,
      me:{ n:String(save.nick||"我"), st:rr3.starSum, sec:rr3.timeSum, fish:rr3.catches, done:rr3.done, a:avatarValue(save.avatar) },
      w:w,h:h,dpr:DPR};
    /* 关键：面板尺寸/缩放进阶一变就重发。以前只在 rankSent 为 false 时发过一次，
       开放数据域还按旧尺寸排版，主域又把画布缩放铺满，结果行被放大、右侧信息被切掉 */
    const sizeChanged=Math.abs(rankSentW-w)>0.5||Math.abs(rankSentH-h)>0.5||rankSentDpr!==DPR;
    const sig=[String(save.nick||""),rr3.starSum,rr3.timeSum,rr3.catches,rr3.done,String(save.avatar||""),frAuth].join("|");
    const canSend=Date.now()-(rankSentAt||0)>320;
    if(canSend && (!rankSent || sizeChanged || sig!==rankSentSig || (!ready && rankEmpty>0.35))){
      odc.postMessage(msg);
      rankSent=true; rankSentW=w; rankSentH=h; rankSentDpr=DPR;
      rankSentSig=sig; rankSentAt=Date.now(); rankEmpty=0;
    }
  }

  ctx.save();
  ctx.beginPath(); rr(ctx,x,y,w,h,18);
  ctx.fillStyle=P.paper; ctx.fill();
  ctx.clip();
  if(ready&&!scReset){ ctx.drawImage(sc,0,0,sc.width,sc.height,x,y,w,h); }
  else if(!scReset){
    ctx.textAlign="center"; ctx.textBaseline="middle";
    ctx.font="700 13px "+FONT; ctx.fillStyle="rgba(36,28,24,.5)";
    ctx.fillText(Native.on?"点这里打开 Game Center 排行榜":(IS_ALIPAY?"本端暂不支持好友榜":(IS_DOUYIN?"排行榜要在抖音里打开":(PLATFORM==="web"?"网页版看不了好友榜":"排行榜要在微信里打开"))),x+w/2,y+h/2-14);
    ctx.font="700 11px "+FONT; ctx.fillStyle="rgba(36,28,24,.35)";
    ctx.fillText(Native.on?"好友榜由 Apple Game Center 提供":(PLATFORM==="web"?"去微信里打开，好友成绩才看得到":"好友玩过之后这里就有名次了"),x+w/2,y+h/2+10);
    ctx.font="700 10px "+FONT; ctx.fillStyle="rgba(36,28,24,.28)";
    ctx.fillText("好友榜按星星数排名",x+w/2,y+h/2+32);
    if(Native.on) HITS.push({x:x,y:y,w:w,h:h,fn:function(){ Sfx.step(); Native.gcShow(); }});
  }
  ctx.restore();

  /* 官方硬限制：开放数据域不能向主域发送消息（只有主域→子域的单向通道）。
     所以子域那套 frerr/frok 回传在真机上永远收不到，主域不能拿它当判断依据。
     这里只信主域自己 getSetting 读出来的 frAuth：
       deny    → 用户明确拒过，给一条能点的"去开启"；
       unknown → 刚问过还没结果，绝不能弹条——之前那条"超时就提示没授权"的假警报，
                 就是靠子域回传落空才一直挂着，把好友那一行压住，看着像好友位是空的；
       ok      → 正常显示，什么都不加。 */
  if(IS_WECHAT && (frAuth==="deny" || frErr)){
    const bh=32, by=y+h-bh-7;
    ctx.save();
    ctx.beginPath(); rr(ctx,x+8,by,w-16,bh,10);
    ctx.fillStyle="rgba(232,118,60,.13)"; ctx.fill();
    ctx.lineWidth=1.5; ctx.strokeStyle="rgba(232,118,60,.52)"; ctx.stroke();
    ctx.textAlign="center"; ctx.textBaseline="middle";
    ctx.font="800 10.5px "+FONT; ctx.fillStyle="#C0472A";
    ctx.fillText(frAuth==="deny"?"点这里允许「使用你的微信朋友信息」":"好友数据没取到 · 点这里重新授权",x+w/2,by+bh/2+0.5);
    ctx.restore();
    HITS.push({x:x+8,y:by,w:w-16,h:bh,fn:function(){
      Sfx.step();
      if(frAuth==="deny"){
        openFriendSetting(function(){ frErr=""; rankSent=false; rankSentAt=0; });
        return;
      }
      /* 还没问过：先弹官方授权；弹不出来（工具/老库）再去设置页兜底 */
      askFriendAuth(function(ok){
        frErr=""; rankSent=false; rankSentAt=0;
        if(!ok) openFriendSetting(function(){ frErr=""; rankSent=false; rankSentAt=0; });
      });
    }});
  }

  /* 托管数据是好友榜唯一的原料：自己没写进微信，好友那边永远是空位，而且从界面上完全看不出来。
     判定只认主域自己的写入回执（upScoreState），不掺子域状态——那条通道本来就不通。 */
  const kvBad = IS_WECHAT && upScoreState==="fail" && frAuth!=="deny" && !frErr;
  if(kvBad){
    const bh=32, by=y+h-bh-7;
    ctx.save();
    ctx.beginPath(); rr(ctx,x+8,by,w-16,bh,10);
    ctx.fillStyle="rgba(232,118,60,.13)"; ctx.fill();
    ctx.lineWidth=1.5; ctx.strokeStyle="rgba(232,118,60,.52)"; ctx.stroke();
    ctx.textAlign="center"; ctx.textBaseline="middle";
    ctx.font="800 10.5px "+FONT; ctx.fillStyle="#C0472A";
    ctx.fillText("你的成绩还没传到微信 · 点这里重传（好友才看得到）",x+w/2,by+bh/2+0.5);
    ctx.restore();
    HITS.push({x:x+8,y:by,w:w-16,h:bh,fn:function(){
      Sfx.step();
      frSelfKv=-1; rankSent=false; rankSentAt=0;
      uploadScore();
      toast("正在重传成绩…");
    }});
  }

  ctx.beginPath(); rr(ctx,x,y,w,h,18);
  ctx.lineWidth=3; ctx.strokeStyle=P.ink; ctx.stroke();
}

/* ===================== 主循环 ===================== */
function update(dt){
  if(Game.paused) return;
  Game.t+=dt;
  /* 换场景把弹簧能量清零：不然从扑鱼切回首页，猫会带着上一段的过冲先抖一下 */
  if(Game.visScene!==Scene){ Game.visScene=Scene; if(typeof catVisReset==="function") catVisReset(); }
  if(Game.toastT>0) Game.toastT=Math.max(0,Game.toastT-dt);
  if(Game.timeFlash>0) Game.timeFlash=Math.max(0,Game.timeFlash-dt);
  if(Game.mode==="play"&&(Scene==="play")){
    if(Game.tug){ Game.tug.t+=dt; if(Game.tug.t>=Game.tug.dur) resolveTug(false); }
    const target=Game.tug?0:1;
    Game.timeScale=lerp(Game.timeScale,target,Game.tug?.55:.16);
    updatePlay(dt*Game.timeScale,dt);
  }else if(Game.mode==="perform"){
    const p=Game.perform; p.t+=dt;
    const off=p.rage?1.05:0;
    if(p.t>off+4.65) finishPerform();
  }else if(Game.mode==="home"){
    updateDeco(dt);
    updateHome(dt);
  }
  if(Scene==="tut") updateTut(dt);
  updatePerk(dt);
  // 猫的情绪插值
  const c=Game.cat,t=Game.catT;
  c.tailAmp=lerp(c.tailAmp,t.tailAmp,.12);
  c.earBack=lerp(c.earBack,t.earBack+(Game.earTwitch>0?.30:0),.14);
  c.headTilt=lerp(c.headTilt,t.headTilt,.14);
  c.pupil=lerp(c.pupil,t.pupil,.25);
  c.frontAngle=lerp(c.frontAngle,t.frontAngle,.18);
  c.tailPhase+=dt*(2.4+c.tailAmp*7);
  c.squash=1+Math.sin(Game.t*2.4)*.012;
  /* 眨眼 */
  Game.blinkWait=(Game.blinkWait===undefined?rand(1.2,3.4):Game.blinkWait)-dt;
  if(Game.blinkWait<=0){
    Game.blinkWait=rand(3.1,5.8);
    if(Game.mode!=="perform") c.blinkT=.13;
  }
  if(c.blinkT>0) c.blinkT=Math.max(0,c.blinkT-dt);
  /* 耳朵偶尔抽一下 */
  Game.earWait=(Game.earWait===undefined?rand(2,4):Game.earWait)-dt;
  if(Game.earWait<=0){ Game.earWait=rand(2.6,5.4); Game.earTwitch=.18; }
  if(Game.earTwitch>0) Game.earTwitch=Math.max(0,Game.earTwitch-dt);
  Game.comboPop=Math.min(1,Game.comboPop+dt*3.2);
  Game.missPop=Math.min(1,Game.missPop+dt*3.2);
  Game.basketPop=Math.min(1,Game.basketPop+dt*3.2);
  Game.hintT=Math.max(0,Game.hintT-dt);
  Game.hintMsgT=Math.max(0,Game.hintMsgT-dt);
  Game.shake*=Math.pow(.0025,dt);
  if(Game.moodTimer>0){
    Game.moodTimer-=dt;
    if(Game.moodTimer<=0&&Game.mode!=="perform") setMood("cold",0);
  }
  if(Game.mode==="play"&&Game.moodTimer<=0){
    const r=clamp(Game.combo/8,0,1);
    setMood(r>=.75?"angry":r>=.4?"alert":"cold",0);
  }
  updateParticles(dt);
}

function render(dt){
  HITS.length=0;
  if(Scene!=="profile" && Scene!=="gate") destroyProfBtn();   /* 离开资料/门禁就收回原生授权按钮 */
  if(ctx.setTransform) ctx.setTransform(UISCALE,0,0,UISCALE,0,0); else ctx.scale(UISCALE,UISCALE);
  ctx.clearRect(0,0,W,H);
  const sh=Game.shake;
  if(sh>.002) ctx.save(), ctx.translate(rand(-1,1)*sh*10,rand(-1,1)*sh*10);

  if(Scene==="home") drawHome(dt);
  else if(Scene==="map") { drawHome(dt); drawMap(); }
  else if(Scene==="how") { drawHome(dt); drawHow(); }
  else if(Scene==="play") drawPlay(dt);
  else if(Scene==="clear") { drawPlay(dt); drawClear(); }
  else if(Scene==="over") { drawPlay(dt); drawOver(); }
  else if(Scene==="rank") drawRank(dt);
  else if(Scene==="profile"){ if(profileFrom==="rank") drawRank(dt); else drawHome(dt); drawProfile(dt); }
  else if(Scene==="gate") drawGate(dt);
  else if(Scene==="tut") drawTut(dt);
  else if(Scene==="shop"){ drawHome(dt); drawShop(); }
  else drawHome(dt);

  if(sh>.002) ctx.restore();
  drawKb();          /* 昵称输入层压在最上面 */
}

/* ===================== 平台能力（小游戏必备的生命周期与兜底） =====================
 * 这些都不影响玩法，但缺了线上就会出现"说不清"的问题：切后台回来没声音、
 * 来电后 BGM 一直哑、内存告警后头像全变白、发了新版本玩家还在玩旧包、
 * 分享出去点回来落不进那一关。全部按"能力探测 + try/catch"接，
 * 哪个平台没有哪个 API 就静默跳过，绝不让它拖垮主循环。
 * ==================================================================== */
function track(ev,data){
  try{ if(WX.reportAnalytics) WX.reportAnalytics(ev,data||{}); }catch(e){}
}
/* 本地环形错误日志：线上出问题时，让用户把设置页的"最近错误"截一下就能定位，
   不用等他把 console 抄下来。最多 6 条、单条 160 字，绝不吃满 storage。 */
function errLog(msg){
  try{
    let arr=[];
    try{ arr=JSON.parse(WX.getStorageSync("bfmcat_err")||"[]")||[]; }catch(e){ arr=[]; }
    if(!(arr instanceof Array)) arr=[];
    arr.push({ t:Date.now(), m:String(msg||"").slice(0,160) });
    if(arr.length>6) arr=arr.slice(arr.length-6);
    WX.setStorageSync("bfmcat_err", JSON.stringify(arr));
  }catch(e){}
}
function dropAvatarCache(){
  try{ for(const k in avImgs) delete avImgs[k]; }catch(e){}
  try{ for(const k in avLoading) delete avLoading[k]; }catch(e){}
}
function initPlatform(){
  if(!IS_WECHAT) return;
  const api=HOST.api; if(!api) return;

  /* 1) 常亮：抓鱼要一直盯水面，自动锁屏最打断 */
  try{ if(api.setKeepScreenOn) api.setKeepScreenOn({ keepScreenOn:true }); }catch(e){}

  /* 2) 前后台。切走就停音、把存档推一次；回来把音频恢复、清掉暂停态 */
  let backAt=0;
  try{
    if(api.onHide) api.onHide(function(){
      backAt=Date.now();
      Game.hidden=true;
      /* 打到一半切走：直接挂起。iOS 上 rAF 会停，但计时和音效状态容易错位，
         回来先看「歇一下」再继续，别让玩家回来发现已经输了 */
      if(Scene==="play"&&Game.mode==="play") Game.paused=true;
      try{ Sfx.duck(true); }catch(e){}
      cloudSavePush();
      track("app_hide",{});
    });
  }catch(e){}
  try{
    if(api.onShow) api.onShow(function(res){
      Game.hidden=false;
      /* 只有不在关卡里才清暂停：关卡内的暂停交给玩家自己点「继续抢」 */
      if(backAt&&Date.now()-backAt>3000&&Scene!=="play") Game.paused=false;
      try{ Sfx.duck(false); }catch(e){}
      /* 分享回流：卡片里带 lv=，点回来直接落那一关（仍然要过资料门禁） */
      const q=(res&&res.query)||{};
      if(q.lv&&hasWxProfile()&&(Scene==="home"||Scene==="map")){
        const lv=clamp(parseInt(q.lv,10)||1,1,save.maxLevel||1);
        startLevel(lv);
      }
      track("app_show",{q:Object.keys(q).join(",")});
    });
  }catch(e){}

  /* 3) 音频被打断（来电 / 闹钟 / 别的 App 出声）：先挂起，结束再续 */
  try{
    if(api.onAudioInterruptionBegin) api.onAudioInterruptionBegin(function(){
      Game.audioCut=true;
      try{ Sfx.duck(true); }catch(e){}
    });
  }catch(e){}
  try{
    if(api.onAudioInterruptionEnd) api.onAudioInterruptionEnd(function(){
      Game.audioCut=false;
      try{ Sfx.duck(false); }catch(e){}
    });
  }catch(e){}

  /* 4) 内存告警：只丢网络头像（重下便宜），图集留着（重下最贵） */
  try{ if(api.onMemoryWarning) api.onMemoryWarning(function(){ dropAvatarCache(); }); }catch(e){}

  /* 5) 断网：成绩先落本机，别让玩家以为是手机卡了 */
  try{
    if(api.onNetworkStatusChange) api.onNetworkStatusChange(function(r){
      if(r&&r.isConnected) return;
      toast("网络断了，成绩先存本机，联网后自动同步");
      errLog("network offline");
    });
  }catch(e){}

  /* 6) 未捕获异常落本地日志 */
  try{ if(api.onError) api.onError(function(e){ errLog("error:"+((e&&(e.message||e.errMsg))||e)); }); }catch(e){}
  try{
    if(api.onUnhandledRejection) api.onUnhandledRejection(function(e){
      errLog("reject:"+((e&&e.reason&&(e.reason.message||e.reason))||e));
    });
  }catch(e){}

  /* 7) 更新管理：新包下好就提示重启，别让人一直玩旧版本（成绩在云端，重启不丢） */
  try{
    if(api.getUpdateManager){
      const um=api.getUpdateManager();
      if(um&&um.onUpdateReady){
        um.onUpdateReady(function(){
          try{
            if(um.showModal) um.showModal({
              title:"有新版本",
              content:"新版本已经准备好，重启一下就能用，成绩不会丢",
              showCancel:false,
              confirmText:"马上重启",
              success:function(){ if(um.applyUpdate) um.applyUpdate(); }
            });
            else if(um.applyUpdate) um.applyUpdate();
          }catch(e){ if(um.applyUpdate) um.applyUpdate(); }
        });
      }
    }
  }catch(e){}
}

/* ===================== 启动 ===================== */
function boot(){
  loadSave();
  const dailyGain=dailyGift();        /* 跨天回来的第一件事：签到发鱼骨 */
  rankInit();      /* 首次启动就生成并记住 uid + 昵称 */
  /* 没拿到微信资料就先别上榜：别让榜上先冒出个"抓鱼小猫123"的占位名 */
  if(!IS_WECHAT || hasWxProfile()) rankSubmit();    /* 顺手同步一次身份/最好成绩，排行榜上先有自己的位置 */
  if(IS_WECHAT && hasWxProfile()) uploadScoreSoon();  /* 托管数据先写好，好友榜才看得见你 */
  /* 云端存档：换手机或清缓存后，把进度拉回来。延迟 600ms，先让首屏出来再拉，
     拉到且比本地新才覆盖（本地没存档时一律采纳）。 */
  if(IS_WECHAT && RANK_CFG.env){
    setTimeout(function(){
      cloudSavePull(function(took){
        if(!took) return;
        if(Scene==="gate" && hasWxProfile()) leaveGate();      /* 云端带回了微信资料，门禁自动放行 */
        else if(Scene==="profile" && save.nickSet) closeProfile(false);
        rankSubmit();
      });
    },600);
    try{ if(typeof wx!=="undefined" && wx.onHide) wx.onHide(function(){ cloudSavePush(); }); }catch(e){}
  }
  layout();
  if (PLATFORM === "web") webRelayout(true);
  Sfx.setMuted(!!save.muted);
  try{ if(WX.setInnerAudioOption) WX.setInnerAudioOption({obeyMuteSwitch:false,mixWithOther:true}); }catch(e){}
  Portal.boot();  initRewardAd();   /* 激励视频提前建实例 + 预载，进失败页时能立刻弹 */
  initPlatform();                   /* 生命周期、音频中断、内存告警、更新管理、错误日志 */
  /* 冷启动就带着分享参数（好友点卡片来的）：资料门禁过了直接落关 */
  try{
    const api0=HOST.api;
    const lo=(api0&&api0.getLaunchOptionsSync)?api0.getLaunchOptionsSync():null;
    const q0=(lo&&lo.query)||{};
    if(q0.lv&&hasWxProfile()){
      setTimeout(function(){
        startLevel(clamp(parseInt(q0.lv,10)||1,1,save.maxLevel||1));
      },320);
    }
  }catch(e){}
  /* 微信端先过资料门禁：没有微信昵称和头像不许开局。
     抖音/支付宝/网页没有微信资料接口，直接进教学/首页。 */
  if(IS_WECHAT && !hasWxProfile()){
    openGate();
    setTimeout(function(){
      const api=HOST.api;
      if(api&&typeof api.requirePrivacyAuthorize==="function"){
        try{
          api.requirePrivacyAuthorize({
            success:function(){},
            fail:function(){ gateMsg="需要先同意《用户隐私保护指引》"; }
          });
        }catch(e){}
      }
    },420);
  }else if(!save.tut){
    startTut();
  }
  /* 签到提示：等首屏/教程/门禁都落定再冒，别盖在弹窗上 */
  if(dailyGain>0){
    setTimeout(function(){
      if(Scene==="home") toast("每日签到 · 连续 "+(save.dailyStreak||1)+" 天 · +"+dailyGain+" 鱼骨",2.6);
      else Game.pendDaily="每日签到 · 连续 "+(save.dailyStreak||1)+" 天 · +"+dailyGain+" 鱼骨";
    },1500);
  }

  WX.onTouchStart(function(e){
    const t=e.touches&&e.touches[0]; if(!t) return;
    let x=t.clientX, y=t.clientY;
    /* 网页版画布可能被 CSS 拉伸，先把指针坐标换算回逻辑坐标 */
    if(PLATFORM==="web"&&cv&&cv.getBoundingClientRect){
      const r=cv.getBoundingClientRect();
      if(r.width&&r.height){ x=(x-r.left)*(W/r.width); y=(y-r.top)*(H/r.height); }
    }
    onTap(x, y);
  });
  if(WX.onShareAppMessage) WX.onShareAppMessage(function(){
    return {title:"不许抢我的鱼 · 水面抢鱼，我抢到 "+((saveRecText().catches)||0)+" 条了",
            query:"from=menu&lv="+clamp(save.maxLevel||1,1,LEVEL_N), imageUrl:""};
  });
  if(WX.showShareMenu) WX.showShareMenu({withShareTicket:true});

  let last=Date.now();
  function frame(){
    const now=Date.now();
    let dt=(now-last)/1000; last=now;
    if(dt>.05) dt=.05;
    update(dt);
    render(dt);
    RAF(frame);
  }
  RAF(frame);
}


boot();