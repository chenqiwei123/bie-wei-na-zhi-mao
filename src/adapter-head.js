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

const SYS = (WX && WX.getSystemInfoSync) ? WX.getSystemInfoSync()
  : (typeof window !== "undefined" && window.innerWidth)
    ? { windowWidth:window.innerWidth, windowHeight:window.innerHeight, pixelRatio:window.devicePixelRatio||1 }
    : { windowWidth:375, windowHeight:812, pixelRatio:2 };
const cv = (WX && WX.createCanvas) ? WX.createCanvas()
  : (typeof canvas !== "undefined" ? canvas : null);

/* 三端都有 requestAnimationFrame，缺少时用 setTimeout 兜住 */
const RAF = (typeof requestAnimationFrame === "function")
  ? function(cb){ requestAnimationFrame(cb); }
  : function(cb){ setTimeout(function(){ cb(Date.now()); }, 16); };
