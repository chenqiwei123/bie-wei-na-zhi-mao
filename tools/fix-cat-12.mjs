import fs from "node:fs";
const file = "D:/AI/game/bie-wei-na-zhi-mao-source/src/game.js";
let t = fs.readFileSync(file, "utf8");
const log = []; let bad = 0;
function rep(name, a, b) {
  const n = t.split(a).length - 1;
  if (n !== 1) { log.push("FAIL " + name + " 命中" + n); bad++; return; }
  t = t.replace(a, () => b); log.push("ok   " + name);
}

/* 先描黑边再压绿带，避免中间被深色线切一刀 */
rep("collar-outline", `    c.beginPath(); c.moveTo(-16,-113); c.quadraticCurveTo(7,-102,28,-112);
    c.lineWidth=9.5; c.strokeStyle=k.collar||P.cream; c.lineCap="round"; c.stroke();
    c.lineWidth=2.2; c.strokeStyle="rgba(36,28,24,.45)"; c.stroke();`,
`    const collarPath=function(){
      c.beginPath(); c.moveTo(-16,-113); c.quadraticCurveTo(7,-102,28,-112);
      c.lineCap="round"; c.stroke();
    };
    c.lineWidth=12.5; c.strokeStyle=ink; collarPath();
    c.lineWidth=8; c.strokeStyle=k.collar||P.cream; collarPath();`);

console.log(log.join("\n"));
if (bad) { console.error(bad + " 条失败，未写盘"); process.exit(1); }
fs.writeFileSync(file, t, "utf8");
console.log("written");
