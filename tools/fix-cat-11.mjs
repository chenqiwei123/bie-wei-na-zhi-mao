import fs from "node:fs";
const file = "D:/AI/game/bie-wei-na-zhi-mao-source/src/game.js";
let t = fs.readFileSync(file, "utf8");
const log = []; let bad = 0;
function rep(name, a, b) {
  const n = t.split(a).length - 1;
  if (n !== 1) { log.push("FAIL " + name + " 命中" + n); bad++; return; }
  t = t.replace(a, () => b); log.push("ok   " + name);
}

/* 项圈更低更醒目、铃铛更大 */
rep("collar-bigger", `    c.beginPath(); c.moveTo(-15,-117); c.quadraticCurveTo(7,-107,27,-116);
    c.lineWidth=8; c.strokeStyle=k.collar||P.cream; c.lineCap="round"; c.stroke();`,
`    c.beginPath(); c.moveTo(-16,-113); c.quadraticCurveTo(7,-102,28,-112);
    c.lineWidth=9.5; c.strokeStyle=k.collar||P.cream; c.lineCap="round"; c.stroke();`);

rep("bell-bigger", `    c.beginPath(); c.arc(8,-108,8.4,0,TAU); c.fillStyle=k.bell; c.fill();
    c.lineWidth=2.4; c.strokeStyle=ink; c.stroke();
    c.beginPath(); c.arc(8,-108,8.4,Math.PI*1.05,Math.PI*1.55);
    c.lineWidth=2.6; c.strokeStyle="rgba(255,255,255,.75)"; c.stroke();
    c.beginPath(); c.moveTo(2,-108); c.lineTo(14,-108);
    c.lineWidth=1.8; c.strokeStyle="rgba(36,28,24,.45)"; c.stroke();
    c.beginPath(); c.arc(8,-103.6,1.9,0,TAU); c.fillStyle="rgba(36,28,24,.45)"; c.fill();`,
`    c.beginPath(); c.arc(10,-103,9.6,0,TAU); c.fillStyle=k.bell; c.fill();
    c.lineWidth=2.6; c.strokeStyle=ink; c.stroke();
    c.beginPath(); c.arc(10,-103,9.6,Math.PI*1.05,Math.PI*1.55);
    c.lineWidth=3; c.strokeStyle="rgba(255,255,255,.78)"; c.stroke();
    c.beginPath(); c.moveTo(3.2,-103); c.lineTo(16.8,-103);
    c.lineWidth=2; c.strokeStyle="rgba(36,28,24,.45)"; c.stroke();
    c.beginPath(); c.arc(10,-98.2,2.2,0,TAU); c.fillStyle="rgba(36,28,24,.45)"; c.fill();`);

/* 铆钉跟着项圈下移 */
rep("studs-lower", `      [[-9,-112,-.3],[0,-107,.2],[10,-106,.1],[19,-109,-.15]].forEach(function(s){`,
`      [[-9,-108,-.3],[0,-103,.2],[11,-102,.1],[21,-105,-.15]].forEach(function(s){`);

/* 身体侧影更收敛，别像一块黑带 */
rep("body-shadow-fix", `  bg1=c.createRadialGradient(34,-34,2,34,-34,26);
  bg1.addColorStop(0,"rgba(36,28,24,.10)"); bg1.addColorStop(1,"rgba(36,28,24,0)");
  c.fillStyle=bg1; c.beginPath(); c.ellipse(30,-32,21,40,0,0,TAU); c.fill();`,
`  bg1=c.createRadialGradient(40,-40,2,40,-40,30);
  bg1.addColorStop(0,"rgba(36,28,24,.07)"); bg1.addColorStop(1,"rgba(36,28,24,0)");
  c.fillStyle=bg1; c.beginPath(); c.ellipse(36,-40,16,34,0,0,TAU); c.fill();`);

console.log(log.join("\n"));
if (bad) { console.error(bad + " 条失败，未写盘"); process.exit(1); }
fs.writeFileSync(file, t, "utf8");
console.log("written");
