import type { Draw } from "./runtime.ts";

export function robin(): Draw {
  const twig = new Path2D("M0 9 Q160 -14 332 2 L388 -26 L353 3 Q520 3 600 -8 Q494 11 182 10 L124 30 L157 9 Z");
  const wing = new Path2D("M4 -53 Q-36 -76 -72 -21 Q-3 -17 4 -53");
  const tail = new Path2D("M-23 -43 L-108 -25 L-94 -21 L-103 -15 L-28 -25Z");
  const leaf = new Path2D("M0 0 Q8 -24 39 -19 Q28 3 0 0");
  let t = 0, x = .5, target = .5, start = .5, jump = -1, face = 1;
  const draw: Draw = (c,w,h,dt,s) => {
    t += dt*s.speed/29;
    const k = Math.min(w/285,h/220,.36+s.size/16);
    const phase = Math.min(1,(t-jump)*2);
    x = start+(target-start)*phase;
    const lift = 4*phase*(1-phase);
    const song = (t-jump-.5)%4;
    const sing = song>0 && song<1.45;
    function oval(a:number,b:number,r:number,d:number,color:string) {
      c.beginPath(); c.ellipse(a,b,r,d,0,0,7);
      c.fillStyle=color; c.fill();
    }
    c.save();
    c.globalAlpha = s.opacity/100;
    c.translate(0,h-k*32);
    c.save();
    c.scale(w/600,k);
    c.fillStyle="#503543"; c.fill(twig);
    for (const [a,b,angle] of [[85,3,-.65],[111,1,3],[386,-25,0],[385,-24,-1.4],[530,1,.95]]) {
      c.save(); c.translate(a,b); c.rotate(angle+.07*Math.sin(t+a));
      c.fillStyle="#588552"; c.fill(leaf);
      c.scale(.8,.6); c.fillStyle="#b6cb64"; c.fill(leaf); c.restore();
    }
    c.restore();
    c.translate(112*k+x*(w-224*k),-59*lift*k);
    c.scale(k*face,k);
    c.strokeStyle="#422739"; c.lineWidth=3; c.lineCap="round";
    for (const a of [-12,9]) {
      c.beginPath(); c.moveTo(a+5,-27); c.lineTo(a,1-12*lift); c.lineTo(a+11,3-12*lift); c.stroke();
    }
    c.translate(0,1.6*Math.sin(t*3+s.seed));
    c.fillStyle="#493441"; c.fill(tail);
    oval(-4,-47,46,36,"#855345");
    oval(5,-41,38,31,"#fff2d5");
    oval(22,-54,26,27,s.color);
    c.save();
    c.translate(21,-71); c.rotate(sing ? -.25 : .08*Math.sin(t*2));
    oval(0,0,32,31,"#99583f");
    oval(9,4,25,23,s.color);
    oval(10,-6,8,8,"#ffda95");
    oval(10,-6,6.5,7,"#211b2c");
    oval(8,-9,2,2,"white");
    for (const side of [-1,1]) {
      c.save(); c.translate(30,1);
      c.rotate(side*(sing ? .27*Math.abs(Math.sin(song*10)) : 0));
      c.fillStyle="#3d2534"; c.beginPath(); c.moveTo(0,0); c.lineTo(21,0); c.lineTo(0,6*side); c.fill(); c.restore();
    }
    c.restore();
    c.save();
    c.translate(0,-53); c.rotate(lift*(1+.6*Math.sin(phase*12))); c.translate(0,53);
    c.fillStyle="#69403c"; c.fill(wing);
    c.strokeStyle="#d49d69";
    for(let i=0;i<3;i++) {
      c.beginPath(); c.moveTo(-11-i*9,-49); c.quadraticCurveTo(-17-i*10,-39,-34-i*9,-32); c.stroke();
    }
    c.restore();
    if (sing) for (let i=0;i<Math.ceil(s.density/20);i++) {
      const age=song-i*.15;
      if (age<=0 || age>=.7) continue;
      c.globalAlpha=s.opacity/100*Math.sin(age*Math.PI/.7);
      const a=64+age*42+5*Math.sin(age*7+s.seed), b=-79-age*112;
      oval(a,b,5,3.5,"#fff4a2");
      c.strokeStyle="#fff4a2"; c.beginPath(); c.moveTo(a+4,b); c.lineTo(a+4,b-15); c.lineTo(a+10,b-12); c.stroke();
    }
    c.restore();
  };
  draw.burst = a => { face=a<x?-1:1; start=x; target=a; jump=t; };
  return draw;
}
