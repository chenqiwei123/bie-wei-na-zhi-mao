import fs from "node:fs";
const file = "D:/AI/game/bie-wei-na-zhi-mao-source/src/game.js";
let t = fs.readFileSync(file, "utf8");
const log = [];
let bad = 0;
function rep(name, a, b) {
  const n = t.split(a).length - 1;
  if (n !== 1) { log.push("FAIL " + name + " 命中" + n); bad++; return; }
  t = t.replace(a, () => b); log.push("ok   " + name);
}

/* 1. 横幅挪到顶部 HUD 下方，别压住猫 */
rep("banner-geom", `    const bwd=Math.min(W-56,330), bhd=106, bxd=(W-bwd)/2, byd=H*.30;`,
`    const bwd=Math.min(W-54,332), bhd=86, bxd=(W-bwd)/2, byd=104;`);
rep("banner-text", `    ctx.font="800 11.5px "+FONT; ctx.fillStyle="rgba(247,235,214,.60)";
    ctx.fillText("第 "+Game.level+" 关 · "+ch.name+" "+ch.mark,W/2,byd+22);
    ctx.font="900 25px "+FONT; ctx.fillStyle="#FFF6E8";
    ctx.fillText(meta.name,W/2,byd+51);
    ctx.font="700 12px "+FONT; ctx.fillStyle="#F2C14E";
    ctx.fillText(meta.tag,W/2,byd+80);`,
`    ctx.font="800 11px "+FONT; ctx.fillStyle="rgba(247,235,214,.62)";
    ctx.fillText("第 "+Game.level+" 关 · "+ch.name+" "+ch.mark,W/2,byd+17);
    ctx.font="900 23px "+FONT; ctx.fillStyle="#FFF6E8";
    ctx.fillText(meta.name,W/2,byd+44);
    ctx.font="700 11.5px "+FONT; ctx.fillStyle="#F2C14E";
    ctx.fillText(meta.tag,W/2,byd+68);`);

/* 2. 新机制提示并进横幅，去掉会打架的 toast */
rep("drop-toasts", `  if(lv===5) toast("第 5 关 · 假动作：水面响了，鱼没出来");
  else if(lv===7) toast("第 7 关 · 双鱼出水：两条错开半秒跳");
  else if(lv===10) toast("第 10 关 · 虚晃一爪：猫爪落空是假的");`, `  /* 新机制说明已放进开局横幅，不再额外弹 toast 叠字 */`);

/* 3. 星海鱼换成更亮的冷色，别像黑团 */
rep("star-fish", `  star:   {back:"#1B2A4A",body:"#3E5C8C",belly:"#CBDDF6",fin:"#6E8FC4",accent:"#F2C14E"},`,
`  star:   {back:"#22365E",body:"#5E86B8",belly:"#E4EFFC",fin:"#7FA6D4",accent:"#8ED3EE"},`);

/* 4. 结算页重排：下一关预告在按钮之上，不再叠字 */
const s = t.indexOf("function drawClear(){");
const e = t.indexOf("\nfunction drawOver(){");
if (s < 0 || e < 0) { log.push("FAIL drawClear 定位"); bad++; }
else {
  const body = `function drawClear(){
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
  ctx.fillText(st===3?"猫彻底崩了":(st===2?"猫有点上头":"猫勉强认了"),cx,y+114);
  ctx.font="600 12px "+FONT; ctx.fillStyle="rgba(36,28,24,.60)";
  ctx.fillText("抢到 "+Game.caught+"/"+(Game.target||6)+" 条 · 猫抢走 "+Game.catBones+" 条 · 挣脱 "+Game.crit+" 次",cx,y+136);

  ctx.beginPath(); ctx.setLineDash([5,6]);
  ctx.moveTo(x+34,y+156); ctx.lineTo(x+w-34,y+156);
  ctx.strokeStyle="rgba(36,28,24,.20)"; ctx.lineWidth=2; ctx.stroke();
  ctx.setLineDash([]);

  const rec=saveRecText();
  const rewardLabel="本关奖励"+(Game.resFirst?"·首通":"")+(Game.resGift?"·宝箱":"");
  const rows=[
    [rewardLabel,"+鱼骨 "+(Game.resGain||(10+st*10))],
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
    ctx.textAlign="center"; ctx.fillText("三星到手 · 猫的一条鱼都没吃到",cx,y+258);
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
    ctx.font="900 14px "+FONT; ctx.fillStyle=P.ink;
    ctx.fillText(nextMeta.name+"   "+nextMeta.tag,cx,py2+32);
  }else{
    ctx.font="800 10.5px "+FONT; ctx.fillStyle="rgba(36,28,24,.55)";
    ctx.fillText("12 关全部通关",cx,py2+13);
    ctx.font="900 14px "+FONT; ctx.fillStyle=P.ink;
    ctx.fillText(rec.starSum>=36?"全三星 · 鱼塘霸主":"回头刷满三星，宝箱还能补",cx,py2+32);
  }
  ctx.restore();

  const bw=w-56, bw3=(bw-16)/3;
  uiBtn(nextMeta?("第 "+(lv+1)+" 关 · "+nextMeta.name):"回到路线",x+28,y+h-110,bw,46,function(){
    Sfx.step();
    if(Game.level>=LEVEL_N){ openMap(); return; }
    startLevel(Game.level+1);
  },true);
  uiBtn(st<3?"刷三星":"重打本关",x+28,y+h-54,bw3,38,function(){ Sfx.step(); startLevel(Game.level); },false);
  uiBtn("晒成绩",x+28+bw3+8,y+h-54,bw3,38,function(){ Sfx.step(); shareScore(); },false);
  uiBtn("路线",x+28+(bw3+8)*2,y+h-54,bw3,38,function(){ Sfx.step(); openMap(); },false);
}
`;
  t = t.slice(0, s) + body + t.slice(e + 1);
  log.push("ok   drawClear-2");
}

console.log(log.join("\n"));
if (bad) { console.error(bad + " 条失败，未写盘"); process.exit(1); }
fs.writeFileSync(file, t, "utf8");
console.log("written");
