import { particles } from "./particles.ts";
import type { Draw } from "./runtime.ts";

export function shootingStars(): Draw {
  let stars: ReturnType<typeof particles> = [];
  let seed = -1, t = 0, age = 10, x = 0, y = 0;
  const draw: Draw = (c, w, h, dt, s) => {
    if (seed !== s.seed) { stars = particles(seed = s.seed); t = 0; }
    t += dt * s.speed / 40;
    age += dt * s.speed / 40;
    c.save();
    c.globalCompositeOperation = "lighter";
    c.fillStyle = s.color;
    for (const p of stars.slice(0, s.density)) {
      const light = (1 + Math.sin(t * (1 + p.depth) + p.phase)) / 2;
      const r = (0.13 + 0.22 * light) * s.size * p.depth;
      c.globalAlpha = (0.35 + 0.65 * light) * s.opacity / 100;
      c.beginPath();
      c.arc(w * p.x, h * p.y, r, 0, 2 * Math.PI);
      c.fill();
      if (r > 1.15) {
        c.fillRect(p.x * w - r * 3, p.y * h - 0.4, r * 6, 0.8);
        c.fillRect(p.x * w - 0.4, p.y * h - r * 3, 0.8, r * 6);
      }
    }
    function trail(u: number, v: number, a: number, angle: number) {
      if (a > 1) return;
      const len = Math.min(w * 0.45, h * 0.78);
      c.save();
      c.translate(u * w, v * h);
      c.rotate(angle);
      c.translate((a - 0.28) * len * 2, 0);
      c.globalAlpha = Math.sin(Math.PI * a) * s.opacity / 100;
      const tail = c.createLinearGradient(-len, 0, 0, 0);
      tail.addColorStop(0, s.color + "00");
      tail.addColorStop(0.75, s.color);
      tail.addColorStop(1, "#ffffff");
      c.fillStyle = tail;
      c.beginPath();
      c.moveTo(-len, 0);
      c.lineTo(0, s.size * 0.26);
      c.lineTo(0, -s.size * 0.26);
      c.fill();
      c.fillStyle = "#fff";
      c.shadowBlur = 12;
      c.shadowColor = s.color;
      c.beginPath();
      c.arc(0, 0, s.size * 0.56, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }
    for (let i = 0; i < Math.ceil(s.density / 27); i++) {
      const cycle = t + i * 1.48 + 0.38;
      const p = stars[(Math.floor(cycle / 5.7) + i * 7) % stars.length];
      trail(0.35 + p.x * 0.54, 0.08 + p.y * 0.46, cycle % 5.7, 2.48 + p.depth * 0.32);
    }
    trail(x, y, age, 2.65);
    c.restore();
  };
  draw.burst = (u, v) => { x = u; y = v; age = 0; };
  return draw;
}
