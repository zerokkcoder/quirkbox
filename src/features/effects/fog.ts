import { particles } from "./particles.ts";
import type { Draw } from "./runtime.ts";

export function fog(): Draw {
  let puffs: ReturnType<typeof particles> = [];
  let seed = -1, t = 0, x = 0, y = 0, clear = 0;
  const draw: Draw = (c, w, h, dt, s) => {
    if (seed !== s.seed) { puffs = particles(seed = s.seed); t = 0; }
    t += dt * s.speed / 30;
    c.save();
    const radius = Math.max(w, h) * (0.1 + s.size / 75);
    for (const p of puffs.slice(0, s.density)) {
      const width = w + radius * 2;
      const cx = (p.x * width + t * (9 + 23 * p.depth)) % width - radius;
      const cy = h * (0.24 + p.y * 0.76 + Math.sin(t * 0.26 + p.phase) * 0.09);
      c.save();
      c.translate(cx, cy);
      c.rotate(Math.sin(p.phase + t * 0.16) * 0.19);
      c.scale(radius, radius * (0.15 + p.depth * 0.52));
      const fog = c.createRadialGradient(0, 0, 0, 0, 0, 1);
      fog.addColorStop(0, s.color);
      fog.addColorStop(0.54, s.color + "77");
      fog.addColorStop(1, s.color + "00");
      c.fillStyle = fog;
      c.globalAlpha = s.opacity / 100 * (0.11 + 0.22 * p.depth);
      c.fillRect(-1, -1, 2, 2);
      c.restore();
    }
    if (clear > 0) {
      const r = Math.min(w, h) * 0.54;
      const hole = c.createRadialGradient(x * w, y * h, 0, x * w, y * h, r);
      hole.addColorStop(0.25, "#000");
      hole.addColorStop(1, "#0000");
      c.globalCompositeOperation = "destination-out";
      c.globalAlpha = Math.min(1, clear);
      c.fillStyle = hole;
      c.fillRect(x * w - r, y * h - r, r * 2, r * 2);
      clear -= dt * 0.52;
    }
    c.restore();
  };
  draw.pointer = (u, v) => { x = u; y = v; clear = 1.25; };
  return draw;
}
