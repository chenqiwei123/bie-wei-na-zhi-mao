import fs from "node:fs";
const file = "D:/AI/game/bie-wei-na-zhi-mao-source/src/game.js";
let t = fs.readFileSync(file, "utf8");
const log = []; let bad = 0;
function rep(name, a, b) {
  const n = t.split(a).length - 1;
  if (n !== 1) { log.push("FAIL " + name + " 命中" + n); bad++; return; }
  t = t.replace(a, () => b); log.push("ok   " + name);
}

/* 猫爪手臂：改成「肩粗腕细」的锥形肢体 + 三趾肉垫 */
rep("drawArm-taper", `function drawArm(from,tip,w=15,fur=P.orangeL,ink=P.ink,curve=0,noPaw=false){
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
}`,
`function drawArm(from,tip,w=15,fur=P.orangeL,ink=P.ink,curve=0,noPaw=false){
  const c=ctx;
  const mx=lerp(from.x,tip.x,.5), my=lerp(from.y,tip.y,.5)+curve;
  /* 沿贝塞尔取 11 个截面，宽度从肩部 100% 收到腕部 68% */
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
  c.restore();
}`);

/* 水花：更多水珠 + 白沫 + 双重涟漪 */
rep("splash", `function spawnSplash(x,y,n=8){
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
}`,
`function spawnSplash(x,y,n=8){
  const N=Math.max(6,Math.round((n||8)*1.6));
  for(let i=0;i<N;i++){
    const a=-Math.PI/2+rand(-1.28,1.28), sp=rand(60,300)*L.cs;
    const foam=(i%4===0);
    particles.push({
      x:x+rand(-12,12)*L.cs, y:y+rand(-2,2),
      vx:Math.cos(a)*sp, vy:Math.sin(a)*sp*rand(.9,1.2),
      r:(foam?rand(3.0,6.0):rand(1.5,3.4))*L.cs,
      life:1, max:(foam?.34:.46)+rand(0,.34),
      col:foam?"#FFFFFF":((i%3===0)?"#F7EBD6":"#CDEBE4")
    });
  }
  spawnRipple(x,y,11*L.cs);
  spawnRipple(x,y,6*L.cs);
}`);

console.log(log.join("\n"));
if (bad) { console.error(bad + " 条失败，未写盘"); process.exit(1); }
fs.writeFileSync(file, t, "utf8");
console.log("written");
