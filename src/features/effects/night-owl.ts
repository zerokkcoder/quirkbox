import type { Draw } from "./runtime.ts";
import { particles } from "./particles.ts";

export function nightOwl(): Draw {
  const crown = new Path2D("M-55 -3 Q-55 -19 -62 -54 L-29 -40 Q0 -50 29 -40 L62 -54 Q55 -19 55 -3 C55 55 -55 55 -55 -3");
  const branch = new Path2D("M-155 107 Q-98 102 -80 94 L-110 82 Q-91 84 -68 91 Q-4 86 69 93 L114 74 L85 94 L153 97 Q98 111 20 106 Q-50 100 -155 107");
  let t = 0, x = 0, y = 0, u = 0, v = 0, tap = -5, seed = -1;
  let lights: ReturnType<typeof particles> = [];
  const draw: Draw = (c,w,h,dt,s) => {
    if (seed !== s.seed) lights = particles(seed = s.seed);
    t += dt*s.speed/28;
    const follow = 1-Math.exp(-dt*9);
    x += (u-x)*follow;
    y += (v-y)*follow;
    const age = t-tap;
    const scale = Math.min(w/290,h/195,.34+s.size/18);
    function oval(a:number,b:number,r:number,k:number,color:string) {
      c.beginPath();
      c.ellipse(a,b,r,k,0,0,7);
      c.fillStyle = color;
      c.fill();
    }
    c.save();
    for (let i=0; i<s.density; i++) {
      const p = lights[i], a = p.x*w+12*Math.sin(t+p.phase), b = p.y*h+14*Math.cos(t*.7+p.phase);
      c.globalAlpha = s.opacity/100*(.5+.48*Math.sin(t*2+p.phase));
      oval(a,b,3+p.depth*4,3+p.depth*4,s.color+"33");
      oval(a,b,1+p.depth,1+p.depth,s.color);
    }
    c.globalAlpha = s.opacity/100;
    c.translate(w/2,h-112*scale);
    c.scale(scale,scale);
    c.fillStyle = "#352139";
    c.fill(branch);
    oval(0,44,49,53,"#392b4c");
    oval(0,55,34,37,"#d59b75");
    for (const side of [-1,1]) {
      oval(side*40,50,12,31,"#654060");
      for (let j=-1;j<=1;j++) oval(side*20+j*7,93,4,7,"#f8aa4d");
    }
    for (let j=-2;j<=2;j++) {
      oval(j*10,55,4,6,"#fff0cd");
      if (Math.abs(j)<2) oval(j*11,70,4,6,"#ffdeae");
    }
    c.translate(x*6,2*Math.sin(t*2));
    c.rotate(x*.14+(u<0?-1:1)*.45*Math.sin(Math.min(Math.PI,age*3.3)));
    c.fillStyle = "#503654";
    c.fill(crown);
    const blink = Math.min(1,.05+Math.abs(Math.cos(t*.87))*16,.05+Math.abs(age-.16)*12);
    for (const side of [-1,1]) {
      const a = side*23;
      oval(a,1,29,33,"#b87d66");
      oval(a,4,26,28,"#ffe5bc");
      c.save();
      c.translate(a,2);
      c.scale(1,blink);
      oval(0,0,20,21,"#271c39");
      oval(0,0,17,18,s.color);
      c.translate(x*5,y*5);
      oval(0,0,11,12,"#180f29");
      oval(-4,-5,4,4,"white");
      oval(4,4,1.8,1.8,"#ffeacd");
      c.restore();
    }
    c.fillStyle = "#ee802c";
    c.beginPath();
    c.moveTo(-8,13); c.lineTo(0,27); c.lineTo(8,13);
    c.quadraticCurveTo(0,6,-8,13); c.fill();
    c.restore();
  };
  draw.pointer = (a,b) => { u = 2*a-1; v = 2*b-1; };
  draw.burst = (a,b) => { draw.pointer!(a,b); tap=t; };
  return draw;
}
