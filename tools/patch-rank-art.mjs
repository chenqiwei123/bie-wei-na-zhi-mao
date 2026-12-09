import fs from "node:fs";
const file = "D:/AI/game/bie-wei-na-zhi-mao-source/src/game.js";
let t = fs.readFileSync(file, "utf8");
const log = []; let bad = 0;
function rep(name, a, b, all) {
  const n = t.split(a).length - 1;
  if (!all && n !== 1) { log.push("FAIL " + name + " 命中" + n); bad++; return; }
  if (!n) { log.push("FAIL " + name + " 命中0"); bad++; return; }
  t = t.split(a).join(b); log.push("ok   " + name + (all ? " x" + n : ""));
}

/* ================= 排行榜：成绩双键上传 ================= */
rep("uploadScore-kv", `  WX.setUserCloudStorage({
    KVDataList:[{ key:"best", value:JSON.stringify({
      wxgame:{ score:r.starSum, update_time:Math.floor(Date.now()/1000) }
    })}],
    fail:function(){}
  });`,
`  WX.setUserCloudStorage({
    KVDataList:[
      { key:"best", value:JSON.stringify({
        wxgame:{ score:r.starSum, update_time:Math.floor(Date.now()/1000) }
      })},
      { key:"fish", value:String(r.catches) }
    ],
    fail:function(){}
  });`);

/* 失败时也上传，别让好友榜里没有自己 */
rep("upload-on-over", `  Native.gcSubmit(save.catches||0);
  Sfx.fail(); setMood("smug",2);`,
`  Native.gcSubmit(save.catches||0);
  uploadScore();
  Sfx.fail(); setMood("smug",2);`);

/* 打开榜单先同步一次自己的成绩 */
rep("upload-on-rank", `function openRank(){
  Scene="rank";
  rankT=0; rankSent=false; rankEmpty=0;
}`,
`function openRank(){
  Scene="rank";
  rankT=0; rankSent=false; rankEmpty=0;
  uploadScore();
}`);

/* 空态文案：区分「拉取中」和「没好友玩」 */
rep("rank-placeholder", `    ctx.fillText(Native.on?"点这里打开 Game Center 排行榜":(IS_ALIPAY?"本端暂不支持好友榜":(IS_DOUYIN?"排行榜要在抖音里打开":(PLATFORM==="web"?"网页版看不了好友榜":"排行榜要在微信里打开"))),x+w/2,y+h/2-10);
    ctx.font="700 11px "+FONT; ctx.fillStyle="rgba(36,28,24,.35)";
    ctx.fillText(Native.on?"好友榜由 Apple Game Center 提供":(PLATFORM==="web"?"在微信/抖音小游戏里打开才有人比":"好友玩过之后这里就有名次了"),x+w/2,y+h/2+12);`,
`    ctx.fillText(Native.on?"点这里打开 Game Center 排行榜":(IS_ALIPAY?"本端暂不支持好友榜":(IS_DOUYIN?"排行榜要在抖音里打开":(PLATFORM==="web"?"网页版看不了好友榜":(odc?"正在拉取好友数据…":"排行榜要在微信里打开")))),x+w/2,y+h/2-10);
    ctx.font="700 11px "+FONT; ctx.fillStyle="rgba(36,28,24,.35)";
    ctx.fillText(Native.on?"好友榜由 Apple Game Center 提供":(PLATFORM==="web"?"在微信/抖音小游戏里打开才有人比":(odc?"只有玩过的好友才会出现在这里":"好友玩过之后这里就有名次了")),x+w/2,y+h/2+12);`);

/* 右上角刷新 */
rep("rank-refresh", `  uiBtn("返回小院",cx,y+h+12,cw,44,function(){ Sfx.back(); Scene="home"; },false);`,
`  /* 右上角刷新：重新拉一次好友数据 */
  ctx.save();
  ctx.beginPath(); ctx.arc(W-40,56,18,0,TAU);
  ctx.fillStyle="rgba(255,255,255,.92)"; ctx.fill();
  ctx.lineWidth=2.6; ctx.strokeStyle=P.ink; ctx.stroke();
  ctx.fillStyle=P.ink; ctx.font="800 16px "+FONT;
  ctx.textAlign="center"; ctx.textBaseline="middle";
  ctx.fillText("↻",W-40,57);
  ctx.restore();
  HITS.push({x:W-58,y:38,w:36,h:36,fn:function(){ Sfx.step(); uploadScore(); rankSent=false; rankEmpty=0; toast("正在刷新好友榜"); }});

  uiBtn("返回小院",cx,y+h+12,cw,44,function(){ Sfx.back(); Scene="home"; },false);`);

/* ================= 猫：眼睛颜色表 ================= */
rep("eye-col", `const CAPTIONS=`, `const EYE_COL={orange:"#F0A458",bald:"#F0A458",blocky:"#E58A5C",muscle:"#DE8B58",
  sakura:"#E2688C",neon:"#4FD3C6",mecha:"#74D6EA",bomb:"#E8833A"};

const CAPTIONS=`);

