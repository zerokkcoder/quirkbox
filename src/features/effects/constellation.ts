import { particles } from "./particles.ts";
import type { Draw } from "./runtime.ts";

export function constellation(): Draw {
  let points: ReturnType<typeof particles> = [];
  let seed = -1, t = 0, x = 0, y = 0, pulse = 0;
  const draw: Draw = (c, w, h, dt, s) => {
    if (seed !== s.seed) { points = particles(seed = s.seed); t = 0; }
    t += dt * s.speed / 36;
    pulse = Math.max(0, pulse - dt * 0.4);
    const nodes = points.slice(0, s.density).map(p => ({
      x: w * p.x + Math.cos(p.phase + t * p.depth) * 24,
      y: h * p.y + Math.sin(p.phase + t * 0.47) * 28,
      radius: s.size * p.depth * 0.6,
    }));
    if (pulse) nodes.push({ x: x*w, y: y*h, radius: pulse*s.size });
    const reach = Math.min(240, Math.sqrt(w*h / s.density) * 1.74);
    c.save();
    c.strokeStyle = c.fillStyle = s.color;
    for (let i = 0; i < nodes.length; i++) {
      const a = nodes[i];
      for (let j = 0; j < i; j++) {
        const b = nodes[j];
        const f = 1 - ((a.x-b.x)**2 + (a.y-b.y)**2) / (reach*reach);
        if (f <= 0) continue;
        c.globalAlpha = f * s.opacity / 100 * (pulse && i === s.density ? pulse : 0.5);
        c.beginPath();
        c.moveTo(a.x, a.y);
        c.lineTo(b.x, b.y);
        c.stroke();
      }
      c.globalAlpha = s.opacity / 100;
      c.beginPath();
      c.arc(a.x, a.y, a.radius, 0, 2*Math.PI);
      c.fill();
      c.globalAlpha *= 0.14;
      c.beginPath();
      c.arc(a.x, a.y, a.radius * 3, 0, 2*Math.PI);
      c.fill();
    }
    c.restore();
  };
  draw.pointer = (u, v) => { x = u; y = v; pulse = 1; };
  return draw;
}
