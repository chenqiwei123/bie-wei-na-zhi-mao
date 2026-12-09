/* 1.1.9 内容补丁：双鱼错开出水 / 关卡章节与奖励 / 元气猫皮肤 / 鱼皮
   用法：node tools/patch-1.1.9.mjs [--dry]
   每条替换都断言唯一命中，避免误改。 */
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")), "..");
const file = path.join(root, "src", "game.js");
const dry = process.argv.includes("--dry");

let text = fs.readFileSync(file, "utf8");
const log = [];
let failed = 0;

function rep(name, oldStr, newStr) {
  const n = text.split(oldStr).length - 1;
  if (n !== 1) {
    log.push(`FAIL ${name}: 命中 ${n} 次`);
    failed++;
    return;
  }
  text = text.replace(oldStr, () => newStr);
  log.push(`ok   ${name}`);
}

/* 1. 猫皮肤 / 鱼皮肤商品表 */
rep("CATS+FOODS", `const CATS=[
  {id:"orange",name:"橘猫",price:0,desc:"标准款，尾巴像弹簧"},
  {id:"bald",name:"秃头猫",price:120,desc:"头顶反光，越急越亮"},
  {id:"blocky",name:"方块猫",price:180,desc:"追尾巴是直角转弯"},
  {id:"muscle",name:"肌肉猫",price:240,desc:"爪比脑袋还大"}
];

const FOODS=[
  {id:"fish",name:"银鳞鱼",price:0,desc:"最常见的河鱼"},
  {id:"shrimp",name:"珊瑚鱼",price:60,desc:"尾鳍偏红"},
  {id:"pudding",name:"金鳞鱼",price:90,desc:"光一照就发亮"},
  {id:"sausage",name:"锦鲤",price:120,desc:"抢到它算运气"}
];`, `const CATS=[
  {id:"orange",name:"橘猫",price:0,desc:"标准款，尾巴像弹簧"},
  {id:"bald",name:"秃头猫",price:120,desc:"头顶反光，越急越亮"},
  {id:"blocky",name:"方块猫",price:180,desc:"追尾巴是直角转弯"},
  {id:"muscle",name:"肌肉猫",price:240,desc:"爪比脑袋还大"},
  {id:"sakura",name:"樱花猫",price:300,desc:"猫耳发箍，元气满格"},
  {id:"neon",name:"电玩猫",price:360,desc:"耳机一戴，抢鱼像打排位"},
  {id:"mecha",name:"机甲猫",price:420,desc:"银蓝装甲，护目镜还没摘"}
];

const FOODS=[
  {id:"fish",name:"银鳞鱼",price:0,desc:"最常见的河鱼"},
  {id:"shrimp",name:"珊瑚鱼",price:60,desc:"尾鳍偏红"},
  {id:"pudding",name:"金鳞鱼",price:90,desc:"光一照就发亮"},
  {id:"sausage",name:"锦鲤",price:120,desc:"抢到它算运气"},
  {id:"star",name:"星空鱼",price:180,desc:"深蓝鳞片里有碎钻"},
  {id:"candy",name:"糖果鱼",price:240,desc:"粉白相间，像颗软糖"},
  {id:"jade",name:"青花鱼",price:300,desc:"白底青纹，尾鳍描边"}
];`);

rep("SKIN", `  muscle:{fur:"#C97A4A",shade:"#9E552F",light:"#E09A6C",line:P.ink,muscle:true}
};`, `  muscle:{fur:"#C97A4A",shade:"#9E552F",light:"#E09A6C",line:P.ink,muscle:true},
  /* 元气猫三款：猫耳发箍 / 呆毛 / 腮红 / 小披风 / 铃铛，原创造型 */
  sakura:{fur:"#F0A8C6",shade:"#CE7DA0",light:"#FBD6E6",line:P.ink,
    buns:true,blush:true,cape:"#9C7BD6",bell:"#F3C64E",collar:"#FFF4F8"},
  neon:{fur:"#8FE6DA",shade:"#4FBDB2",light:"#D6FBF5",line:P.ink,
    headset:true,blush:true,cape:"#2E3F6B",bell:"#FF7BD0",collar:"#EAF9FF"},
  mecha:{fur:"#C9D6E3",shade:"#8FA2B4",light:"#EDF4FA",line:P.ink,
    visor:true,cape:"#3B4A5C",bell:"#FF9A3D",collar:"#DCE7F0"}
};`);

