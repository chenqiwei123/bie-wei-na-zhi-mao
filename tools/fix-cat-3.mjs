import fs from "node:fs";
const file = "D:/AI/game/bie-wei-na-zhi-mao-source/src/game.js";
let t = fs.readFileSync(file, "utf8");
const log = []; let bad = 0;
function rep(name, a, b) {
  const n = t.split(a).length - 1;
  if (n !== 1) { log.push("FAIL " + name + " 命中" + n); bad++; return; }
  t = t.replace(a, () => b); log.push("ok   " + name);
}

/* 去掉扎人的脸颊尖毛 */
rep("tuft-off", `  /* 两颊绒毛 */
  c.save(); c.strokeStyle=ink; c.lineWidth=2.1; c.fillStyle=k.fur;
  [[-1],[1]].forEach(function(sd){
    for(let i=0;i<3;i++){
      const xx=sd[0]*(hr-3-i*1.8), yy=-2+i*9;
      c.beginPath();
      c.moveTo(xx,yy-4.5); c.lineTo(xx+sd[0]*12,yy+0.5); c.lineTo(xx,yy+5.5);
      c.closePath(); c.fill(); c.stroke();
    }
  });
  c.restore();`,
`  /* 脸颊边缘的软绒毛：只探出圆头，不扎人 */
  c.save(); c.fillStyle=k.fur; c.strokeStyle=ink; c.lineWidth=1.8;
  [[-1],[1]].forEach(function(sd){
    for(let i=0;i<2;i++){
      const xx=sd[0]*(hr-6), yy=4+i*13;
      c.beginPath(); c.arc(xx,yy,7.5,0,TAU); c.fill(); c.stroke();
    }
  });
  c.restore();`);

/* 头顶光更克制 */
rep("head-light", `  hg1.addColorStop(0,"rgba(255,255,255,.30)");
  hg1.addColorStop(.55,"rgba(255,255,255,.06)");`,
`  hg1.addColorStop(0,"rgba(255,255,255,.16)");
  hg1.addColorStop(.55,"rgba(255,255,255,.03)");`);

/* 眼睛：虹膜放大、眼睑变薄 */
rep("eye-half-2", `      c.beginPath(); c.ellipse(x,ey+1,10,7,0,0,TAU);
      c.fillStyle="#FFFDF6"; c.fill();
      const ix=x+pupil*1.6;
      c.beginPath(); c.ellipse(ix,ey+2,4.9*pupil,5.9,0,0,TAU);
      c.fillStyle=IRIS; c.fill();
      c.beginPath(); c.ellipse(ix,ey+2.6,2.8*pupil,4.2,0,0,TAU);
      c.fillStyle=ink; c.fill();
      c.beginPath(); c.arc(ix-1.7,ey+0.2,1.7,0,TAU);
      c.fillStyle="rgba(255,255,255,.95)"; c.fill();
      c.beginPath(); c.moveTo(x-10.5,ey-1); c.quadraticCurveTo(x,ey-6.8,x+10.5,ey-1);
      c.lineWidth=5; c.strokeStyle=ink; c.lineCap="round"; c.stroke();`,
`      c.beginPath(); c.ellipse(x,ey+1,10.5,7.8,0,0,TAU);
      c.fillStyle="#FFFDF6"; c.fill();
      const ix=x+pupil*1.5;
      c.beginPath(); c.ellipse(ix,ey+1.6,6.2*pupil,6.9,0,0,TAU);
      c.fillStyle=IRIS; c.fill();
      c.beginPath(); c.ellipse(ix,ey+2.2,3.4*pupil,4.9,0,0,TAU);
      c.fillStyle=ink; c.fill();
      c.beginPath(); c.arc(ix-2.2,ey-0.6,2.1,0,TAU);
      c.fillStyle="rgba(255,255,255,.95)"; c.fill();
      c.beginPath(); c.moveTo(x-11,ey-2.4); c.quadraticCurveTo(x,ey-8.2,x+11,ey-2.4);
      c.lineWidth=3.4; c.strokeStyle=ink; c.lineCap="round"; c.stroke();`);

rep("eye-wide-2", `      const wx1=x+pupil*1.2;
      c.beginPath(); c.ellipse(wx1,ey,6.6*pupil,7.8*pupil,0,0,TAU);
      c.fillStyle=IRIS; c.fill();
      c.beginPath(); c.ellipse(wx1,ey+0.4,3.5*pupil,5.6*pupil,0,0,TAU);
      c.fillStyle=ink; c.fill();`,
`      const wx1=x+pupil*1.2;
      c.beginPath(); c.ellipse(wx1,ey,7.4*pupil,8.6*pupil,0,0,TAU);
      c.fillStyle=IRIS; c.fill();
      c.beginPath(); c.ellipse(wx1,ey+0.4,3.9*pupil,6.1*pupil,0,0,TAU);
      c.fillStyle=ink; c.fill();`);

/* 夹克下摆毛边去掉（像一串扣子），徽章挪到肩上 */
rep("hem-off", `    /* 下摆毛边 */
    c.beginPath();
    for(let bi=0;bi<5;bi++){ const fx=-34+bi*15.5; c.moveTo(fx+6.5,-56); c.arc(fx,-56,6.5,0,TAU); }
    c.fillStyle="#F6F1E6"; c.fill();
    c.strokeStyle="rgba(36,28,24,.4)"; c.lineWidth=1.5; c.stroke();`,
`    /* 下摆压边 */
    c.beginPath(); c.moveTo(-39,-60); c.quadraticCurveTo(0,-46,37,-57);
    c.strokeStyle="rgba(36,28,24,.45)"; c.lineWidth=2; c.stroke();`);

rep("badge-move", `    if(k.pawBomb){
      c.translate(22,-84);
      c.beginPath(); c.arc(0,0,9.4,0,TAU); c.fillStyle="#F6F1E6"; c.fill();
      c.lineWidth=2.2; c.strokeStyle=ink; c.stroke();
      [[0,4,3.1],[-5.4,-2.4,2], [0,-4.4,2], [5.4,-2.4,2]].forEach(function(p){
        c.beginPath(); c.arc(p[0],p[1],p[2],0,TAU); c.fillStyle="#E7B3A6"; c.fill();
      });
    }`,
`    if(k.pawBomb){
      c.translate(-28,-97);
      c.beginPath(); c.arc(0,0,8,0,TAU); c.fillStyle="#F6F1E6"; c.fill();
      c.lineWidth=2; c.strokeStyle=ink; c.stroke();
      [[0,3.4,2.8],[-4.6,-2,1.7],[0,-3.8,1.7],[4.6,-2,1.7]].forEach(function(p){
        c.beginPath(); c.arc(p[0],p[1],p[2],0,TAU); c.fillStyle="#E7B3A6"; c.fill();
      });
    }`);

console.log(log.join("\n"));
if (bad) { console.error(bad + " 条失败，未写盘"); process.exit(1); }
fs.writeFileSync(file, t, "utf8");
console.log("written");
