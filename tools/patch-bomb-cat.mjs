import fs from "node:fs";
const file = "D:/AI/game/bie-wei-na-zhi-mao-source/src/game.js";
let t = fs.readFileSync(file, "utf8");
const log = [];
let bad = 0;
function rep(name, a, b) {
  const n = t.split(a).length - 1;
  if (n !== 1) { log.push("FAIL " + name + " 命中" + n); bad++; return; }
  t = t.replace(a, () => b); log.push("ok   " + name);
}

/* ---- 1. 新皮肤 bomb ---- */
rep("skin-bomb", `  mecha:{fur:"#C9D6E3",shade:"#8FA2B4",light:"#EDF4FA",line:P.ink,
    visor:true,cape:"#3B4A5C",bell:"#FF9A3D",collar:"#DCE7F0"}
};`,
`  mecha:{fur:"#C9D6E3",shade:"#8FA2B4",light:"#EDF4FA",line:P.ink,
    visor:true,cape:"#3B4A5C",bell:"#FF9A3D",collar:"#DCE7F0"},
  /* 爆弹猫：猫耳头巾 + 金护目镜 + 火焰刘海 + 棕红皮夹克 + 虎斑尾（原创化重绘） */
  bomb:{fur:"#F08A3C",shade:"#C05F22",light:"#FFC98A",line:P.ink,
    hood:true,ruff:true,goggle:true,cheek:true,stripeTail:true,
    jacket:"#5A382B",trim:"#D8A64E",boots:"#3E2C22",pawBomb:true}
};`);

rep("cats-bomb", `  {id:"mecha",name:"机甲猫",price:420,desc:"银蓝装甲，护目镜还没摘"}
];`,
`  {id:"mecha",name:"机甲猫",price:420,desc:"银蓝装甲，护目镜还没摘"},
  {id:"bomb",name:"爆弹猫",price:480,desc:"猫耳头巾，爪形炸弹挂胸前"}
];`);

/* ---- 2. 呼吸浮动 ---- */
rep("bob", `  const squash=S.squash||1;
  c.save();
  c.scale(1/squash,squash);`,
`  const squash=S.squash||1;
  c.save();
  c.scale(1/squash,squash);
  /* 呼吸：整体轻微上下，表演动作时不加 */
  if(Game.mode!=="perform") c.translate(0,Math.sin(Game.t*2.4)*1.9);`);

/* ---- 3. 虎斑尾 ---- */
rep("tail-stripe", `  c.strokeStyle=k.fur; c.lineWidth=10;
  c.beginPath();
  c.moveTo(-38,-32);
  c.bezierCurveTo(-78,-30+Math.sin(tp)*22*ta, -96,-80+Math.cos(tp*1.1)*26*ta, -74,-112+Math.sin(tp*.9)*18*ta);
  c.stroke();
  c.restore();`,
`  c.strokeStyle=k.fur; c.lineWidth=10;
  const tp0=[-38,-32], tp1=[-78,-30+Math.sin(tp)*22*ta], tp2=[-96,-80+Math.cos(tp*1.1)*26*ta], tp3=[-74,-112+Math.sin(tp*.9)*18*ta];
  c.beginPath();
  c.moveTo(tp0[0],tp0[1]);
  c.bezierCurveTo(tp1[0],tp1[1], tp2[0],tp2[1], tp3[0],tp3[1]);
  c.stroke();
  if(k.stripeTail){
    const pts=[tp0,tp1,tp2,tp3];
    c.save(); c.strokeStyle=k.shade; c.lineWidth=4; c.lineCap="round";
    [.24,.44,.64,.82].forEach(function(q){
      const p=bezAt(pts,q), d=bezDir(pts,q), len=Math.hypot(d[0],d[1])||1;
      const nx=-d[1]/len, ny=d[0]/len;
      c.beginPath();
      c.moveTo(p[0]-nx*6.2,p[1]-ny*6.2);
      c.lineTo(p[0]+nx*6.2,p[1]+ny*6.2);
      c.stroke();
    });
    c.restore();
  }
  c.restore();`);

