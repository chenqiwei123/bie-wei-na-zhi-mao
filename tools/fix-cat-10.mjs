import fs from "node:fs";
const file = "D:/AI/game/bie-wei-na-zhi-mao-source/src/game.js";
let t = fs.readFileSync(file, "utf8");
const log = []; let bad = 0;
function rep(name, a, b) {
  const n = t.split(a).length - 1;
  if (n !== 1) { log.push("FAIL " + name + " 命中" + n); bad++; return; }
  t = t.replace(a, () => b); log.push("ok   " + name);
}

/* 胡须从嘴角出发、缩短，不再横穿脸 */
rep("whisker-short", `  [1,-1].forEach(function(sgn){
    [[14,0],[18,1],[22,2]].forEach(function(q,i){
      const y=q[0];
      c.beginPath(); c.moveTo(6+sgn*18,y);
      c.quadraticCurveTo(6+sgn*36,y-4+i*3,6+sgn*50,y-6+i*7+wk*4);
      c.stroke();
    });
  });`,
`  [1,-1].forEach(function(sgn){
    [[13,-2],[17,0],[21,2]].forEach(function(q,i){
      const y=q[0];
      c.beginPath(); c.moveTo(6+sgn*20,y);
      c.quadraticCurveTo(6+sgn*30,y+q[1]+i*2,6+sgn*42,y+q[1]-3+i*6+wk*4);
      c.stroke();
    });
  });`);

/* 默认嘴：小微笑，不用一条直线 */
rep("mouth-smile", `  if(m==="flat"){
    c.beginPath(); c.moveTo(2,22); c.quadraticCurveTo(7,25,12,22); c.stroke();
  }`,
`  if(m==="flat"){
    c.beginPath(); c.moveTo(1,21.5); c.quadraticCurveTo(8,27.5,16,21.5); c.stroke();
  }`);

console.log(log.join("\n"));
if (bad) { console.error(bad + " 条失败，未写盘"); process.exit(1); }
fs.writeFileSync(file, t, "utf8");
console.log("written");
