import fs from "node:fs";
const file = "D:/AI/game/bie-wei-na-zhi-mao-source/src/game.js";
let t = fs.readFileSync(file, "utf8");
const log = []; let bad = 0;
function rep(name, a, b) {
  const n = t.split(a).length - 1;
  if (n !== 1) { log.push("FAIL " + name + " 命中" + n); bad++; return; }
  t = t.replace(a, () => b); log.push("ok   " + name);
}

/* 头巾包得更深 + 系带 */
rep("hood-wrap", `  if(k.hood){
    c.beginPath(); c.ellipse(0,-6,hr*1.09,hr*1.02,0,Math.PI,TAU);
    c.fillStyle="#F3EDDF"; c.fill();
    c.strokeStyle=ink; c.lineWidth=3.2; c.stroke();
  }`,
`  if(k.hood){
    c.beginPath(); c.ellipse(0,-6,hr*1.15,hr*1.06,0,Math.PI*.94,TAU);
    c.fillStyle="#F3EDDF"; c.fill();
    c.strokeStyle=ink; c.lineWidth=3.2; c.stroke();
    /* 脑后的系带 */
    c.save();
    c.beginPath(); c.moveTo(-hr*1.03,-18); c.quadraticCurveTo(-hr*1.3,-6,-hr*1.18,6);
    c.quadraticCurveTo(-hr*1.1,-4,-hr*.92,-12); c.closePath();
    c.fillStyle="#F6F1E6"; c.fill();
    c.strokeStyle="rgba(36,28,24,.5)"; c.lineWidth=1.8; c.stroke();
    c.restore();
  }`);

/* 刘海更亮更炸 */
rep("bangs-strong", `    c.fillStyle=k.fur; c.strokeStyle=ink; c.lineWidth=2.6;
    [[-30,-14,-20,-48,-8,-16],[-9,-16,2,-58,15,-16],[12,-16,27,-46,33,-14]].forEach(function(sp){
      c.beginPath();
      c.moveTo(sp[0],sp[1]);
      c.quadraticCurveTo(sp[2],sp[3],sp[4],sp[5]);
      c.closePath(); c.fill(); c.stroke();
    });`,
`    c.fillStyle="#FFB24A"; c.strokeStyle=ink; c.lineWidth=2.4;
    [[-32,-12,-24,-52,-6,-14],[-10,-14,0,-64,12,-14],[10,-14,26,-50,30,-12],
     [-20,-10,-16,-30,-4,-12],[4,-10,12,-32,20,-10]].forEach(function(sp){
      c.beginPath();
      c.moveTo(sp[0],sp[1]);
      c.quadraticCurveTo(sp[2],sp[3],sp[4],sp[5]);
      c.closePath(); c.fill(); c.stroke();
    });
    /* 额前碎发 */
    c.fillStyle=k.shade;
    c.beginPath(); c.moveTo(-14,-12); c.quadraticCurveTo(-6,-22,2,-12); c.closePath(); c.fill();`);

