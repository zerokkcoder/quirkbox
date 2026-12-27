import { ranges } from "./catalog.ts";
import type { Draw } from "./runtime.ts";

export function snowfall(): Draw {
  let seed = -1;
  let flakes: { x: number; y: number; depth: number; phase: number }[] = [];
  return (ctx, width, height, dt, settings) => {
    if (settings.seed !== seed) {
      seed = settings.seed;
      let state = seed;
      const random = () => {
        state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
        return state / 4294967296;
      };
      flakes = Array.from({ length: ranges.density[1] }, () => ({
        x: random(), y: random(), depth: 0.3 + random() ** 2 * 0.7, phase: random() * Math.PI * 2,
      }));
    }
    ctx.fillStyle = settings.color;
    const count = Math.min(settings.density, flakes.length);
    for (let i = 0; i < count; i++) {
      const f = flakes[i];
      const radius = settings.size * f.depth * 0.65;
      const step = settings.speed * dt * (0.6 + f.depth * 1.6);
      if (step) {
        f.phase += step * 0.035;
        f.x = (f.x + 1 + step * (0.16 + 0.38 * Math.sin(f.phase)) / (width + 2 * radius)) % 1;
        f.y = (f.y + step / (height + 2 * radius)) % 1;
      }
      ctx.globalAlpha = settings.opacity / 100 * (0.4 + 0.6 * f.depth);
      ctx.beginPath();
      ctx.arc(f.x * (width + 2 * radius) - radius, f.y * (height + 2 * radius) - radius, radius, 0, 2 * Math.PI);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  };
}
