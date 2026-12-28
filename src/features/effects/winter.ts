import type { Draw } from "./runtime";
import { particles } from "./particles.ts";

export function winter(): Draw {
  let seed = -1, t = 0;
  let flakes: ReturnType<typeof particles> = [];
  const bank = new Float32Array(161).fill(1);
  let brush = -1;
  const draw: Draw = (c,w,h,dt,s) => {
    if (seed !== s.seed) flakes = particles(seed = s.seed);
    t += dt * s.speed / 35;
    const depth = Math.min(h * .24, s.size * 3);
    c.save();
    for (let i = 0; i < bank.length; i++) {
      const d = Math.abs(i / 160 - brush) * w / depth;
      bank[i] = Math.min(1, bank[i] + dt * s.density / 650, .06 + d*d);
    }
    brush = -1;
    for (let layer = 0; layer < 3; layer++) {
      c.beginPath();
      c.moveTo(0,h);
      for (let i = 0; i <= 160; i++) {
        const height = .97 - layer * .26 + .15*Math.sin(i*.09+layer+seed) + .055*Math.cos(i*.23-layer);
        c.lineTo(i*w/160,h-depth*height*bank[i]);
      }
      c.lineTo(w,h);
      c.globalAlpha = s.opacity/100;
      const snow = c.createLinearGradient(0,h-depth,0,h);
      snow.addColorStop(0,"#ffffff");
      snow.addColorStop(1,s.color);
      c.fillStyle = snow;
      c.fill();
      c.strokeStyle = "#ffffffb0";
      c.stroke();
    }
    for (const f of flakes.slice(0,s.density)) {
      const x = (f.x*w+Math.sin(f.phase+t)*24+t*8+30)%(w+60)-30;
      const y = (f.y*h + t*(18+f.depth*64))%(h+12)-6;
      const radius = (.5 + s.size*.19)*f.depth;
      c.globalAlpha = s.opacity/100*(.3+.7*f.depth);
      c.fillStyle = s.color;
      c.beginPath();
      c.arc(x,y,radius,0,7);
      c.fill();
    }
    c.restore();
  };
  draw.pointer = (x,y) => { if (y > .68) brush = x; };
  return draw;
}