/* 护目镜更大 + 带子 */
rep("goggles-strong", `    c.beginPath(); c.moveTo(-hr*.94,-38); c.lineTo(hr*.94,-38);
    c.strokeStyle="rgba(36,28,24,.45)"; c.lineWidth=2.4; c.stroke();
    [[-14,-37],[18,-37]].forEach(function(g){
      c.beginPath(); c.arc(g[0],g[1],8.8,0,TAU);
      c.fillStyle=k.trim; c.fill();
      c.strokeStyle=ink; c.lineWidth=2.3; c.stroke();
      c.beginPath(); c.arc(g[0],g[1],5.5,0,TAU);
      c.fillStyle="#7FD8EA"; c.fill();
      c.beginPath(); c.arc(g[0]-1.8,g[1]-2,2.2,0,TAU);
      c.fillStyle="rgba(255,255,255,.85)"; c.fill();
    });`,
`    /* 额带 */
    c.beginPath(); c.moveTo(-hr*1.00,-34); c.quadraticCurveTo(0,-42,hr*1.00,-34);
    c.strokeStyle="#6B4630"; c.lineWidth=6; c.stroke();
    c.beginPath(); c.moveTo(-hr*1.00,-34); c.quadraticCurveTo(0,-42,hr*1.00,-34);
    c.strokeStyle="rgba(36,28,24,.55)"; c.lineWidth=2.2; c.stroke();
    [[-14,-35],[19,-35]].forEach(function(g){
      c.beginPath(); c.arc(g[0],g[1],9.6,0,TAU);
      c.fillStyle=k.trim; c.fill();
      c.strokeStyle=ink; c.lineWidth=2.4; c.stroke();
      c.beginPath(); c.arc(g[0],g[1],6.6,0,TAU);
      c.fillStyle="#7FD8EA"; c.fill();
      c.strokeStyle="rgba(36,28,24,.35)"; c.lineWidth=1.4; c.stroke();
      c.beginPath(); c.arc(g[0]-2,g[1]-2.4,2.4,0,TAU);
      c.fillStyle="rgba(255,255,255,.9)"; c.fill();
    });`);

/* 虎斑尾更明显 */
rep("stripe-strong", `    c.save(); c.strokeStyle=k.shade; c.lineWidth=4; c.lineCap="round";
    [.24,.44,.64,.82].forEach(function(q){`,
`    c.save(); c.strokeStyle="#A9501A"; c.lineWidth=5.6; c.lineCap="round";
    [.22,.42,.62,.81].forEach(function(q){`);

/* 夹克上移到肩，加金肩线 */
rep("jacket-strong", `    c.beginPath();
    c.moveTo(-40,-100); c.quadraticCurveTo(-8,-92,34,-98);
    c.lineTo(37,-58); c.quadraticCurveTo(0,-46,-39,-60);
    c.closePath();
    c.fillStyle=k.jacket; c.fill();
    c.lineWidth=2.8; c.strokeStyle=ink; c.stroke();
    c.beginPath();
    c.moveTo(9,-95); c.quadraticCurveTo(21,-92,30,-97);
    c.lineTo(32,-70); c.quadraticCurveTo(18,-63,9,-70);
    c.closePath(); c.fillStyle="#E9DBC2"; c.fill();
    c.beginPath(); c.moveTo(-2,-95); c.lineTo(-2,-54);
    c.strokeStyle=k.trim; c.lineWidth=3; c.stroke();`,
`    c.beginPath();
    c.moveTo(-42,-110); c.quadraticCurveTo(-6,-102,35,-108);
    c.lineTo(38,-58); c.quadraticCurveTo(0,-46,-40,-62);
    c.closePath();
    c.fillStyle=k.jacket; c.fill();
    c.lineWidth=2.8; c.strokeStyle=ink; c.stroke();
    /* 肩线 */
    c.beginPath(); c.moveTo(-38,-104); c.quadraticCurveTo(-4,-96,32,-102);
    c.strokeStyle=k.trim; c.lineWidth=2.6; c.stroke();
    /* 米色内衬 */
    c.beginPath();
    c.moveTo(8,-100); c.quadraticCurveTo(20,-97,29,-101);
    c.lineTo(31,-71); c.quadraticCurveTo(18,-64,8,-71);
    c.closePath(); c.fillStyle="#E9DBC2"; c.fill();
    c.strokeStyle="rgba(36,28,24,.35)"; c.lineWidth=1.4; c.stroke();
    /* 拉链 */
    c.beginPath(); c.moveTo(-3,-100); c.lineTo(-3,-54);
    c.strokeStyle=k.trim; c.lineWidth=3; c.stroke();`);

console.log(log.join("\n"));
if (bad) { console.error(bad + " 条失败，未写盘"); process.exit(1); }
fs.writeFileSync(file, t, "utf8");
console.log("written");
