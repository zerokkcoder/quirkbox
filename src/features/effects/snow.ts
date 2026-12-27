import { particles } from "./particles.ts";
import type { Draw } from "./runtime.ts";

export function snowfall(): Draw {
  let seed = -1, time = 0;
  let tint = "", soft: HTMLCanvasElement;
  let flakes: ReturnType<typeof particles> = [];
  return (ctx, width, height, dt, settings) => {
    if (settings.color !== tint) {
      tint = settings.color;
      soft = document.createElement("canvas");
      soft.width = soft.height = 96;
      const brush = soft.getContext("2d")!;
      const falloff = brush.createRadialGradient(48, 48, 0, 48, 48, 48);
      falloff.addColorStop(0, tint);
      falloff.addColorStop(0.36, tint + "cc");
      falloff.addColorStop(1, tint + "00");
      brush.fillStyle = falloff;
      brush.fillRect(0, 0, 96, 96);
    }
    if (settings.seed !== seed) {
      seed = settings.seed;
      time = 0;
      flakes = particles(seed);
    }
    time += dt;
    const wind = 0.12 + 0.28 * Math.sin(time * 0.62) + 0.11 * Math.sin(time * 1.81);
    const count = Math.min(settings.density, flakes.length);
    for (let i = 0; i < count; i++) {
      const f = flakes[i];
      const radius = settings.size * f.depth * 0.65;
      const step = settings.speed * dt * (0.6 + f.depth * 1.6);
      if (step) {
        f.phase += step * 0.035;
        f.x = (f.x + 1 + step * (wind + 0.42 * Math.sin(f.phase)) / (width + 2 * radius)) % 1;
        f.y = (f.y + step * (1 + 0.15 * Math.cos(f.phase)) / (height + 2 * radius)) % 1;
      }
      const x = f.x * (width + 2 * radius) - radius, y = f.y * (height + 2 * radius) - radius;
      ctx.globalAlpha = settings.opacity / 100 * (0.38 + 0.6 * f.depth) * (0.89 + 0.11 * Math.sin(f.phase * 2));
      if (radius > 1.5) {
        const r = radius * 1.6;
        ctx.drawImage(soft, x - r, y - r, r * 2, r * 2);
        continue;
      }
      ctx.fillStyle = tint;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, 2 * Math.PI);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  };
}
