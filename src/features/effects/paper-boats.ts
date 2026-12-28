import type { Draw } from "./runtime.ts";
import { particles } from "./particles.ts";

export function paperBoats(): Draw {
  let t = 0, seed = -1;
  let boats: ReturnType<typeof particles> = [];
  const launches: { x: number; start: number }[] = [];
  const hull = new Path2D("M-1 -.34 L-.58 .18 L.58 .18 L1 -.34 L0 -.12Z");
  const sail = new Path2D("M-.58 -.16 L0 -.89 L.58 -.16Z");
  const crease = new Path2D("M0 -.89 L.58 -.16 L0 -.12Z M0 -.12 L1 -.34 L.58 .18Z");
  const draw: Draw = (c,w,h,dt,s) => {
    if (seed !== s.seed) boats = particles(seed = s.seed);
    t += dt*s.speed/28;
    const depth = Math.min(h*.24,36+s.size*2);
    const water = (x: number, layer: number) => h-depth*(.9-layer*.22)
      + depth*(.07*Math.sin(x*.022+t*1.8+layer)+.05*Math.sin(x*.043-t*1.3+layer));
    function boat(x: number, layer: number, scale: number, age: number) {
      const y = water(x,layer);
      const r = Math.min(w*.11,10+s.size*1.55)*scale;
      c.save();
      c.translate(x,y);
      if (age < 1) {
        c.strokeStyle = "#ffffffaa";
        c.beginPath();
        c.ellipse(0,0,age*r*1.7,age*r*.25,0,0,7);
        c.stroke();
        c.scale(.25+age*.75,.25+age*.75);
      }
      c.rotate(Math.atan((water(x+5,layer)-water(x-5,layer))/10)*.65);
      c.scale(r,r);
      c.fillStyle = "#ffffff42";
      c.beginPath();
      c.ellipse(0,.19,.93,.075,0,0,7);
      c.fill();
      c.fillStyle = "#fff9e6";
      c.fill(sail);
      c.fillStyle = "#ffd8a2";
      c.fill(hull);
      c.fillStyle = "#b65d414d";
      c.fill(crease);
      c.restore();
    }
    c.save();
    c.globalAlpha = s.opacity/100;
    const count = Math.ceil(s.density/14);
    for (let l=0;l<3;l++) {
      c.beginPath();
      for (let x=0;x<w+6;x+=6) c.lineTo(x,water(x,l));
      c.lineTo(w+6,h+4);
      c.lineTo(-2,h+4);
      c.fillStyle = s.color+"a9";
      c.fill();
      c.strokeStyle = "#ffffff88";
      c.stroke();
      if (l === 2) break;
      for (let i=l;i<count;i+=2) {
        const p = boats[i];
        const x = ((i+.5)/count*(w+130)+t*(12+p.depth*16))%(w+130)-65;
        boat(x,l,.64+.36*p.depth,2);
      }
      if (l === 1) for (const b of launches) boat(b.x*w+(t-b.start)*30,l,1,t-b.start);
    }
    c.restore();
  };
  draw.burst = (x,y) => {
    if (y < .72) return;
    if (launches.length >= 8) launches.shift();
    launches.push({ x,start:t });
  };
  return draw;
}
