import fs from "node:fs";
const file = "D:/AI/game/bie-wei-na-zhi-mao-source/src/game.js";
let t = fs.readFileSync(file, "utf8");
const log = []; let bad = 0;
function rep(name, a, b) {
  const n = t.split(a).length - 1;
  if (n !== 1) { log.push("FAIL " + name + " 命中" + n); bad++; return; }
  t = t.replace(a, () => b); log.push("ok   " + name);
}

rep("arm-original", `  c.save();
  c.lineCap="round"; c.lineJoin="round";
  /* 三层描：黑边 → 肩部宽体 → 腕部窄体，得到「肩粗腕细」的渐变感 */
  c.strokeStyle=ink; c.lineWidth=w+6.4;
  c.beginPath(); c.moveTo(from.x,from.y); c.quadraticCurveTo(mx,my,tip.x,tip.y); c.stroke();
  c.strokeStyle=fur; c.lineWidth=w;
  c.beginPath(); c.moveTo(from.x,from.y); c.quadraticCurveTo(mx,my,tip.x,tip.y); c.stroke();
  /* 肩部鼓包 */
  const sa=Math.atan2(tip.y-from.y,tip.x-from.x);
  c.beginPath(); c.ellipse(from.x,from.y,w*.62,w*.52,sa,0,TAU);
  c.fillStyle=fur; c.fill();
  /* 腕部收窄（覆盖一段，让靠近爪子处变细） */
  const tx=lerp(tip.x,from.x,.30), ty=lerp(tip.y,from.y,.30);
  const qmx=lerp(mx,lerp(tip.x,tx,.5),.30), qmy=lerp(my,lerp(tip.y,ty,.5),.30);
  c.strokeStyle=fur; c.lineWidth=w*.66;
  c.beginPath(); c.moveTo(tx,ty); c.quadraticCurveTo(qmx,qmy,tip.x,tip.y); c.stroke();
  // 爪
  if(!noPaw){
    c.translate(tip.x,tip.y); c.rotate(sa);
    const pw=w*.80, ph=w*.66;
    c.fillStyle=fur; c.strokeStyle=ink; c.lineWidth=3;
    c.beginPath(); c.ellipse(0,0,pw,ph,0,0,TAU); c.fill(); c.stroke();
    /* 三根脚趾分缝 */
    c.save();
    c.strokeStyle="rgba(36,28,24,.32)"; c.lineWidth=1.8;
    c.beginPath(); c.moveTo(-pw*.52,ph*.06); c.quadraticCurveTo(-pw*.30,-ph*.16,-pw*.10,-ph*.30);
    c.moveTo(pw*.52,ph*.06); c.quadraticCurveTo(pw*.30,-ph*.16,pw*.10,-ph*.30);
    c.moveTo(0,ph*.10); c.lineTo(0,-ph*.34);
    c.stroke();
    c.restore();
    /* 肉垫 */
    c.beginPath(); c.ellipse(0,ph*.36,pw*.48,ph*.40,0,0,TAU);
    c.fillStyle=P.pink; c.fill();
  }
  c.restore();`,
`  c.save();
  c.lineCap="round"; c.lineJoin="round";
  c.strokeStyle=ink;
  c.lineWidth=w+6;
  c.beginPath(); c.moveTo(from.x,from.y); c.quadraticCurveTo(mx,my,tip.x,tip.y); c.stroke();
  c.strokeStyle=fur; c.lineWidth=w;
  c.beginPath(); c.moveTo(from.x,from.y); c.quadraticCurveTo(mx,my,tip.x,tip.y); c.stroke();
  // 爪
  if(!noPaw){
    c.translate(tip.x,tip.y); c.rotate(Math.atan2(tip.y-from.y,tip.x-from.x));
    c.fillStyle=fur; c.strokeStyle=ink; c.lineWidth=3;
    c.beginPath(); c.ellipse(0,0,w*.72,w*.62,0,0,TAU); c.fill(); c.stroke();
    /* 三根脚趾分缝 */
    c.save();
    c.strokeStyle="rgba(36,28,24,.30)"; c.lineWidth=1.7;
    c.beginPath(); c.moveTo(-w*.38,w*.02); c.quadraticCurveTo(-w*.22,-w*.14,-w*.08,-w*.22);
    c.moveTo(w*.38,w*.02); c.quadraticCurveTo(w*.22,-w*.14,w*.08,-w*.22);
    c.stroke();
    c.restore();
    /* 肉垫 */
    c.beginPath(); c.ellipse(-2,-w*.16,w*.46,w*.38,0,0,TAU);
    c.fillStyle=P.pink; c.fill();
  }
  c.restore();`);

console.log(log.join("\n"));
if (bad) { console.error(bad + " 条失败，未写盘"); process.exit(1); }
fs.writeFileSync(file, t, "utf8");
console.log("written");
