import type { Draw } from "./runtime.ts";
import { particles } from "./particles.ts";

export function mouseHouse(): Draw {
  const cap = new Path2D("M-85 -68 C-98 -90 -51 -144 -7 -146 Q45 -152 85 -86 C102 -54 46 -78 11 -71 Q-70 -54 -85 -68");
  const door = new Path2D("M-25 0 L-25 -23 A25 25 0 0 1 25 -23 L25 0Z");
  const cheese = new Path2D("M-13 0 L-13 -12 L11 -18 L14 0Z");
  let t=0, tap=-5, target=1, seed=-1;
  let lights: ReturnType<typeof particles>=[];
  const draw: Draw = (c,w,h,dt,s) => {
    if (seed!==s.seed) lights=particles(seed=s.seed);
    t+=dt*s.speed/29;
    const age=t-tap, k=Math.min(w/350,h/185,.34+s.size/16);
    const side=target<0?-1:1;
    const distance=side*Math.max(94,Math.abs(target)*(w/(2*k)-52));
    const run=Math.min(1,age/.85,Math.max(0,(2.05-age)/.85));
    const carrying=age>=.85 && age<2.05;
    const face=carrying?-side:side;
    const x=run*distance;
    const turn=Math.max(0,Math.min(1,(age-.85)/.28));
    const bodyScale=.72+.28*run;
    function oval(a:number,b:number,r:number,d:number,color:string) {
      c.beginPath(); c.ellipse(a,b,r,d,0,0,7); c.fillStyle=color; c.fill();
    }
    c.save();
    for(let i=0;i<s.density;i++) {
      const f=lights[i], a=w*f.x+16*Math.sin(t+f.phase), b=h*f.y+13*Math.cos(t*.8+f.phase);
      c.globalAlpha=s.opacity/100*(.5+.5*Math.sin(t*2+f.phase));
      oval(a,b,6,6,"#ffe26542"); oval(a,b,1.8,1.8,"#fff991");
    }
    c.globalAlpha=s.opacity/100;
    c.translate(w/2,h-14*k); c.scale(k,k);
    oval(0,0,103,13,"#416143");
    oval(0,-3,93,10,"#87ad50");
    c.beginPath(); c.roundRect(-60,-93,120,93,18); c.fillStyle="#ffdc9b"; c.fill();
    c.fillStyle="#884937"; c.fill(door);
    c.save(); c.scale(.84,.91); c.fillStyle="#42223a"; c.fill(door); c.restore();
    for(const a of [-41,41]) {
      oval(a,-37,14,15,"#b46438");
      oval(a,-37,11,12,"#fff89e");
      c.fillStyle="#d98145"; c.fillRect(a-1.5,-50,3,26); c.fillRect(a-12,-38,24,3);
    }
    c.save(); c.translate(0,2*Math.sin(t*1.6));
    c.fillStyle=s.color; c.fill(cap);
    oval(-54,-93,12,9,"#fff4d3"); oval(-18,-126,14,10,"#fff4d3");
    oval(8,-95,15,13,"#fff4d3"); oval(45,-112,10,8,"#fff4d3");
    oval(63,-89,6,5,"#fff4d3");
    c.restore();
    oval(x,1,25,4,"#34243e50");
    c.save(); c.translate(x,0); c.scale(face*bodyScale,bodyScale);
    const step=Math.sin(t*22)*Math.min(1,run*6);
    c.strokeStyle="#fa9d9e"; c.lineWidth=3;
    c.beginPath(); c.moveTo(-12,-10); c.quadraticCurveTo(-32,0,-38,-16+step*3); c.stroke();
    for(const a of [-1,1]) oval(a*(9+step*4),-2,6,3,"#fcb2a0");
    c.translate(0,-Math.abs(step)*4+Math.sin(t*3));
    oval(-3,-15,20,14,"#89627a");
    oval(10,-20,16,14,"#b68991");
    oval(0,-32,11,11,"#a37483"); oval(0,-32,7,7,"#ffc0b2");
    oval(16,-22,3.8,4.5,"#211633"); oval(17,-24,1.4,1.4,"white");
    oval(26,-15,4,3,"#472438");
    c.restore();
    if(age<2.05) {
      const shrink=Math.min(1,run*4+.04);
      c.translate(carrying?x+side*32*(1-turn):distance+side*32,
        -turn*(42+Math.abs(step)*4)*bodyScale-12*Math.sin(turn*Math.PI));
      if (carrying) c.scale(shrink,shrink);
      c.fillStyle="#ffbd36"; c.fill(cheese);
      oval(6,-11,3,3,"#db7532"); oval(-5,-5,2.5,2.5,"#db7532");
    }
    c.restore();
  };
  draw.burst=a=>{ if(t-tap>=2.05) { target=2*a-1; tap=t; } };
  return draw;
}
