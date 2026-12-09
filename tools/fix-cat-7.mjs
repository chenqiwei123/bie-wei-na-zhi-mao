import fs from "node:fs";
const file = "D:/AI/game/bie-wei-na-zhi-mao-source/src/game.js";
let t = fs.readFileSync(file, "utf8");
const log = []; let bad = 0;
function rep(name, a, b) {
  const n = t.split(a).length - 1;
  if (n !== 1) { log.push("FAIL " + name + " 命中" + n); bad++; return; }
  t = t.replace(a, () => b); log.push("ok   " + name);
}

/* 胡须左右对称，脸不再一边大一边小 */
rep("whisker-mirror", `  const wk=S.whisk||0;
  [[6,14,-1],[2,18,-1],[4,22,0]].forEach(([x,y,dir],i)=>{
    c.beginPath(); c.moveTo(24,y);
    c.quadraticCurveTo(42,y-4+i*3,56,y-6+i*7+wk*4);
    c.stroke();
  });`,
`  const wk=S.whisk||0;
  [1,-1].forEach(function(sgn){
    [[14,0],[18,1],[22,2]].forEach(function(q,i){
      const y=q[0];
      c.beginPath(); c.moveTo(6+sgn*18,y);
      c.quadraticCurveTo(6+sgn*36,y-4+i*3,6+sgn*50,y-6+i*7+wk*4);
      c.stroke();
    });
  });`);

/* 上眼睑再细一点，避免像浓眉压眼 */
rep("lid-thin", `      c.beginPath(); c.moveTo(x-10.4,ey-2.2); c.quadraticCurveTo(x,ey-9,x+10.4,ey-2.2);
      c.lineWidth=2.2; c.strokeStyle=ink; c.lineCap="round"; c.stroke();`,
`      c.beginPath(); c.moveTo(x-9.6,ey-3.4); c.quadraticCurveTo(x,ey-9.6,x+9.6,ey-3.4);
      c.lineWidth=1.7; c.strokeStyle=ink; c.lineCap="round"; c.stroke();`);

/* 尾巴根部加粗一点，别像挂着一根线 */
rep("tail-thick", `  c.strokeStyle=k.fur; c.lineWidth=10;`, `  c.strokeStyle=k.fur; c.lineWidth=11.4;`);

/* 所有猫加极淡腮红，脸更有血色 */
rep("blush-all", `  drawFace(c,S,ink,EYE_COL[skinId]||"#EFA15C");`,
`  /* 淡腮红 */
  c.save(); c.globalAlpha=.18; c.fillStyle="#F2795E";
  c.beginPath(); c.ellipse(-18,10,10,5.4,0,0,TAU); c.fill();
  c.beginPath(); c.ellipse(32,10,10,5.4,0,0,TAU); c.fill();
  c.restore();
  drawFace(c,S,ink,EYE_COL[skinId]||"#EFA15C");`);

console.log(log.join("\n"));
if (bad) { console.error(bad + " 条失败，未写盘"); process.exit(1); }
fs.writeFileSync(file, t, "utf8");
console.log("written");
