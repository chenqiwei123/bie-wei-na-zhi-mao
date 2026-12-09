import fs from "node:fs";
const file = "D:/AI/game/bie-wei-na-zhi-mao-source/src/game.js";
let t = fs.readFileSync(file, "utf8");
const log = []; let bad = 0;
function rep(name, a, b) {
  const n = t.split(a).length - 1;
  if (n !== 1) { log.push("FAIL " + name + " 命中" + n); bad++; return; }
  t = t.replace(a, () => b); log.push("ok   " + name);
}

/* 眼睛改为「实色杏仁眼 + 黑瞳 + 高光 + 描边」，小尺寸下更清晰 */
rep("eye-solid-half", `      c.beginPath(); c.ellipse(x,ey+1,9.6,7,0,0,TAU);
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
      c.lineWidth=2.6; c.strokeStyle=ink; c.lineCap="round"; c.stroke();`,
`      c.beginPath(); c.ellipse(x,ey,9.7,7.2,0,0,TAU);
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
      c.closePath(); c.fillStyle=ink; c.globalAlpha=.9; c.fill(); c.globalAlpha=1;`);

rep("eye-solid-wide", `      c.beginPath(); c.ellipse(x,ey,11,11.5,0,0,TAU);
      c.fillStyle="#FFFDF6"; c.fill(); c.strokeStyle=ink; c.lineWidth=2.6; c.stroke();
      const wx1=x+pupil*1.0;
      c.beginPath(); c.arc(wx1,ey,7.2,0,TAU);
      c.fillStyle=IRIS; c.fill();
      c.beginPath(); c.ellipse(wx1,ey+0.2,3.4*pupil,6.2*pupil,0,0,TAU);
      c.fillStyle=ink; c.fill();`,
`      c.beginPath(); c.ellipse(x,ey,11,11.5,0,0,TAU);
      c.fillStyle=IRIS; c.fill(); c.strokeStyle=ink; c.lineWidth=2.6; c.stroke();
      const wx1=x+pupil*1.0;
      c.beginPath(); c.ellipse(wx1,ey+0.2,3.6*pupil,6.4*pupil,0,0,TAU);
      c.fillStyle=ink; c.fill();`);

/* 夹克回到 1.2.0 简洁版：去掉翻领与下摆压边，徽章放回右胸 */
rep("jacket-revert", `    /* 拉链 */
    c.beginPath(); c.moveTo(-3,-100); c.lineTo(-3,-54);
    c.strokeStyle=k.trim; c.lineWidth=3; c.stroke();
    /* 翻领 */
    c.fillStyle=k.trim;
    c.beginPath(); c.moveTo(-3,-101); c.lineTo(-17,-92); c.lineTo(-4,-79); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(-3,-101); c.lineTo(11,-95); c.lineTo(-2,-85); c.closePath(); c.fill();
    c.strokeStyle="rgba(36,28,24,.5)"; c.lineWidth=1.6;
    c.beginPath(); c.moveTo(-3,-101); c.lineTo(-17,-92); c.lineTo(-4,-79); c.closePath(); c.stroke();
    c.beginPath(); c.moveTo(-3,-101); c.lineTo(11,-95); c.lineTo(-2,-85); c.closePath(); c.stroke();
    /* 下摆压边 */
    c.beginPath(); c.moveTo(-39,-60); c.quadraticCurveTo(0,-46,37,-57);
    c.strokeStyle="rgba(36,28,24,.45)"; c.lineWidth=2; c.stroke();
    if(k.pawBomb){
      c.translate(-28,-97);`,
`    /* 拉链 */
    c.beginPath(); c.moveTo(-3,-100); c.lineTo(-3,-54);
    c.strokeStyle=k.trim; c.lineWidth=3; c.stroke();
    /* 翻领：只留左侧一小片，避免像围裙 */
    c.fillStyle=k.trim;
    c.beginPath(); c.moveTo(-3,-101); c.lineTo(-14,-90); c.lineTo(-4,-80); c.closePath(); c.fill();
    c.strokeStyle="rgba(36,28,24,.45)"; c.lineWidth=1.6; c.stroke();
    if(k.pawBomb){
      c.translate(20,-84);`);

console.log(log.join("\n"));
if (bad) { console.error(bad + " 条失败，未写盘"); process.exit(1); }
fs.writeFileSync(file, t, "utf8");
console.log("written");