rep("FISH_SKIN", `  sausage:{back:"#B8453C",body:"#E77F73",belly:"#FBD3CE",fin:"#D2635A",accent:"#8A2E28"}
};`, `  sausage:{back:"#B8453C",body:"#E77F73",belly:"#FBD3CE",fin:"#D2635A",accent:"#8A2E28"},
  star:   {back:"#1B2A4A",body:"#3E5C8C",belly:"#CBDDF6",fin:"#6E8FC4",accent:"#F2C14E"},
  candy:  {back:"#E39AB4",body:"#FBE3ED",belly:"#FFF9FC",fin:"#F3BBD1",accent:"#B4507A"},
  jade:   {back:"#4C7FB5",body:"#F7FBFE",belly:"#FFFFFF",fin:"#7FB0D6",accent:"#2A4E74"}
};`);

/* 2. 章节 + 关卡名 */
rep("LEVEL_META", `  return {fishN,itv,airT,lockP,pawSp,target,time,penalty,
    fakeP:lv>=5?.30:0, doubleP:lv>=7?.40:0, feintP:lv>=10?.32:0};
}`, `  return {fishN,itv,airT,lockP,pawSp,target,time,penalty,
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
function levelMeta(lv){ return LEVEL_META[clamp(lv-1,0,LEVEL_META.length-1)]; }`);

/* 3. 双鱼错开 0.2–0.6 秒 + 左右两个跳点 */
rep("scheduleJump", `function scheduleJump(){
  const can=s=>s.state==="swim"&&s.pendingJump<=0&&s.fakeT<=0;
  const n=Game.doubleP>0&&chance(Game.doubleP)?2:1;
  let done=0;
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
    f.pendingJump=rand(0,.22);
    done++;
  }
  /* 至少保证一条真跳 */
  if(done===0){
    const s=Game.fish.find(x=>x.state==="swim");
    if(s) s.pendingJump=.05;
  }
  Game.jumpTimer=Game.itv*rand(.82,1.22);
}`, `function scheduleJump(){
  const can=s=>s.state==="swim"&&s.pendingJump<=0&&s.fakeT<=0;
  const n=Game.doubleP>0&&chance(Game.doubleP)?2:1;
  /* 双鱼出水时左右各一个跳点，第二次出手必须换手 */
  const lanes=chance(.5)?[.57,.82]:[.82,.57];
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
}`);

/* 4. startJump 接受指定跳点；双鱼给稍长的滞空窗口 */
rep("startJump", `function startJump(f){
  f.state="jump"; f.jt=0; f.tugT=0;
  f.x0=f.x; f.y0=f.y;
  if(f.x<W*.50) f.x=rand(W*.52,W*.66);
  if(f.x>W*.90) f.x=W*.90;
  f.dx=rand(-34,58)*L.cs;`, `function startJump(f){
  f.state="jump"; f.jt=0; f.tugT=0;
  f.x0=f.x; f.y0=f.y;
  const duo=f.lane!=null;
  if(duo) f.x=W*f.lane+rand(-.015,.015)*W;
  else if(f.x<W*.50) f.x=rand(W*.52,W*.66);
  if(f.x>W*.90) f.x=W*.90;
  f.dx=duo?rand(-22,24)*L.cs:rand(-34,58)*L.cs;`);

rep("airT-duo", `  f.airT=Game.airT*rand(.95,1.06);
  f.riseT=f.airT*.13;`, `  f.airT=Game.airT*rand(.95,1.06);
  if(f.lane!=null) f.airT=Math.max(f.airT,.64);   /* 双鱼：留够 0.64 秒反应窗 */
  f.riseT=f.airT*.13;`);

