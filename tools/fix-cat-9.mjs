import fs from "node:fs";
const file = "D:/AI/game/bie-wei-na-zhi-mao-source/src/game.js";
let t = fs.readFileSync(file, "utf8");
const log = []; let bad = 0;
function rep(name, a, b) {
  const n = t.split(a).length - 1;
  if (n !== 1) { log.push("FAIL " + name + " 命中" + n); bad++; return; }
  t = t.replace(a, () => b); log.push("ok   " + name);
}

/* 皮肤补：绿项圈+铆钉、白袜子、浅色尾尖 */
rep("skin-fields", `  orange:{fur:P.orange,shade:P.orangeD,light:P.orangeL,line:P.ink},`,
`  orange:{fur:P.orange,shade:P.orangeD,light:P.orangeL,line:P.ink,
    collar:"#3FA34D",studs:true,bell:"#F5C542",socks:true,tailTip:"#F8E9D2"},`);

rep("skin-fields2", `  blocky:{fur:"#D96B45",shade:"#B24E2C",light:"#EE8B63",line:P.ink,blocky:true},`,
`  blocky:{fur:"#D96B45",shade:"#B24E2C",light:"#EE8B63",line:P.ink,blocky:true,
    collar:"#3FA34D",studs:true,bell:"#F5C542",socks:true,tailTip:"#F8E9D2"},`);

/* 头更宽更圆 */
rep("head-wide", `    c.ellipse(0,0,hr,hr*.92,0,0,TAU);
    c.fillStyle=k.fur; c.fill(); c.strokeStyle=ink; c.lineWidth=3.4; c.stroke();`,
`    c.ellipse(0,2,hr*1.06,hr*.95,0,0,TAU);
    c.fillStyle=k.fur; c.fill(); c.strokeStyle=ink; c.lineWidth=3.4; c.stroke();`);

/* 口鼻：两瓣白 + 下巴，粉鼻 + 人中线 */
rep("muzzle", `  // 口鼻部
  c.beginPath();
  c.ellipse(6,16,24,17,0,0,TAU);
  c.fillStyle="#FDF0DF"; c.fill();
  // 鼻
  c.beginPath(); c.moveTo(2,6); c.lineTo(12,6); c.lineTo(7,13); c.closePath();
  c.fillStyle=P.nose; c.fill(); c.strokeStyle=ink; c.lineWidth=2.4; c.stroke();`,
`  // 口鼻部：两瓣白嘴上唇 + 下巴
  c.beginPath(); c.ellipse(-1,15,15.5,12.5,0,0,TAU); c.fillStyle="#FFFAF3"; c.fill();
  c.beginPath(); c.ellipse(17,15,15.5,12.5,0,0,TAU); c.fillStyle="#FFFAF3"; c.fill();
  c.beginPath(); c.ellipse(8,26,13.5,9,0,0,TAU); c.fillStyle="#FFFAF3"; c.fill();
  // 人中线
  c.beginPath(); c.moveTo(8,16.5); c.lineTo(8,21.5);
  c.strokeStyle="rgba(36,28,24,.35)"; c.lineWidth=1.6; c.stroke();
  // 粉鼻：圆角三角
  c.beginPath();
  c.moveTo(3.4,4.2); c.lineTo(13.6,4.2);
  c.quadraticCurveTo(14.2,10.4,8.5,13.2);
  c.quadraticCurveTo(2.8,10.4,3.4,4.2);
  c.closePath();
  c.fillStyle="#F2919B"; c.fill();
  c.strokeStyle="rgba(36,28,24,.55)"; c.lineWidth=1.8; c.stroke();
  c.beginPath(); c.ellipse(6.2,6.6,3.1,1.8,-.4,0,TAU);
  c.fillStyle="rgba(255,255,255,.85)"; c.fill();`);

/* 项圈 + 金铃铛（参考图里的绿色钉钻项圈） */
rep("collar", `  if(k.bell){
    c.save();
    c.beginPath(); c.moveTo(-12,-116); c.quadraticCurveTo(6,-108,24,-116);
    c.lineWidth=3.4; c.strokeStyle=k.collar||P.cream; c.stroke();
    c.beginPath(); c.arc(7,-110,6,0,TAU);
    c.fillStyle=k.bell; c.fill(); c.lineWidth=2.2; c.strokeStyle=ink; c.stroke();
    c.beginPath(); c.moveTo(4,-110); c.lineTo(10,-110);
    c.lineWidth=1.6; c.strokeStyle="rgba(36,28,24,.55)"; c.stroke();
    c.restore();
  }`,
`  if(k.bell){
    c.save();
    /* 颈圈带 */
    c.beginPath(); c.moveTo(-15,-117); c.quadraticCurveTo(7,-107,27,-116);
    c.lineWidth=8; c.strokeStyle=k.collar||P.cream; c.lineCap="round"; c.stroke();
    c.lineWidth=2.2; c.strokeStyle="rgba(36,28,24,.45)"; c.stroke();
    /* 铆钉 */
    if(k.studs){
      c.fillStyle="#F4F1E4";
      [[-9,-112,-.3],[0,-107,.2],[10,-106,.1],[19,-109,-.15]].forEach(function(s){
        c.save(); c.translate(s[0],s[1]); c.rotate(s[2]);
        c.beginPath(); c.moveTo(0,-3); c.lineTo(2.4,0); c.lineTo(0,3); c.lineTo(-2.4,0);
        c.closePath(); c.fill();
        c.strokeStyle="rgba(36,28,24,.35)"; c.lineWidth=1; c.stroke();
        c.restore();
      });
    }
    /* 金铃铛 */
    c.beginPath(); c.arc(8,-108,8.4,0,TAU); c.fillStyle=k.bell; c.fill();
    c.lineWidth=2.4; c.strokeStyle=ink; c.stroke();
    c.beginPath(); c.arc(8,-108,8.4,Math.PI*1.05,Math.PI*1.55);
    c.lineWidth=2.6; c.strokeStyle="rgba(255,255,255,.75)"; c.stroke();
    c.beginPath(); c.moveTo(2,-108); c.lineTo(14,-108);
    c.lineWidth=1.8; c.strokeStyle="rgba(36,28,24,.45)"; c.stroke();
    c.beginPath(); c.arc(8,-103.6,1.9,0,TAU); c.fillStyle="rgba(36,28,24,.45)"; c.fill();
    c.restore();
  }`);

