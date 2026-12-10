import fs from "node:fs";
const file = "D:/AI/game/bie-wei-na-zhi-mao-source/src/game.js";
let t = fs.readFileSync(file, "utf8");
const log = []; let bad = 0;
function rep(name, a, b) {
  const n = t.split(a).length - 1;
  if (n !== 1) { log.push("FAIL " + name + " 命中" + n); bad++; return; }
  t = t.replace(a, () => b); log.push("ok   " + name);
}

/* 项圈整体放大并下移，绿带和金铃铛都要看得见 */
rep("collar-scale", `      c.beginPath(); c.moveTo(-16,-113); c.quadraticCurveTo(7,-102,28,-112);
      c.lineCap="round"; c.stroke();
    };
    c.lineWidth=12.5; c.strokeStyle=ink; collarPath();
    c.lineWidth=8; c.strokeStyle=k.collar||P.cream; collarPath();`,
`      c.beginPath(); c.moveTo(-19,-106); c.quadraticCurveTo(9,-92,32,-105);
      c.lineCap="round"; c.stroke();
    };
    c.lineWidth=17; c.strokeStyle=ink; collarPath();
    c.lineWidth=12; c.strokeStyle=k.collar||P.cream; collarPath();`);

rep("studs-scale", `      [[-9,-108,-.3],[0,-103,.2],[11,-102,.1],[21,-105,-.15]].forEach(function(s){`,
`      [[-11,-100,-.3],[0,-94,.2],[13,-93,.1],[25,-97,-.15]].forEach(function(s){`);

rep("bell-scale", `    c.beginPath(); c.arc(10,-103,9.6,0,TAU); c.fillStyle=k.bell; c.fill();
    c.lineWidth=2.6; c.strokeStyle=ink; c.stroke();
    c.beginPath(); c.arc(10,-103,9.6,Math.PI*1.05,Math.PI*1.55);
    c.lineWidth=3; c.strokeStyle="rgba(255,255,255,.78)"; c.stroke();
    c.beginPath(); c.moveTo(3.2,-103); c.lineTo(16.8,-103);
    c.lineWidth=2; c.strokeStyle="rgba(36,28,24,.45)"; c.stroke();
    c.beginPath(); c.arc(10,-98.2,2.2,0,TAU); c.fillStyle="rgba(36,28,24,.45)"; c.fill();`,
`    c.beginPath(); c.arc(11,-92,12.4,0,TAU); c.fillStyle=k.bell; c.fill();
    c.lineWidth=3; c.strokeStyle=ink; c.stroke();
    c.beginPath(); c.arc(11,-92,12.4,Math.PI*1.02,Math.PI*1.52);
    c.lineWidth=3.6; c.strokeStyle="rgba(255,255,255,.8)"; c.stroke();
    c.beginPath(); c.moveTo(2.5,-92); c.lineTo(19.5,-92);
    c.lineWidth=2.4; c.strokeStyle="rgba(36,28,24,.45)"; c.stroke();
    c.beginPath(); c.arc(11,-85.8,2.6,0,TAU); c.fillStyle="rgba(36,28,24,.45)"; c.fill();`);

/* 躯干：肩更宽、腰略收、臀部有弧线 */
rep("body-shape", `    c.moveTo(-44,-22);
    c.bezierCurveTo(-56,-64,-50,-100,-34,-116);
    c.bezierCurveTo(-20,-128,4,-128,20,-118);
    c.bezierCurveTo(38,-106,42,-78,40,-52);
    c.bezierCurveTo(39,-30,32,-10,26,0);
    c.bezierCurveTo(12,4,-4,4,-18,0);
    c.bezierCurveTo(-32,-4,-40,-12,-44,-22);`,
`    c.moveTo(-48,-22);
    c.bezierCurveTo(-60,-64,-56,-102,-38,-117);
    c.bezierCurveTo(-22,-130,6,-130,22,-119);
    c.bezierCurveTo(42,-107,45,-80,42,-56);
    c.bezierCurveTo(41,-34,35,-10,29,1);
    c.bezierCurveTo(14,5,-6,5,-21,1);
    c.bezierCurveTo(-37,-4,-44,-12,-48,-22);`);

/* 胸毛跟随新轮廓 */
rep("belly-shape", `    c.moveTo(12,-104); c.bezierCurveTo(34,-96,40,-64,30,-30);
    c.bezierCurveTo(24,-18,16,-14,10,-16);
    c.bezierCurveTo(4,-40,4,-76,12,-104);`,
`    c.moveTo(14,-106); c.bezierCurveTo(37,-98,43,-66,32,-31);
    c.bezierCurveTo(26,-19,17,-15,11,-17);
    c.bezierCurveTo(5,-42,5,-78,14,-106);`);

console.log(log.join("\n"));
if (bad) { console.error(bad + " 条失败，未写盘"); process.exit(1); }
fs.writeFileSync(file, t, "utf8");
console.log("written");