/* ---- 4. 靴子 ---- */
rep("boots", `  c.beginPath(); c.moveTo(-28,-10); c.lineTo(-28,-2); c.moveTo(-20,-12); c.lineTo(-20,-2);
  c.strokeStyle="rgba(36,28,24,.45)"; c.lineWidth=2; c.stroke();`,
`  c.beginPath(); c.moveTo(-28,-10); c.lineTo(-28,-2); c.moveTo(-20,-12); c.lineTo(-20,-2);
  c.strokeStyle="rgba(36,28,24,.45)"; c.lineWidth=2; c.stroke();
  /* 爆弹猫：皮靴 */
  if(k.boots){
    c.beginPath(); c.ellipse(-22,-8,22,12,0,0,TAU);
    c.fillStyle=k.boots; c.fill(); c.strokeStyle=ink; c.lineWidth=2.8; c.stroke();
    c.beginPath(); c.moveTo(-33,-15); c.lineTo(-8,-15);
    c.strokeStyle=k.trim; c.lineWidth=2.6; c.stroke();
  }`);

/* ---- 5. 夹克 ---- */
rep("jacket", `  /* 前腿（近侧） */`,
`  /* 爆弹猫：棕红皮夹克 + 米色内衬 + 胸前爪形徽章 */
  if(k.jacket){
    c.save();
    c.beginPath();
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
    c.strokeStyle=k.trim; c.lineWidth=3; c.stroke();
    if(k.pawBomb){
      c.translate(22,-84);
      c.beginPath(); c.arc(0,0,9.4,0,TAU); c.fillStyle="#F6F1E6"; c.fill();
      c.lineWidth=2.2; c.strokeStyle=ink; c.stroke();
      [[0,4,3.1],[-5.4,-2.4,2], [0,-4.4,2], [5.4,-2.4,2]].forEach(function(p){
        c.beginPath(); c.arc(p[0],p[1],p[2],0,TAU); c.fillStyle="#E7B3A6"; c.fill();
      });
    }
    c.restore();
  }

  /* 前腿（近侧） */`);

/* ---- 6. 白色毛领（画在头之前） ---- */
rep("ruff", `  /* 头 */
  const hx=6, hy=-152, hr=38;`,
`  /* 爆弹猫：白色毛领 */
  if(k.ruff){
    c.save();
    c.beginPath();
    for(let i=0;i<7;i++){
      const fx=-24+i*8.4;
      c.moveTo(fx+6.6,-106); c.arc(fx,-106,6.6,0,TAU);
    }
    c.fillStyle="#F6F1E6"; c.fill();
    c.lineWidth=2.4; c.strokeStyle="rgba(36,28,24,.55)"; c.stroke();
    c.restore();
  }

  /* 头 */
  const hx=6, hy=-152, hr=38;`);

/* ---- 7. 头巾 / 刘海 / 护目镜 ---- */
rep("hood-bg", `  // 耳朵
  const earBack=S.earBack||0;`,
`  /* 爆弹猫：头巾后脑（先画，被头挡住只露出上缘） */
  if(k.hood){
    c.beginPath(); c.ellipse(0,-6,hr*1.09,hr*1.02,0,Math.PI,TAU);
    c.fillStyle="#F3EDDF"; c.fill();
    c.strokeStyle=ink; c.lineWidth=3.2; c.stroke();
  }
  // 耳朵
  const earBack=S.earBack||0;`);