/* 5. 开局横幅冻结 + 待跳鱼计入空中名额 */
rep("intro-freeze", `function updatePlay(d,rt){
  const g=Game;
  if(g.tLeft>0){`, `function updatePlay(d,rt){
  const g=Game;
  /* 开局横幅 1.5 秒：计时与鱼群都先停，先看清本关叫什么 */
  if(g.introT>0){ g.introT=Math.max(0,g.introT-rt); return; }
  if(g.tLeft>0){`);

rep("pending-gate", `  const jumping=g.fish.filter(f=>f.state==="jump"||f.state==="tug").length;
  const maxJ=g.doubleP>0?2:1;
  if(!g.tug&&jumping<maxJ){`, `  const jumping=g.fish.filter(f=>f.state==="jump"||f.state==="tug").length;
  const pending=g.fish.filter(f=>f.pendingJump>0).length;
  const maxJ=g.doubleP>0?2:1;
  if(!g.tug&&jumping+pending<maxJ){`);

rep("state-fields", `  t:0, overReason:"", resStars:1, perk:null,`, `  t:0, overReason:"", resStars:1, perk:null,
  introT:0, resGain:0, resFirst:false, resGift:false,`);

rep("newFish-lane", `    x0:0, y0:0, dx:0,`, `    x0:0, y0:0, dx:0, lane:null,`);

/* 6. 开新关：横幅时间 + 提示文案 */
rep("startLevel-intro", `  Game.hintT=(lv<=2)?5.0:0; Game.hintMsg=""; Game.hintMsgT=0;`,
  `  Game.introT=1.5; Game.resGain=0; Game.resFirst=false; Game.resGift=false;
  Game.hintT=(lv<=2)?5.0:0; Game.hintMsg=""; Game.hintMsgT=0;`);

rep("toasts", `  if(lv===5) toast("鱼会假跳出：水面响了，它没出来");
  else if(lv===7) toast("两条鱼会同时跳，猫只抢一条");
  else if(lv===10) toast("猫开始虚晃一爪");`, `  if(lv===5) toast("第 5 关 · 假动作：水面响了，鱼没出来");
  else if(lv===7) toast("第 7 关 · 双鱼出水：两条错开半秒跳");
  else if(lv===10) toast("第 10 关 · 虚晃一爪：猫爪落空是假的");`);

/* 7. 通关奖励：首通 +20 骨，章节宝箱 +50 骨 */
rep("finishPerform", `function finishPerform(){
  Game.mode="clear"; Scene="clear";
  const tg=Game.target||6;
  let stars=1;
  if(Game.caught>=tg&&Game.catBones<=2) stars=2;
  if(Game.caught>=tg&&Game.catBones===0&&Game.crit>=1) stars=3;
  save.bones+=10+stars*10;
  save.wins=(save.wins||0)+1;
  save.stars[Game.level]=Math.max(save.stars[Game.level]||0,stars);
  save.maxLevel=Math.max(save.maxLevel||1,Game.level+1);
  persist();
  Game.resStars=stars;`, `function finishPerform(){
  Game.mode="clear"; Scene="clear";
  const tg=Game.target||6, lv=Game.level;
  let stars=1;
  if(Game.caught>=tg&&Game.catBones<=2) stars=2;
  if(Game.caught>=tg&&Game.catBones===0&&Game.crit>=1) stars=3;
  const prev=save.stars[lv]||0;
  const first=prev===0;
  let gain=10+stars*10;
  if(first) gain+=20;                          /* 首通奖励：让「再打一关」立刻有回报 */
  let gift=false;
  if(lv%3===0&&!(save.chapterGift&&save.chapterGift[lv])){
    save.chapterGift=save.chapterGift||{};
    save.chapterGift[lv]=1;
    gain+=50; gift=true;                       /* 章节宝箱：每 3 关一次 */
  }
  save.bones+=gain;
  save.wins=(save.wins||0)+1;
  save.stars[lv]=Math.max(prev,stars);
  save.maxLevel=Math.max(save.maxLevel||1,lv+1);
  persist();
  Game.resStars=stars; Game.resGain=gain; Game.resFirst=first; Game.resGift=gift;`);

