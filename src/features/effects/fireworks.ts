import { particles } from "./particles.ts";
import type { Draw } from "./runtime.ts";

type Shell = { x: number; y: number; age: number; index: number };

export function fireworks(): Draw {
  let seed = -1, serial = 0, countdown = 0;
  let sparks: ReturnType<typeof particles> = [];
  let shells: Shell[] = [];
  function launch(x: number, y: number, age: number) {
    if (shells.length < 5) shells.push({ x, y, age, index: serial++ });
  }
  const draw: Draw = (ctx, w, h, dt, settings) => {
    if (seed !== settings.seed) {
      seed = settings.seed;
      sparks = particles(seed);
      shells = [];
      serial = 0;
      launch(0.42, 0.36, 0.4);
      launch(0.72, 0.42, 0.59);
      countdown = 0.24;
    }
    const step = dt * settings.speed / 58;
    countdown -= step;
    shells = shells.filter(shell => shell.age < 2);
    if (countdown <= 0) {
      const p = sparks[serial % sparks.length];
      launch(0.18 + p.x * 0.64, 0.23 + p.y * 0.33, -0.68);
      countdown = 0.8 + p.depth * 0.76;
    }
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.lineCap = "round";
    const opacity = settings.opacity / 100;
    const unit = Math.sqrt(settings.size / 3);
    for (const shell of shells) {
      shell.age += step;
      const { age, index } = shell;
      const x = shell.x * w, y = shell.y * h;
      const color = index % 3 === 1 ? "#8ecfff" : settings.color;
      if (age < 0) {
        for (let i = 0; i < 18; i++) {
          const a = -age + i * 0.009;
          ctx.fillStyle = i ? color : "#fff9df";
          ctx.globalAlpha = opacity * (1 - i / 18) ** 2;
          ctx.beginPath();
          ctx.arc(x + a * 17 + Math.sin(i * 7) * i * 0.09, y + (h - y) * (a * a * 1.6 + a * 0.38), unit * (1.5 - i / 16), 0, Math.PI * 2);
          ctx.fill();
        }
        continue;
      }
      const radius = Math.min(w, h) * (0.33 + sparks[index % sparks.length].x * 0.12);
      const glow = ctx.createRadialGradient(x, y, 0, x, y, radius * 0.84);
      glow.addColorStop(0, color);
      glow.addColorStop(1, color + "00");
      ctx.globalAlpha = opacity * 0.54 * Math.exp(-age * 3.4);
      ctx.fillStyle = glow;
      ctx.fillRect(x - radius, y - radius, 2 * radius, 2 * radius);
      for (let i = 0; i < Math.min(settings.density, sparks.length); i++) {
        const p = sparks[i];
        const life = 0.96 + p.y;
        if (age >= life) continue;
        const angle = i * 2.39996 + index * 1.7 + p.x * 0.15;
        const reach = radius * (0.61 + p.depth * 0.51) * Math.sqrt(1 - (p.y - 0.5) ** 2 * 3.85);
        const dx = Math.cos(angle) * reach, dy = Math.sin(angle) * reach;
        const fade = opacity * (1 - (age / life) ** 2) * (0.84 + 0.16 * Math.sin(age * 33 + p.phase));
        ctx.strokeStyle = i % 5 ? color : "#fff1cb";
        ctx.beginPath();
        for (let j = 0; j <= 4; j++) {
          const t = Math.max(0, age - (4 - j) * (0.036 + p.x * 0.05));
          const travel = 1 - Math.exp(-t * 3.4);
          const px = x + dx * travel + t * t * 4;
          const py = y + dy * travel + t * t * radius * 0.26;
          if (j) {
            ctx.lineTo(px, py);
            ctx.lineWidth = unit * (0.28 + j * 0.22);
            ctx.globalAlpha = fade * j * 0.19;
            ctx.stroke();
            ctx.beginPath();
          }
          ctx.moveTo(px, py);
          if (j === 4) {
            ctx.globalAlpha = fade * 0.18;
            ctx.fillStyle = color;
            ctx.beginPath();
            ctx.arc(px, py, unit * (2.8 + p.depth), 0, Math.PI * 2);
            ctx.fill();
            ctx.globalAlpha = fade;
            ctx.fillStyle = "#fff9dd";
            ctx.fillRect(px - unit * 0.7, py - unit * 0.7, unit * 1.4, unit * 1.4);
          }
        }
      }
    }
    ctx.restore();
  };
  draw.burst = (x, y) => launch(x, y, 0);
  return draw;
}
