import fs from "node:fs";
const file = "D:/AI/game/bie-wei-na-zhi-mao-source/src/game.js";
let t = fs.readFileSync(file, "utf8");
const log = []; let bad = 0;
function rep(name, a, b) {
  const n = t.split(a).length - 1;
  if (n !== 1) { log.push("FAIL " + name + " 命中" + n); bad++; return; }
  t = t.replace(a, () => b); log.push("ok   " + name);
}

/* 半眯眼：白眼球 + 琥珀虹膜 + 竖瞳 + 高光，眼睑只画细线 */
rep("eye-v6-half", `      c.beginPath(); c.ellipse(x,ey,9.7,7.2,0,0,TAU);
      c.fillStyle=IRIS; c.fill();
      c.lineWidth=2.2; c.strokeStyle=ink; c.stroke();
      const ix=x+pupil*1.0;
      c.beginPath(); c.ellipse(ix,ey+0.6,2.7*pupil,4.7,0,0,TAU);
      c.fillStyle=ink; c.fill();
      c.beginPath(); c.arc(ix-2.1,ey-1.8,1.9,0,TAU);
      c.fillStyle="rgba(255,255,255,.95)"; c.fill();
      /* 上眼睑：压住上方 1/3，做出半眯的猫眼 */
      c.beginPath(); c.ellipse(x,ey,10.2,7.6,0,Math.PI*1.14,Math.PI*1.86);
      c.lineTo(x+9.2,ey-1.2); c.quadraticCurveTo(x,ey-4.6,x-9.2,ey-1.2);
      c.closePath(); c.fillStyle=ink; c.globalAlpha=.9; c.fill(); c.globalAlpha=1;`,
`      c.beginPath(); c.ellipse(x,ey,10.2,7.6,0,0,TAU);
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
      c.beginPath(); c.moveTo(x-10.4,ey-2.2); c.quadraticCurveTo(x,ey-9,x+10.4,ey-2.2);
      c.lineWidth=2.2; c.strokeStyle=ink; c.lineCap="round"; c.stroke();`);

rep("eye-v6-wide", `      c.beginPath(); c.ellipse(x,ey,11,11.5,0,0,TAU);
      c.fillStyle=IRIS; c.fill(); c.strokeStyle=ink; c.lineWidth=2.6; c.stroke();
      const wx1=x+pupil*1.0;
      c.beginPath(); c.ellipse(wx1,ey+0.2,3.6*pupil,6.4*pupil,0,0,TAU);
      c.fillStyle=ink; c.fill();`,
`      c.beginPath(); c.ellipse(x,ey,10.6,11,0,0,TAU);
      c.fillStyle="#FFFCF2"; c.fill(); c.strokeStyle=ink; c.lineWidth=2.6; c.stroke();
      const wx1=x+pupil*1.0;
      c.beginPath(); c.arc(wx1,ey,7.6,0,TAU);
      c.fillStyle=IRIS; c.fill();
      c.beginPath(); c.ellipse(wx1,ey+0.2,3.5*pupil,6.4*pupil,0,0,TAU);
      c.fillStyle=ink; c.fill();
      c.beginPath(); c.arc(wx1-2.6,ey-2.8,2.3,0,TAU);
      c.fillStyle="rgba(255,255,255,.96)"; c.fill();`);

console.log(log.join("\n"));
if (bad) { console.error(bad + " 条失败，未写盘"); process.exit(1); }
fs.writeFileSync(file, t, "utf8");
console.log("written");