/* 8. 存档兼容 */
rep("defaultSave", `  return { bones:20, catSkin:"orange", foodSkin:"fish", catAct:"",
    stars:{}, maxLevel:1, level:1, muted:false, places:0, tut:0,`, `  return { bones:20, catSkin:"orange", foodSkin:"fish", catAct:"",
    stars:{}, chapterGift:{}, maxLevel:1, level:1, muted:false, places:0, tut:0,`);

rep("loadSave", `  if(!save.stars) save.stars={};`, `  if(!save.stars) save.stars={};
  if(!save.chapterGift) save.chapterGift={};`);

/* 9. 地图：章节名 + 下一站 */
rep("map-header", `  ctx.fillText("通关 "+r.done+"/"+LEVEL_N+"  ★"+r.starSum+"  抢鱼 "+r.catches+" 条  最高连击 ×"+r.combo,x+18,y+50);`,
  `  const nlv=clamp(save.maxLevel||1,1,LEVEL_N);
  ctx.fillText("通关 "+r.done+"/"+LEVEL_N+"  ★"+r.starSum+"   ·   下一站 第"+nlv+"关 "+levelMeta(nlv).name,x+18,y+50);`);

rep("map-chapters", `  const rad=Math.min(27, bw*.085);
  for(let n=1;n<=LEVEL_N;n++){`, `  /* 章节名：每 3 关一段，竖排在每行左端 */
  ctx.save();
  ctx.textAlign="center"; ctx.textBaseline="middle";
  for(let row=0;row<CHAPTERS.length;row++){
    const ch=CHAPTERS[row];
    ctx.save();
    ctx.translate(bx+10*kx/1.3, by+(52+row*99+46)*ky);
    ctx.rotate(-Math.PI/2);
    ctx.font="900 "+Math.max(9,Math.round(9.5*Math.min(kx,1.5)))+"px "+FONT;
    ctx.fillStyle="rgba(36,28,24,.32)";
    ctx.fillText(ch.name,0,0);
    ctx.restore();
  }
  ctx.restore();

  const rad=Math.min(27, bw*.085);
  for(let n=1;n<=LEVEL_N;n++){`);

/* 10. 战斗 HUD：开局关卡横幅 */
rep("intro-banner", `  if(Game.toastT>0){
    ctx.save();
    ctx.globalAlpha=Math.min(1,Game.toastT*2);`, `  if(Game.introT>0&&Game.mode==="play"){
    const a=Math.min(1,Game.introT*1.7);
    const bwd=Math.min(W-56,330), bhd=106, bxd=(W-bwd)/2, byd=H*.30;
    const ch=chapterOf(Game.level), meta=levelMeta(Game.level);
    ctx.save();
    ctx.globalAlpha=a;
    ctx.beginPath(); rr(ctx,bxd,byd,bwd,bhd,18);
    ctx.fillStyle="rgba(20,32,30,.93)"; ctx.fill();
    ctx.lineWidth=3; ctx.strokeStyle="rgba(242,193,78,.85)"; ctx.stroke();
    ctx.textAlign="center"; ctx.textBaseline="middle";
    ctx.font="800 11.5px "+FONT; ctx.fillStyle="rgba(247,235,214,.60)";
    ctx.fillText("第 "+Game.level+" 关 · "+ch.name+" "+ch.mark,W/2,byd+22);
    ctx.font="900 25px "+FONT; ctx.fillStyle="#FFF6E8";
    ctx.fillText(meta.name,W/2,byd+51);
    ctx.font="700 12px "+FONT; ctx.fillStyle="#F2C14E";
    ctx.fillText(meta.tag,W/2,byd+80);
    ctx.restore();
  }

  if(Game.toastT>0){
    ctx.save();
    ctx.globalAlpha=Math.min(1,Game.toastT*2);`);

/* 11. 猫：披风（身体之前）+ 发箍/呆毛/腮红/铃铛/耳机/护目镜 */
rep("cape", `  /* 身体 */
  c.strokeStyle=ink; c.lineWidth=3.4;`, `  /* 小披风：画在身体后面，飘一点 */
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
  c.strokeStyle=ink; c.lineWidth=3.4;`);

rep("head-deco", `  if(k.bald){
    // 秃顶 + 反光`, `  /* 元气猫：猫耳发箍 + 呆毛 / 耳机 / 护目镜 */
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
    // 秃顶 + 反光`);

