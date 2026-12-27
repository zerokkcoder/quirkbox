import { particles } from "./particles.ts";
import type { Draw } from "./runtime.ts";

type Drop = { x: number; y: number; mass: number; speed: number; phase: number; delay: number };

function bead(tint: string) {
  const stamp = document.createElement("canvas");
  stamp.width = stamp.height = 128;
  const ctx = stamp.getContext("2d")!;
  ctx.translate(64, 64);
  ctx.scale(58, 58);
  const glass = ctx.createRadialGradient(0.08, 0.31, 0, 0, 0, 1);
  glass.addColorStop(0, tint + "af");
  glass.addColorStop(0.39, tint + "25");
  glass.addColorStop(0.69, "#13233266");
  glass.addColorStop(0.9, "#020914b5");
  glass.addColorStop(1, tint + "58");
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.moveTo(0, -1.03);
  ctx.bezierCurveTo(1.17, -0.96, 1.55, 0.92, 0.04, 1);
  ctx.bezierCurveTo(-1.46, 1.01, -1.08, -0.94, 0, -1.03);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.ellipse(-0.35, -0.61, 0.26, 0.106, -0.53, 0, 2 * Math.PI);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(-0.64, -0.28, 0.063, 0.086, 0, 0, 2 * Math.PI);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, 0.04, 0.83, 0.65, 1.89);
  ctx.lineWidth = 0.085;
  ctx.strokeStyle = tint;
  ctx.stroke();
  return stamp;
}

export function glassRain(): Draw {
  let seed = -1;
  let drops: Drop[] = [];
  let mist: ReturnType<typeof particles> = [];
  let tint = "", stamp: HTMLCanvasElement;
  return (ctx, w, h, dt, settings) => {
    if (tint !== settings.color) {
      tint = settings.color;
      stamp = bead(tint);
    }
    if (settings.seed !== seed) {
      seed = settings.seed;
      mist = particles(seed + 347);
      drops = particles(seed).map(p => ({
        x: p.x, y: p.y, mass: p.depth ** 2, speed: 0, phase: p.phase, delay: 0,
      }));
    }
    const count = Math.min(settings.density, drops.length);
    const step = dt * settings.speed / 12;
    const unit = settings.size * 0.74;
    ctx.save();
    ctx.globalAlpha = settings.opacity / 135;
    for (let i = 0; i < Math.min(mist.length, count * 3); i++) {
      const p = mist[i];
      const r = unit * p.depth * 0.32;
      ctx.drawImage(stamp, p.x * w - r, p.y * h - r, 2 * r, 2 * r);
    }
    for (let i = 0; i < count; i++) {
      const d = drops[i];
      if (step) {
        d.delay = Math.max(0, d.delay - step);
        if (d.delay) continue;
        d.phase += step * (0.8 + d.mass);
        d.mass = Math.min(1.8, d.mass + step * (0.02 + i % 5 * 0.006));
        const pull = Math.max(0, d.mass - 0.46 + Math.sin(d.phase) * 0.22);
        d.speed += (pull * 155 - d.speed) * (1 - Math.exp(-step * 4));
        d.y += d.speed * step / h;
        d.x += Math.sin(d.phase * 2.7) * d.speed * step * 0.07 / w;
        if (d.y * h > h + unit * 6 || d.x < 0 || d.x > 1) {
          d.x = (d.x + 1.618) % 1;
          d.y = -unit / h;
          d.speed = 0;
          d.mass = 0.31 + 0.27 * Math.cos(d.phase);
        }
        if (d.speed > 3) {
          for (let j = 0; j < count; j++) {
            const other = drops[j];
            if (j === i || other.delay || other.mass > d.mass) continue;
            const dx = (d.x - other.x) * w, dy = (d.y - other.y) * h;
            if (dx * dx + dy * dy > unit * unit * (d.mass + other.mass)) continue;
            d.x = (d.x * d.mass + other.x * other.mass) / (d.mass + other.mass);
            d.mass = Math.min(1.8, d.mass + other.mass);
            other.delay = 1 + other.mass * 4;
            other.mass = 0.02;
            other.x = (other.x + 0.382) % 1;
            other.speed = 0;
          }
        }
      }
      if (d.delay) continue;
      const r = unit * Math.sqrt(d.mass), x = d.x * w, y = d.y * h;
      const glide = Math.min(1, d.speed / 85);
      if (glide > 0.07) {
        const length = glide * r * 5;
        const film = ctx.createLinearGradient(x, y - length, x, y);
        film.addColorStop(0, settings.color + "00");
        film.addColorStop(1, settings.color + "68");
        ctx.globalAlpha = settings.opacity / 100;
        ctx.strokeStyle = film;
        ctx.lineWidth = r * 0.89;
        ctx.beginPath();
        ctx.moveTo(x + Math.sin(d.phase) * r * 0.42, y - length);
        ctx.quadraticCurveTo(x - r * 0.31, y - length * 0.4, x, y);
        ctx.stroke();
      }
      ctx.globalAlpha = settings.opacity / 100;
      const rx = r * (1.1 - glide * 0.12);
      const ry = r * (1.1 + glide * 0.54 + Math.sin(d.phase) * 0.04);
      ctx.drawImage(stamp, x - rx, y - ry, rx * 2, ry * 2);
    }
    ctx.restore();
  };
}
