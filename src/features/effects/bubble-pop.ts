import { particles } from "./particles.ts";
import type { Draw } from "./runtime.ts";

export function bubblePop(): Draw {
  let t = 0, seed = -1;
  let bubbles: (ReturnType<typeof particles>[number] & { popped: number; cx: number; cy: number })[] = [];
  let point: {x: number; y: number} | undefined;
  const draw: Draw = (c,w,h,dt,s) => {
    if (seed !== s.seed) {
      t = 0;
      bubbles = particles(seed = s.seed).map(p => ({ ...p, popped: -10, cx: 0, cy: 0 }));
    }
    t += dt * s.speed / 40;
    c.save();
    c.globalAlpha = s.opacity / 100;
    for (const p of bubbles.slice(0,s.density)) {
      const r = s.size * (0.34 + p.depth);
      const x = p.x*w + 17*Math.sin(t+p.phase);
      const y = h+50-(p.y*(h+100)+t*(14+35*p.depth))%(h+100);
      if (point && t-p.popped > 1 && (x-point.x*w)**2+(y-point.y*h)**2 < r*r) {
        p.popped = t;
        p.cx = x;
        p.cy = y;
        p.y = (1-t*(14+35*p.depth)/(h+100)%1)%1;
      }
      const age = (t-p.popped)*2;
      if (age < 1) {
        c.fillStyle = s.color;
        for (let i=0; i<10; i++) {
          const a = p.phase+i*0.628;
          const d = r*(1+age*(1.6+Math.sin(i)));
          c.beginPath();
          c.arc(p.cx+Math.sin(a)*d, p.cy+Math.cos(a)*d+age*age*30, 2*(1-age), 0, Math.PI*2);
          c.fill();
        }
        continue;
      }
      const film = c.createRadialGradient(x,y,0,x,y,r);
      film.addColorStop(0.44, s.color+"08");
      film.addColorStop(0.86, s.color+"36");
      film.addColorStop(1, "#ffe6fc9e");
      const rim = c.createLinearGradient(x-r,y-r,x+r,y+r);
      rim.addColorStop(0,"#fff");
      rim.addColorStop(0.35,s.color);
      rim.addColorStop(0.78,"#ff9ede");
      rim.addColorStop(1,"#fff49d");
      c.beginPath();
      c.arc(x,y,r,0,2*Math.PI);
      c.fillStyle = film;
      c.fill();
      c.strokeStyle = rim;
      c.lineWidth = Math.max(0.8,r*0.04);
      c.stroke();
      c.strokeStyle = "#ffffffeb";
      c.lineWidth = r*0.09;
      c.lineCap = "round";
      c.beginPath();
      c.arc(x,y,r*0.77,3.7,4.45);
      c.stroke();
    }
    c.restore();
    point = undefined;
  };
  draw.pointer = (x,y) => { point = {x,y}; };
  return draw;
}