rep("ears-cloth", `    c.save(); c.translate(sgn*25,-26); c.rotate(sgn*(.16+earBack*.5));
    c.beginPath(); c.moveTo(-15,6); c.lineTo(2,-32); c.lineTo(15,4); c.closePath();
    c.fillStyle=k.fur; c.fill(); c.strokeStyle=ink; c.lineWidth=3.4; c.stroke();
    c.beginPath(); c.moveTo(-7,2); c.lineTo(2,-20); c.lineTo(9,1); c.closePath();
    c.fillStyle=P.pink; c.fill();
    c.restore();`,
`    c.save(); c.translate(sgn*25,-26); c.rotate(sgn*(.16+earBack*.5));
    c.beginPath();
    if(k.hood){ c.moveTo(-19,6); c.lineTo(2,-40); c.lineTo(19,4); }
    else { c.moveTo(-15,6); c.lineTo(2,-32); c.lineTo(15,4); }
    c.closePath();
    c.fillStyle=k.hood?"#F6F1E6":k.fur; c.fill();
    c.strokeStyle=ink; c.lineWidth=3.4; c.stroke();
    c.beginPath(); c.moveTo(-8,2); c.lineTo(2,-21); c.lineTo(10,1); c.closePath();
    c.fillStyle=k.hood?"#E4D9C4":P.pink; c.fill();
    if(k.hood){
      c.beginPath(); c.moveTo(-11,4); c.quadraticCurveTo(1,-16,13,2);
      c.setLineDash([3,4]); c.strokeStyle="rgba(36,28,24,.30)"; c.lineWidth=1.4; c.stroke();
      c.setLineDash([]);
    }
    c.restore();`);

rep("hood-front", `  }else{
    c.beginPath();
    c.ellipse(0,0,hr,hr*.92,0,0,TAU);
    c.fillStyle=k.fur; c.fill(); c.strokeStyle=ink; c.lineWidth=3.4; c.stroke();
  }`,
`  }else{
    c.beginPath();
    c.ellipse(0,0,hr,hr*.92,0,0,TAU);
    c.fillStyle=k.fur; c.fill(); c.strokeStyle=ink; c.lineWidth=3.4; c.stroke();
  }
  /* 爆弹猫：火焰刘海 + 头巾帽檐 + 金护目镜 */
  if(k.hood){
    c.save();
    c.fillStyle=k.fur; c.strokeStyle=ink; c.lineWidth=2.6;
    [[-30,-14,-20,-48,-8,-16],[-9,-16,2,-58,15,-16],[12,-16,27,-46,33,-14]].forEach(function(sp){
      c.beginPath();
      c.moveTo(sp[0],sp[1]);
      c.quadraticCurveTo(sp[2],sp[3],sp[4],sp[5]);
      c.closePath(); c.fill(); c.stroke();
    });
    c.restore();
    c.save();
    c.beginPath();
    c.moveTo(-hr*.99,-18);
    c.quadraticCurveTo(0,-32,hr*.99,-18);
    c.lineTo(hr*.99,-7);
    c.quadraticCurveTo(0,-19,-hr*.99,-7);
    c.closePath();
    c.fillStyle="#F6F1E6"; c.fill();
    c.strokeStyle=ink; c.lineWidth=2.8; c.stroke();
    c.beginPath(); c.moveTo(-hr*.9,-12); c.quadraticCurveTo(0,-23,hr*.9,-12);
    c.setLineDash([4,5]); c.strokeStyle="rgba(36,28,24,.34)"; c.lineWidth=1.6; c.stroke();
    c.setLineDash([]);
    c.restore();
    c.save();
    c.beginPath(); c.moveTo(-hr*.94,-38); c.lineTo(hr*.94,-38);
    c.strokeStyle="rgba(36,28,24,.45)"; c.lineWidth=2.4; c.stroke();
    [[-14,-37],[18,-37]].forEach(function(g){
      c.beginPath(); c.arc(g[0],g[1],8.8,0,TAU);
      c.fillStyle=k.trim; c.fill();
      c.strokeStyle=ink; c.lineWidth=2.3; c.stroke();
      c.beginPath(); c.arc(g[0],g[1],5.5,0,TAU);
      c.fillStyle="#7FD8EA"; c.fill();
      c.beginPath(); c.arc(g[0]-1.8,g[1]-2,2.2,0,TAU);
      c.fillStyle="rgba(255,255,255,.85)"; c.fill();
    });
    c.restore();
  }`);

