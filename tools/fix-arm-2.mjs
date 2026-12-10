import fs from "node:fs";
const file = "D:/AI/game/bie-wei-na-zhi-mao-source/src/game.js";
let t = fs.readFileSync(file, "utf8");
const log = []; let bad = 0;
function rep(name, a, b) {
  const n = t.split(a).length - 1;
  if (n !== 1) { log.push("FAIL " + name + " 命中" + n); bad++; return; }
  t = t.replace(a, () => b); log.push("ok   " + name);
}

/* 回退到稳定的描线手臂，但加「肩粗腕细」的双层描法 + 爪垫细节 */
rep("arm-restore", `  /* 沿贝塞尔取 11 个截面，宽度从肩部 100% 收到腕部 68% */
  const N=10, sec=[];
  for(let i=0;i<=N;i++){
    const q=i/N;
    const x=(1-q)*(1-q)*from.x+2*(1-q)*q*mx+q*q*tip.x;
    const y=(1-q)*(1-q)*from.y+2*(1-q)*q*my+q*q*tip.y;
    const dx=2*(1-q)*(mx-from.x)+2*q*(tip.x-mx);
    const dy=2*(1-q)*(my-from.y)+2*q*(tip.y-my);
    const len=Math.hypot(dx,dy)||1;
    sec.push({x:x,y:y,nx:-dy/len,ny:dx/len,hw:(w/2)*(1-.32*q)});
  }
  const left=sec.map(function(p){ return [p.x+p.nx*p.hw, p.y+p.ny*p.hw]; });
  const right=sec.map(function(p){ return [p.x-p.nx*p.hw, p.y-p.ny*p.hw]; });
  const cap=function(cx0,cy0,r,a0){
    const out=[];
    for(let i=1;i<=4;i++){ const a=a0+Math.PI*i/4; out.push([cx0+Math.cos(a)*r, cy0+Math.sin(a)*r]); }
    return out;
  };
  c.save();
  c.lineJoin="round";
  c.beginPath();
  c.moveTo(left[0][0],left[0][1]);
  for(let i=1;i<=N;i++) c.lineTo(left[i][0],left[i][1]);
  const tipS=sec[N];
  cap(tipS.x,tipS.y,tipS.hw,Math.atan2(tipS.ny,tipS.nx)).forEach(function(p){ c.lineTo(p[0],p[1]); });
  for(let i=N;i>=0;i--) c.lineTo(right[i][0],right[i][1]);
  const shS=sec[0];
  cap(shS.x,shS.y,shS.hw,Math.atan2(shS.ny,shS.nx)+Math.PI).forEach(function(p){ c.lineTo(p[0],p[1]); });
  c.closePath();
  c.fillStyle=fur; c.fill();
  c.strokeStyle=ink; c.lineWidth=3.2; c.stroke();
  // 腕部收口
  c.beginPath(); c.ellipse(tipS.x,tipS.y,tipS.hw*.9,tipS.hw*.72,Math.atan2(tipS.ny,tipS.nx),0,TAU);
  c.fillStyle=fur; c.fill();
  // 爪
  if(!noPaw){
    c.translate(tip.x,tip.y); c.rotate(Math.atan2(tip.y-from.y,tip.x-from.x));
    const pw=w*.80, ph=w*.66;
    c.beginPath(); c.ellipse(0,0,pw,ph,0,0,TAU);
    c.fillStyle=fur; c.fill(); c.strokeStyle=ink; c.lineWidth=3; c.stroke();
    /* 三根脚趾的分缝 */
    c.save();
    c.strokeStyle="rgba(36,28,24,.35)"; c.lineWidth=1.8;
    c.beginPath(); c.moveTo(-pw*.52,ph*.06); c.quadraticCurveTo(-pw*.30,-ph*.18,-pw*.10,-ph*.30);
    c.moveTo(pw*.52,ph*.06); c.quadraticCurveTo(pw*.30,-ph*.18,pw*.10,-ph*.30);
    c.moveTo(0,ph*.10); c.lineTo(0,-ph*.34);
    c.stroke();
    c.restore();
    /* 肉垫 */
    c.beginPath(); c.ellipse(0,ph*.34,pw*.52,ph*.42,0,0,TAU);
    c.fillStyle=P.pink; c.fill();
  }
  c.restore();`,
`  c.save();
  c.lineCap="round"; c.lineJoin="round";
  /* 三层描：黑边 → 肩部宽体 → 腕部窄体，得到「肩粗腕细」的渐变感 */
  c.strokeStyle=ink; c.lineWidth=w+6.4;
  c.beginPath(); c.moveTo(from.x,from.y); c.quadraticCurveTo(mx,my,tip.x,tip.y); c.stroke();
  c.strokeStyle=fur; c.lineWidth=w;
  c.beginPath(); c.moveTo(from.x,from.y); c.quadraticCurveTo(mx,my,tip.x,tip.y); c.stroke();
  /* 肩部鼓包 */
  const sa=Math.atan2(tip.y-from.y,tip.x-from.x);
  c.beginPath(); c.ellipse(from.x,from.y,w*.62,w*.52,sa,0,TAU);
  c.fillStyle=fur; c.fill();
  /* 腕部收窄（覆盖一段，让靠近爪子处变细） */
  const tx=lerp(tip.x,from.x,.30), ty=lerp(tip.y,from.y,.30);
  const qmx=lerp(mx,lerp(tip.x,tx,.5),.30), qmy=lerp(my,lerp(tip.y,ty,.5),.30);
  c.strokeStyle=fur; c.lineWidth=w*.66;
  c.beginPath(); c.moveTo(tx,ty); c.quadraticCurveTo(qmx,qmy,tip.x,tip.y); c.stroke();
  // 爪
  if(!noPaw){
    c.translate(tip.x,tip.y); c.rotate(sa);
    const pw=w*.80, ph=w*.66;
    c.fillStyle=fur; c.strokeStyle=ink; c.lineWidth=3;
    c.beginPath(); c.ellipse(0,0,pw,ph,0,0,TAU); c.fill(); c.stroke();
    /* 三根脚趾分缝 */
    c.save();
    c.strokeStyle="rgba(36,28,24,.32)"; c.lineWidth=1.8;
    c.beginPath(); c.moveTo(-pw*.52,ph*.06); c.quadraticCurveTo(-pw*.30,-ph*.16,-pw*.10,-ph*.30);
    c.moveTo(pw*.52,ph*.06); c.quadraticCurveTo(pw*.30,-ph*.16,pw*.10,-ph*.30);
    c.moveTo(0,ph*.10); c.lineTo(0,-ph*.34);
    c.stroke();
    c.restore();
    /* 肉垫 */
    c.beginPath(); c.ellipse(0,ph*.36,pw*.48,ph*.40,0,0,TAU);
    c.fillStyle=P.pink; c.fill();
  }
  c.restore();`);

console.log(log.join("\n"));
if (bad) { console.error(bad + " 条失败，未写盘"); process.exit(1); }
fs.writeFileSync(file, t, "utf8");
console.log("written");
