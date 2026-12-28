import { lightTrail, particles } from "./particles.ts";
import type { Draw } from "./runtime.ts";

export function sparkler(): Draw {
  const trail = lightTrail();
  let seed = -1, sparks: ReturnType<typeof particles> = [];
  const draw: Draw = (c, w, h, dt, s) => {
    if (seed !== s.seed) sparks = particles(seed = s.seed);
    const { points, time, flash } = trail.step(dt * s.speed / 34);
    c.save();
    c.lineCap = "round";
    c.globalCompositeOperation = "lighter";
    for (let i = 1; i < points.length; i++) {
      const a = points[i-1], b = points[i];
      if (b.time-a.time > .16) continue;
      c.beginPath();
      c.moveTo(a.x*w, a.y*h);
      c.lineTo(b.x*w, b.y*h);
      const fade = (1 - (time-b.time)/1.5) ** 2;
      c.strokeStyle = s.color;
      c.lineWidth = s.size * .56;
      c.globalAlpha = fade * s.opacity / 800;
      c.stroke();
      c.lineWidth = 1 + s.size * .08;
      c.globalAlpha = fade * s.opacity / 100;
      c.stroke();
    }
    function shower(x: number, y: number, age: number, burst: boolean) {
      if (age >= .85) return;
      c.save();
      c.translate(x*w, y*h);
      const r = 3 + s.size*2;
      const glow = c.createRadialGradient(0,0,0,0,0,r);
      glow.addColorStop(0,"white");
      glow.addColorStop(.16,s.color+"dc");
      glow.addColorStop(1,s.color+"00");
      c.globalAlpha = s.opacity/100 * Math.max(0,1-age*3);
      c.fillStyle = glow;
      c.fillRect(-r,-r,2*r,2*r);
      for (let i=0; i<s.density; i++) {
        const p = sparks[i];
        const u = burst ? age/.85 : (p.x+time*2.4)%1;
        const angle = p.phase + (burst ? 0 : Math.floor(p.x+time*2.4)*2.4);
        const d = (burst ? 12 : 6)*s.size*p.depth*u*(1.6-u*.6);
        const x = Math.cos(angle)*d, y = Math.sin(angle)*d;
        c.strokeStyle = i%4 ? s.color : "#fffbe2";
        c.globalAlpha = s.opacity/100 * (1-u) * (burst ? 1 : Math.max(0,1-age*4));
        c.lineWidth = .6 + p.y*1.6;
        c.beginPath();
        c.moveTo(x*.82,y*.82+u*u*35);
        c.lineTo(x,y+u*u*43);
        c.stroke();
      }
      c.restore();
    }
    const tip = points.at(-1);
    if (tip) shower(tip.x,tip.y,time-tip.time,false);
    shower(flash.x,flash.y,time-flash.time,true);
    c.restore();
  };
  draw.pointer = trail.pointer;
  draw.burst = trail.burst;
  return draw;
}