/* 尾巴尖浅色 */
rep("tail-tip", `  c.restore();

  /* 后腿 */`,
`  if(k.tailTip){
    const pe=bezAt([tp0,tp1,tp2,tp3],.93);
    c.beginPath(); c.arc(tp3[0],tp3[1],6.2,0,TAU);
    c.fillStyle=k.tailTip; c.fill();
    c.beginPath(); c.arc(pe[0],pe[1],5.6,0,TAU); c.fill();
  }
  c.restore();

  /* 后腿 */`);

/* 后脚白袜子 */
rep("socks-back", `  c.beginPath(); c.ellipse(-22,-6,20,10,0,0,TAU);
  c.fillStyle=k.light; c.fill(); c.stroke();`,
`  c.beginPath(); c.ellipse(-22,-6,20,10,0,0,TAU);
  c.fillStyle=k.socks?"#FFFAF3":k.light; c.fill(); c.stroke();`);

/* 前爪白袜子 */
rep("socks-front", `  c.beginPath(); c.ellipse(0,52,13+(k.muscle?4:0),8,0,0,TAU);
  c.fillStyle=k.light; c.fill(); c.stroke();`,
`  c.beginPath(); c.ellipse(0,52,13+(k.muscle?4:0),8,0,0,TAU);
  c.fillStyle=k.socks?"#FFFAF3":k.light; c.fill(); c.stroke();`);

/* 眼睛：白眼球 + 大圆黑瞳 + 双高光（参考稿圆眼） */
rep("eye-round-half", `      c.beginPath(); c.ellipse(x,ey,10.2,7.6,0,0,TAU);
      c.fillStyle="#FFFCF2"; c.fill();
      c.lineWidth=2; c.strokeStyle=ink; c.stroke();
      const ix=x+pupil*1.0;
      c.beginPath(); c.arc(ix,ey+0.8,6.2,0,TAU);
      c.fillStyle=IRIS; c.fill();
      c.beginPath(); c.ellipse(ix,ey+0.9,2.9*pupil,5.1,0,0,TAU);
      c.fillStyle=ink; c.fill();
      c.beginPath(); c.arc(ix-2.3,ey-1.5,2.1,0,TAU);
      c.fillStyle="rgba(255,255,255,.96)"; c.fill();
      /* 上眼睑：只一条细弧，压住眼球上沿 */
      c.beginPath(); c.moveTo(x-9.6,ey-3.4); c.quadraticCurveTo(x,ey-9.6,x+9.6,ey-3.4);
      c.lineWidth=1.7; c.strokeStyle=ink; c.lineCap="round"; c.stroke();`,
`      c.beginPath(); c.ellipse(x,ey,9.8,10.2,0,0,TAU);
      c.fillStyle="#FFFFFF"; c.fill();
      c.lineWidth=2; c.strokeStyle=ink; c.stroke();
      const ix=x+pupil*1.1;
      c.beginPath(); c.arc(ix,ey+1,4.8,0,TAU); c.fillStyle=ink; c.fill();
      c.beginPath(); c.arc(ix-1.7,ey-1,1.9,0,TAU); c.fillStyle="#FFFFFF"; c.fill();
      c.beginPath(); c.arc(ix+1.9,ey+3,1.1,0,TAU); c.fillStyle="rgba(255,255,255,.92)"; c.fill();
      /* 虹膜色小环，皮肤辨识用 */
      c.beginPath(); c.arc(ix,ey+1,4.8,0,TAU);
      c.lineWidth=1.6; c.strokeStyle=IRIS; c.globalAlpha=.55; c.stroke(); c.globalAlpha=1;`);

/* 眉毛：默认画弯眉（参考稿有浓眉） */
rep("brows-default", `  // 眉毛
  if(eye==="angry"||S.brows){`,
`  // 眉毛
  if(eye!=="angry"&&!S.brows&&eye!=="closed"&&eye!=="happy"&&eye!=="squint"){
    c.save(); c.strokeStyle=ink; c.lineCap="round";
    c.beginPath(); c.moveTo(ex1-9.6,ey-14.6); c.quadraticCurveTo(ex1-1,ey-21,ex1+9.6,ey-14.2);
    c.lineWidth=4.4; c.stroke();
    c.beginPath(); c.moveTo(ex2-9.6,ey-14.2); c.quadraticCurveTo(ex2+1,ey-21,ex2+9.6,ey-14.6);
    c.lineWidth=4.4; c.stroke();
    c.restore();
  }
  if(eye==="angry"||S.brows){`);

console.log(log.join("\n"));
if (bad) { console.error(bad + " 条失败，未写盘"); process.exit(1); }
fs.writeFileSync(file, t, "utf8");
console.log("written");