rep("drawface-call", `  drawFace(c,S,ink);

  // 胡须`, `  drawFace(c,S,ink,EYE_COL[skinId]||"#EFA15C");

  // 胡须`);

/* ================= 猫：落地投影 ================= */
rep("ground-shadow", `  if(Game.mode!=="perform") c.translate(0,Math.sin(Game.t*2.4)*1.9);`,
`  if(Game.mode!=="perform") c.translate(0,Math.sin(Game.t*2.4)*1.9);
  /* 落地投影，让猫不飘 */
  if(Game.mode!=="perform"){
    c.save(); c.globalAlpha=.15; c.fillStyle="#241C18";
    c.beginPath(); c.ellipse(4,7,42,6.5,0,0,TAU); c.fill();
    c.restore();
  }`);

/* ================= 猫：身体体积 ================= */
rep("body-volume", `  // 腮部阴影
  c.save(); c.globalAlpha=.13; c.fillStyle="#000";`,
`  /* 体积感：左上柔光 + 右侧侧影 */
  c.save();
  let bg1=c.createRadialGradient(-4,-74,3,-4,-74,44);
  bg1.addColorStop(0,"rgba(255,255,255,.24)"); bg1.addColorStop(1,"rgba(255,255,255,0)");
  c.fillStyle=bg1; c.beginPath(); c.ellipse(-4,-74,38,42,0,0,TAU); c.fill();
  bg1=c.createRadialGradient(34,-34,2,34,-34,26);
  bg1.addColorStop(0,"rgba(36,28,24,.16)"); bg1.addColorStop(1,"rgba(36,28,24,0)");
  c.fillStyle=bg1; c.beginPath(); c.ellipse(30,-32,21,40,0,0,TAU); c.fill();
  c.restore();

  // 腮部阴影
  c.save(); c.globalAlpha=.13; c.fillStyle="#000";`);

/* ================= 猫：头部柔光 + 绒毛 ================= */
rep("head-volume", `  /* 元气猫：猫耳发箍 + 呆毛 / 耳机 / 护目镜 */`,
`  /* 头顶柔光 */
  c.save();
  let hg1=c.createRadialGradient(-8,-16,3,-8,-16,hr*1.02);
  hg1.addColorStop(0,"rgba(255,255,255,.30)");
  hg1.addColorStop(.55,"rgba(255,255,255,.06)");
  hg1.addColorStop(1,"rgba(255,255,255,0)");
  c.fillStyle=hg1; c.beginPath(); c.ellipse(-4,-10,hr*.88,hr*.80,0,0,TAU); c.fill();
  c.restore();

  /* 两颊绒毛 */
  c.save(); c.strokeStyle=ink; c.lineWidth=2.1; c.fillStyle=k.fur;
  [[-1],[1]].forEach(function(sd){
    for(let i=0;i<3;i++){
      const xx=sd[0]*(hr-3-i*1.8), yy=-2+i*9;
      c.beginPath();
      c.moveTo(xx,yy-4.5); c.lineTo(xx+sd[0]*12,yy+0.5); c.lineTo(xx,yy+5.5);
      c.closePath(); c.fill(); c.stroke();
    }
  });
  c.restore();

  /* 元气猫：猫耳发箍 + 呆毛 / 耳机 / 护目镜 */`);

/* ================= 猫：眼睛加虹膜与高光 ================= */
rep("face-sig", `function drawFace(c,S,ink){
  const ex1=-10, ex2=26, ey=-4;
  const eye=(S.blinkT>0)?"closed":(S.eye||"half");`,
`function drawFace(c,S,ink,iris){
  const ex1=-10, ex2=26, ey=-4;
  const eye=(S.blinkT>0)?"closed":(S.eye||"half");
  const IRIS=iris||"#EFA15C";`);

rep("eye-half", `      c.save();
      c.beginPath(); c.ellipse(x,ey+1,10,7,0,0,TAU);
      c.fillStyle="#FFFDF6"; c.fill();
      c.beginPath(); c.ellipse(x+pupil*1.6,ey+2,4.6*pupil,5.6,0,0,TAU);
      c.fillStyle=ink; c.fill();
      c.beginPath(); c.moveTo(x-10,ey-2); c.quadraticCurveTo(x,ey-6,x+10,ey-2);
      c.lineTo(x+10,ey-2); c.lineWidth=4.5; c.strokeStyle=ink; c.stroke();
      c.restore();`,
`      c.save();
      c.beginPath(); c.ellipse(x,ey+1,10,7,0,0,TAU);
      c.fillStyle="#FFFDF6"; c.fill();
      const ix=x+pupil*1.6;
      c.beginPath(); c.ellipse(ix,ey+2,4.9*pupil,5.9,0,0,TAU);
      c.fillStyle=IRIS; c.fill();
      c.beginPath(); c.ellipse(ix,ey+2.6,2.8*pupil,4.2,0,0,TAU);
      c.fillStyle=ink; c.fill();
      c.beginPath(); c.arc(ix-1.7,ey+0.2,1.7,0,TAU);
      c.fillStyle="rgba(255,255,255,.95)"; c.fill();
      c.beginPath(); c.moveTo(x-10.5,ey-1); c.quadraticCurveTo(x,ey-6.8,x+10.5,ey-1);
      c.lineWidth=5; c.strokeStyle=ink; c.lineCap="round"; c.stroke();
      c.restore();`);

