import fs from "node:fs";
const file = "D:/AI/game/bie-wei-na-zhi-mao-source/src/game.js";
let t = fs.readFileSync(file, "utf8");
const log = []; let bad = 0;
function rep(name, a, b) {
  const n = t.split(a).length - 1;
  if (n !== 1) { log.push("FAIL " + name + " 命中" + n); bad++; return; }
  t = t.replace(a, () => b); log.push("ok   " + name);
}

/* 去掉像肉瘤的颊部圆球 */
rep("cheek-off", `  /* 脸颊边缘的软绒毛：只探出圆头，不扎人 */
  c.save(); c.fillStyle=k.fur; c.strokeStyle=ink; c.lineWidth=1.8;
  [[-1],[1]].forEach(function(sd){
    for(let i=0;i<2;i++){
      const xx=sd[0]*(hr-6), yy=4+i*13;
      c.beginPath(); c.arc(xx,yy,7.5,0,TAU); c.fill(); c.stroke();
    }
  });
  c.restore();

`, ``);

/* 身体侧影更淡 */
rep("body-shadow-soft", `  bg1=c.createRadialGradient(34,-34,2,34,-34,26);
  bg1.addColorStop(0,"rgba(36,28,24,.16)");`,
`  bg1=c.createRadialGradient(34,-34,2,34,-34,26);
  bg1.addColorStop(0,"rgba(36,28,24,.10)");`);

/* 眼睛：统一改为「白眼球 + 虹膜 + 竖瞳 + 细上睑」，左右完全对称 */
rep("eye-half-3", `      c.beginPath(); c.ellipse(x,ey+1,10.5,7.8,0,0,TAU);
      c.fillStyle="#FFFDF6"; c.fill();
      const ix=x+pupil*1.5;
      c.beginPath(); c.ellipse(ix,ey+1.6,6.2*pupil,6.9,0,0,TAU);
      c.fillStyle=IRIS; c.fill();
      c.beginPath(); c.ellipse(ix,ey+2.2,3.4*pupil,4.9,0,0,TAU);
      c.fillStyle=ink; c.fill();
      c.beginPath(); c.arc(ix-2.2,ey-0.6,2.1,0,TAU);
      c.fillStyle="rgba(255,255,255,.95)"; c.fill();
      c.beginPath(); c.moveTo(x-11,ey-2.4); c.quadraticCurveTo(x,ey-8.2,x+11,ey-2.4);
      c.lineWidth=3.4; c.strokeStyle=ink; c.lineCap="round"; c.stroke();`,
`      c.beginPath(); c.ellipse(x,ey+1,9.6,7,0,0,TAU);
      c.fillStyle="#FFFDF6"; c.fill();
      const ix=x+pupil*1.0;
      c.beginPath(); c.arc(ix,ey+1.4,5.2,0,TAU);
      c.fillStyle=IRIS; c.fill();
      c.beginPath(); c.ellipse(ix,ey+1.4,2.5*pupil,4.3,0,0,TAU);
      c.fillStyle=ink; c.fill();
      c.beginPath(); c.arc(ix-1.9,ey-1.3,1.8,0,TAU);
      c.fillStyle="rgba(255,255,255,.95)"; c.fill();
      /* 上眼睑：只压一条细弧，不遮眼球 */
      c.beginPath(); c.arc(x,ey+1,9.8,Math.PI*1.10,Math.PI*1.90);
      c.lineWidth=2.6; c.strokeStyle=ink; c.lineCap="round"; c.stroke();`);

rep("eye-wide-3", `      c.beginPath(); c.ellipse(x,ey,11,11.5,0,0,TAU);
      c.fillStyle="#FFFDF6"; c.fill(); c.strokeStyle=ink; c.lineWidth=2.6; c.stroke();
      const wx1=x+pupil*1.2;
      c.beginPath(); c.ellipse(wx1,ey,7.4*pupil,8.6*pupil,0,0,TAU);
      c.fillStyle=IRIS; c.fill();
      c.beginPath(); c.ellipse(wx1,ey+0.4,3.9*pupil,6.1*pupil,0,0,TAU);
      c.fillStyle=ink; c.fill();`,
`      c.beginPath(); c.ellipse(x,ey,11,11.5,0,0,TAU);
      c.fillStyle="#FFFDF6"; c.fill(); c.strokeStyle=ink; c.lineWidth=2.6; c.stroke();
      const wx1=x+pupil*1.0;
      c.beginPath(); c.arc(wx1,ey,7.2,0,TAU);
      c.fillStyle=IRIS; c.fill();
      c.beginPath(); c.ellipse(wx1,ey+0.2,3.4*pupil,6.2*pupil,0,0,TAU);
      c.fillStyle=ink; c.fill();`);

console.log(log.join("\n"));
if (bad) { console.error(bad + " 条失败，未写盘"); process.exit(1); }
fs.writeFileSync(file, t, "utf8");
console.log("written");