/* ---- 8. 腮部三道纹 ---- */
rep("cheek", `  drawFace(c,S,ink);`,
`  /* 爆弹猫：两颊猫须纹 */
  if(k.cheek){
    c.save(); c.strokeStyle=k.shade; c.lineWidth=3.2; c.lineCap="round";
    [[-40,0],[-37,7],[-33,14],[41,0],[38,7],[34,14]].forEach(function(p,i){
      c.beginPath(); c.moveTo(p[0],p[1]); c.lineTo(p[0]+(p[0]<0?5:-5),p[1]+3); c.stroke();
    });
    c.restore();
  }

  drawFace(c,S,ink);`);

/* ---- 9. 眨眼 ---- */
rep("eye-blink", `function drawFace(c,S,ink){
  const ex1=-10, ex2=26, ey=-4;
  const eye=S.eye||"half";`,
`function drawFace(c,S,ink){
  const ex1=-10, ex2=26, ey=-4;
  const eye=(S.blinkT>0)?"closed":(S.eye||"half");`);

/* ---- 10. 眨眼 / 耳朵抽动 计时 ---- */
rep("blink-timer", `  c.tailPhase+=dt*(2.4+c.tailAmp*7);
  c.squash=1+Math.sin(Game.t*2.4)*.012;`,
`  c.tailPhase+=dt*(2.4+c.tailAmp*7);
  c.squash=1+Math.sin(Game.t*2.4)*.012;
  /* 眨眼 */
  Game.blinkWait=(Game.blinkWait===undefined?rand(1.2,3.4):Game.blinkWait)-dt;
  if(Game.blinkWait<=0){
    Game.blinkWait=rand(3.1,5.8);
    if(Game.mode!=="perform") c.blinkT=.13;
  }
  if(c.blinkT>0) c.blinkT=Math.max(0,c.blinkT-dt);
  /* 耳朵偶尔抽一下 */
  Game.earWait=(Game.earWait===undefined?rand(2,4):Game.earWait)-dt;
  if(Game.earWait<=0){ Game.earWait=rand(2.6,5.4); Game.earTwitch=.18; }
  if(Game.earTwitch>0) Game.earTwitch=Math.max(0,Game.earTwitch-dt);`);

rep("ear-twitch", `  c.earBack=lerp(c.earBack,t.earBack,.12);`,
`  c.earBack=lerp(c.earBack,t.earBack+(Game.earTwitch>0?.30:0),.14);`);

/* ---- 11. 贝塞尔工具函数 ---- */
rep("bez-helpers", `function drawCat(S,skinId){`,
`function bezAt(p,t){
  const u=1-t;
  return [
    u*u*u*p[0][0]+3*u*u*t*p[1][0]+3*u*t*t*p[2][0]+t*t*t*p[3][0],
    u*u*u*p[0][1]+3*u*u*t*p[1][1]+3*u*t*t*p[2][1]+t*t*t*p[3][1]
  ];
}
function bezDir(p,t){
  const u=1-t;
  return [
    3*u*u*(p[1][0]-p[0][0])+6*u*t*(p[2][0]-p[1][0])+3*t*t*(p[3][0]-p[2][0]),
    3*u*u*(p[1][1]-p[0][1])+6*u*t*(p[2][1]-p[1][1])+3*t*t*(p[3][1]-p[2][1])
  ];
}
function drawCat(S,skinId){`);

console.log(log.join("\n"));
if (bad) { console.error(bad + " 条失败，未写盘"); process.exit(1); }
fs.writeFileSync(file, t, "utf8");
console.log("written");
