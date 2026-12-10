import fs from "node:fs";
const file = "D:/AI/game/bie-wei-na-zhi-mao-source/src/game.js";
let t = fs.readFileSync(file, "utf8");
const log = []; let bad = 0;
function rep(name, a, b) {
  const n = t.split(a).length - 1;
  if (n !== 1) { log.push("FAIL " + name + " 命中" + n); bad++; return; }
  t = t.replace(a, () => b); log.push("ok   " + name);
}

/* 额头两条竖纹会和眉毛连成一条，删掉（改用顶部小呆毛） */
rep("stripes-off", `    // 额头花纹
    c.save(); c.globalAlpha=.8; c.strokeStyle=k.shade; c.lineWidth=4;
    c.beginPath(); c.moveTo(-6,-32); c.lineTo(-6,-18);
    c.moveTo(4,-34); c.lineTo(6,-18); c.stroke();
    c.restore();`,
`    // 头顶三根小呆毛，替代原来的竖纹
    c.save(); c.strokeStyle=k.shade; c.lineWidth=3.2; c.lineCap="round";
    [[-8,-33,-13,-42],[1,-34,-1,-44],[9,-33,13,-41]].forEach(function(f){
      c.beginPath(); c.moveTo(f[0],f[1]); c.quadraticCurveTo((f[0]+f[2])/2,f[3]-3,f[2],f[3]); c.stroke();
    });
    c.restore();`);

/* 腮红挪到脸颊的毛上，别压在白色口鼻上像出血 */
rep("blush-move", `  c.save(); c.globalAlpha=.18; c.fillStyle="#F2795E";
  c.beginPath(); c.ellipse(-18,10,10,5.4,0,0,TAU); c.fill();
  c.beginPath(); c.ellipse(32,10,10,5.4,0,0,TAU); c.fill();
  c.restore();`,
`  c.save(); c.globalAlpha=.16; c.fillStyle="#F2795E";
  c.beginPath(); c.ellipse(-25,2,8.6,5,0,0,TAU); c.fill();
  c.beginPath(); c.ellipse(38,2,8.6,5,0,0,TAU); c.fill();
  c.restore();`);

console.log(log.join("\n"));
if (bad) { console.error(bad + " 条失败，未写盘"); process.exit(1); }
fs.writeFileSync(file, t, "utf8");
console.log("written");
