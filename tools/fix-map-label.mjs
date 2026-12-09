import fs from "node:fs";
const file = "D:/AI/game/bie-wei-na-zhi-mao-source/src/game.js";
let t = fs.readFileSync(file, "utf8");
const old = `  ctx.save();
  ctx.textAlign="center"; ctx.textBaseline="middle";
  for(let row=0;row<CHAPTERS.length;row++){
    const ch=CHAPTERS[row];
    ctx.save();
    ctx.translate(bx+10*kx/1.3, by+(52+row*99+46)*ky);
    ctx.rotate(-Math.PI/2);
    ctx.font="900 "+Math.max(9,Math.round(9.5*Math.min(kx,1.5)))+"px "+FONT;
    ctx.fillStyle="rgba(36,28,24,.32)";
    ctx.fillText(ch.name,0,0);
    ctx.restore();
  }
  ctx.restore();`;
const nw = `  ctx.save();
  ctx.textAlign="center"; ctx.textBaseline="middle";
  ctx.font="900 10px "+FONT;
  for(let row=0;row<CHAPTERS.length;row++){
    const ch=CHAPTERS[row];
    const lx=bx+25, lc=by+(52+row*99+44)*ky;
    for(let ci=0;ci<ch.name.length;ci++){
      ctx.fillStyle="rgba(36,28,24,"+(row<2?".38":".30")+")";
      ctx.fillText(ch.name.charAt(ci), lx, lc+(ci-(ch.name.length-1)/2)*11);
    }
  }
  ctx.restore();`;
const n = t.split(old).length - 1;
if (n !== 1) { console.error("命中 " + n + " 次"); process.exit(1); }
t = t.replace(old, () => nw);
fs.writeFileSync(file, t, "utf8");
console.log("map chapter label fixed");