rep("bell", `  c.restore();
  c.restore();

  c.restore(); // squash
}`, `  /* 铃铛项圈 */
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
}`);

/* 12. 商店：件数多时压缩行高，避免溢出卡片 */
rep("shop-rowH", `  const list=shopList();
  const rowH=76, headH=100, footH=78;`, `  const list=shopList();
  const rowH=list.length>5?58:76, headH=100, footH=78;`);

/* 13. 规则说明补一条 */
rep("how-rules", `  "抢够本关目标条数就过关；猫每抢走一条，倒计时立刻少几秒，越往后扣得越狠。",`,
  `  "抢够本关目标条数就过关；猫每抢走一条，倒计时立刻少几秒，越往后扣得越狠。",
  "第 7 关起两条鱼会前后脚出水，间隔 0.2–0.6 秒，先抢先出来的那条。",`);

/* 14. 结算页整段重写：奖励明细 + 下一关预告 + 刷三星 */
const clearStart = text.indexOf("function drawClear(){");
const clearEnd = text.indexOf("\nfunction drawOver(){");
if (clearStart < 0 || clearEnd < 0 || clearEnd <= clearStart) {
  log.push("FAIL drawClear: 定位失败");
  failed++;
} else {
  const newClear = `function drawClear(){
  HITS.length=0;
  ctx.fillStyle="rgba(36,28,24,.45)"; ctx.fillRect(0,0,W,H);
  const w=Math.min(W-32,400), h=Math.min(448,H*.66);
  const x=(W-w)/2, y=(H-h)/2;
  uiCard(x,y,w,h);
  const cx=x+w/2, st=Game.resStars||1, lv=Game.level;
  const meta=levelMeta(lv), nextMeta=lv<LEVEL_N?levelMeta(lv+1):null;

  ctx.save();
  ctx.textAlign="center"; ctx.textBaseline="middle";
  for(let i=0;i<3;i++){
    ctx.font=Math.round(Math.min(w*.12,40))+"px "+FONT;
    ctx.fillStyle=i<st?"#F2C14E":"rgba(36,28,24,.13)";
    const pop=i===st-1?1+Math.max(0,Game.comboPop*.10):1;
    ctx.save(); ctx.translate(cx+(i-1)*Math.min(w*.15,46),y+54); ctx.scale(pop,pop);
    ctx.fillText("★",0,0); ctx.restore();
  }
  ctx.fillStyle=P.ink; ctx.font="900 21px "+FONT;
  ctx.fillText("第 "+lv+" 关 · "+meta.name,cx,y+96);
  ctx.font="800 12px "+FONT; ctx.fillStyle="#C97B2E";
  ctx.fillText(st===3?"猫彻底崩了":(st===2?"猫有点上头":"猫勉强认了"),cx,y+118);
  ctx.font="600 12px "+FONT; ctx.fillStyle="rgba(36,28,24,.60)";
  ctx.fillText("抢到 "+Game.caught+"/"+(Game.target||6)+" 条 · 猫抢走 "+Game.catBones+" 条 · 挣脱 "+Game.crit+" 次",cx,y+140);

  ctx.beginPath(); ctx.setLineDash([5,6]);
  ctx.moveTo(x+34,y+162); ctx.lineTo(x+w-34,y+162);
  ctx.strokeStyle="rgba(36,28,24,.20)"; ctx.lineWidth=2; ctx.stroke();
  ctx.setLineDash([]);

  const rec=saveRecText();
  const rows=[
    ["本关奖励","+鱼骨 "+(Game.resGain||(10+st*10))],
    ["本关最高连击","×"+Game.maxCombo],
    ["通关进度",rec.done+"/"+LEVEL_N+"  ★"+rec.starSum],
    ["累计抢鱼",rec.catches+" 条"]
  ];
  ctx.textAlign="left"; ctx.font="700 12.5px "+FONT;
  for(let i=0;i<rows.length;i++){
    const ry=y+180+i*23;
    ctx.fillStyle="rgba(36,28,24,.45)"; ctx.fillText(rows[i][0],x+38,ry);
    ctx.textAlign="right"; ctx.fillStyle=P.ink; ctx.fillText(rows[i][1],x+w-38,ry);
    ctx.textAlign="left";
  }

  /* 奖励标签：首通 / 章节宝箱 */
  let tagX=x+38, tagY=y+180+rows.length*23+8;
  const chips=[];
  if(Game.resFirst) chips.push(["首通 +20","#3E9C7F"]);
  if(Game.resGift) chips.push(["宝箱 +50","#C97B2E"]);
  for(let i=0;i<chips.length;i++){
    const label=chips[i][0];
    ctx.font="800 10.5px "+FONT;
    const tw2=ctx.measureText(label).width+16;
    ctx.beginPath(); rr(ctx,tagX,tagY,tw2,20,10);
    ctx.fillStyle=chips[i][1]; ctx.globalAlpha=.16; ctx.fill(); ctx.globalAlpha=1;
    ctx.fillStyle=chips[i][1]; ctx.textAlign="center";
    ctx.fillText(label,tagX+tw2/2,tagY+10);
    tagX+=tw2+6;
    ctx.textAlign="left";
  }

  /* 下一关预告：这一栏就是「再来一关」的理由 */
  const py2=tagY+30;
  ctx.beginPath(); rr(ctx,x+30,py2,w-60,44,12);
  ctx.fillStyle="rgba(242,193,78,.16)"; ctx.fill();
  ctx.lineWidth=2; ctx.strokeStyle="rgba(201,123,46,.45)"; ctx.stroke();
  ctx.textAlign="center";
  if(nextMeta){
    ctx.font="800 10.5px "+FONT; ctx.fillStyle="rgba(36,28,24,.55)";
    ctx.fillText("下一关 · 第 "+(lv+1)+" 关",cx,py2+13);
    ctx.font="900 14px "+FONT; ctx.fillStyle=P.ink;
    ctx.fillText(nextMeta.name+"   "+nextMeta.tag,cx,py2+32);
  }else{
    ctx.font="800 10.5px "+FONT; ctx.fillStyle="rgba(36,28,24,.55)";
    ctx.fillText("12 关全部通关",cx,py2+13);
    ctx.font="900 14px "+FONT; ctx.fillStyle=P.ink;
    ctx.fillText(rec.starSum>=36?"全三星 · 鱼塘霸主":"回头刷满三星，宝箱还能补",cx,py2+32);
  }

  if(st<3){
    const tip=Game.catBones>0?"三星提示：一条都别让猫吃到":(Game.crit<1?"三星提示：至少 1 次临界挣脱":"三星提示：再快 0.1 秒");
    ctx.font="600 11px "+FONT; ctx.fillStyle="rgba(226,84,63,.85)";
    ctx.textAlign="center"; ctx.fillText(tip,cx,py2+62);
  }
  ctx.restore();

  const bw=w-56, bw3=(bw-16)/3;
  uiBtn(nextMeta?("第 "+(lv+1)+" 关 · "+nextMeta.name):"回到路线",x+28,y+h-116,bw,46,function(){
    Sfx.step();
    if(Game.level>=LEVEL_N){ openMap(); return; }
    startLevel(Game.level+1);
  },true);
  uiBtn(st<3?"刷三星":"重打本关",x+28,y+h-60,bw3,38,function(){ Sfx.step(); startLevel(Game.level); },false);
  uiBtn("晒成绩",x+28+bw3+8,y+h-60,bw3,38,function(){ Sfx.step(); shareScore(); },false);
  uiBtn("路线",x+28+(bw3+8)*2,y+h-60,bw3,38,function(){ Sfx.step(); openMap(); },false);
}
`;
  text = text.slice(0, clearStart) + newClear + text.slice(clearEnd + 1);
  log.push("ok   drawClear");
}

console.log(log.join("\n"));
if (failed) {
  console.error(`\n${failed} 条替换失败，未写盘`);
  process.exit(1);
}
if (!dry) fs.writeFileSync(file, text, "utf8");
console.log(`\n${dry ? "dry-run" : "written"}: ${file} (${text.length} chars)`);