rep("eye-wide", `      c.beginPath(); c.ellipse(x,ey,11,11.5,0,0,TAU);
      c.fillStyle="#FFFDF6"; c.fill(); c.strokeStyle=ink; c.lineWidth=2.6; c.stroke();
      c.beginPath(); c.ellipse(x+pupil*1.2,ey,7.4*pupil,8.6*pupil,0,0,TAU);
      c.fillStyle=ink; c.fill();
      c.save(); c.globalAlpha=.95; c.fillStyle="#FFF";
      c.beginPath(); c.arc(x+pupil*1.2-2.6,ey-3.4,2.2,0,TAU); c.fill(); c.restore();`,
`      c.beginPath(); c.ellipse(x,ey,11,11.5,0,0,TAU);
      c.fillStyle="#FFFDF6"; c.fill(); c.strokeStyle=ink; c.lineWidth=2.6; c.stroke();
      const wx1=x+pupil*1.2;
      c.beginPath(); c.ellipse(wx1,ey,6.6*pupil,7.8*pupil,0,0,TAU);
      c.fillStyle=IRIS; c.fill();
      c.beginPath(); c.ellipse(wx1,ey+0.4,3.5*pupil,5.6*pupil,0,0,TAU);
      c.fillStyle=ink; c.fill();
      c.save(); c.globalAlpha=.95; c.fillStyle="#FFF";
      c.beginPath(); c.arc(wx1-2.8,ey-3.6,2.2,0,TAU); c.fill();
      c.beginPath(); c.arc(wx1+2.2,ey+3.2,1.2,0,TAU); c.fill(); c.restore();`);

/* ================= 猫：前爪脚趾 ================= */
rep("paw-toes", `  c.beginPath(); c.ellipse(0,52,13+(k.muscle?4:0),8,0,0,TAU);
  c.fillStyle=k.light; c.fill(); c.stroke();`,
`  c.beginPath(); c.ellipse(0,52,13+(k.muscle?4:0),8,0,0,TAU);
  c.fillStyle=k.light; c.fill(); c.stroke();
  c.beginPath();
  c.moveTo(-6,53.5); c.lineTo(-6,58.5);
  c.moveTo(0,54.5); c.lineTo(0,59.5);
  c.moveTo(6,53.5); c.lineTo(6,58.5);
  c.strokeStyle="rgba(36,28,24,.38)"; c.lineWidth=1.6; c.stroke();`);

/* ================= 爆弹猫：翻领 + 毛边下摆 ================= */
rep("jacket-lapel", `    /* 拉链 */
    c.beginPath(); c.moveTo(-3,-100); c.lineTo(-3,-54);
    c.strokeStyle=k.trim; c.lineWidth=3; c.stroke();`,
`    /* 拉链 */
    c.beginPath(); c.moveTo(-3,-100); c.lineTo(-3,-54);
    c.strokeStyle=k.trim; c.lineWidth=3; c.stroke();
    /* 翻领 */
    c.fillStyle=k.trim;
    c.beginPath(); c.moveTo(-3,-101); c.lineTo(-17,-92); c.lineTo(-4,-79); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(-3,-101); c.lineTo(11,-95); c.lineTo(-2,-85); c.closePath(); c.fill();
    c.strokeStyle="rgba(36,28,24,.5)"; c.lineWidth=1.6;
    c.beginPath(); c.moveTo(-3,-101); c.lineTo(-17,-92); c.lineTo(-4,-79); c.closePath(); c.stroke();
    c.beginPath(); c.moveTo(-3,-101); c.lineTo(11,-95); c.lineTo(-2,-85); c.closePath(); c.stroke();
    /* 下摆毛边 */
    c.beginPath();
    for(let bi=0;bi<5;bi++){ const fx=-34+bi*15.5; c.moveTo(fx+6.5,-56); c.arc(fx,-56,6.5,0,TAU); }
    c.fillStyle="#F6F1E6"; c.fill();
    c.strokeStyle="rgba(36,28,24,.4)"; c.lineWidth=1.5; c.stroke();`);

console.log(log.join("\n"));
if (bad) { console.error(bad + " 条失败，未写盘"); process.exit(1); }
fs.writeFileSync(file, t, "utf8");
console.log("written");
