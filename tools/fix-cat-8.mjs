import fs from "node:fs";
const file = "D:/AI/game/bie-wei-na-zhi-mao-source/src/game.js";
let t = fs.readFileSync(file, "utf8");
const log = []; let bad = 0;
function cut(name, a, b = "") {
  const n = t.split(a).length - 1;
  if (n !== 1) { log.push("FAIL " + name + " 命中" + n); bad++; return; }
  t = t.replace(a, () => b); log.push("ok   " + name);
}

cut("jacket-inner-panel", `    /* 米色内衬 */
    c.beginPath();
    c.moveTo(8,-100); c.quadraticCurveTo(20,-97,29,-101);
    c.lineTo(31,-71); c.quadraticCurveTo(18,-64,8,-71);
    c.closePath(); c.fillStyle="#E9DBC2"; c.fill();
    c.strokeStyle="rgba(36,28,24,.35)"; c.lineWidth=1.4; c.stroke();
`);

cut("badge-remove", `    if(k.pawBomb){
      c.translate(20,-84);
      c.beginPath(); c.arc(0,0,8,0,TAU); c.fillStyle="#F6F1E6"; c.fill();
      c.lineWidth=2; c.strokeStyle=ink; c.stroke();
      [[0,3.4,2.8],[-4.6,-2,1.7],[0,-3.8,1.7],[4.6,-2,1.7]].forEach(function(p){
        c.beginPath(); c.arc(p[0],p[1],p[2],0,TAU); c.fillStyle="#E7B3A6"; c.fill();
      });
    }`);

cut("cheek-lines-remove", `  /* 爆弹猫：两颊猫须纹 */
  if(k.cheek){
    c.save(); c.strokeStyle=k.shade; c.lineWidth=3.2; c.lineCap="round";
    [[-40,0],[-37,7],[-33,14],[41,0],[38,7],[34,14]].forEach(function(p,i){
      c.beginPath(); c.moveTo(p[0],p[1]); c.lineTo(p[0]+(p[0]<0?5:-5),p[1]+3); c.stroke();
    });
    c.restore();
  }
`);

console.log(log.join("\n"));
if (bad) { console.error(bad + " 条失败，未写盘"); process.exit(1); }
fs.writeFileSync(file, t, "utf8");
console.log("written");
