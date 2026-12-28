import { particles } from "./particles.ts";
import type { Draw } from "./runtime.ts";

export function aurora(): Draw {
  let t = 0, seed = -1, aim = 0.5, x = aim, flare = 0;
  let stars: ReturnType<typeof particles> = [];
  const draw: Draw = (c, w, h, dt, s) => {
    if (seed !== s.seed) { stars = particles(seed = s.seed); t = 0; }
    t += dt * s.speed / 32;
    x += (aim - x) * (1 - Math.exp(-dt * 4));
    flare *= Math.exp(-dt * 1.8);
    c.save();
    c.globalCompositeOperation = "lighter";
    for (const p of stars.slice(0, s.density)) {
      c.globalAlpha = s.opacity / 130 * p.depth * (0.7 + 0.3 * Math.sin(t + p.phase));
      c.fillStyle = "#effaff";
      c.fillRect(w * p.x, h * p.y, 1.7 * p.depth, 1.7 * p.depth);
    }
    const step = Math.max(1, w / (120 + s.density * 4));
    for (let layer = 0; layer < 3; layer++) {
      const phase = stars[layer].phase;
      const height = h * (0.22 + s.size / 52 + layer * 0.08);
      const light = c.createLinearGradient(0, -height, 0, height * 0.08);
      const color = [s.color, "#588bff", "#ac70ff"][layer];
      light.addColorStop(0, color + "00");
      light.addColorStop(0.52, color + "39");
      light.addColorStop(0.87, color + "ac");
      light.addColorStop(0.925, layer ? color : "#bcffea");
      light.addColorStop(1, color + "00");
      for (let i = 0; i < w; i += step) {
        const u = i / w, d = u - x;
        const fold = u * 7 + phase + Math.sin(u * 9 - t * 0.33) * 0.85 + t * 0.29;
        const y = h * (0.34 + 0.12 * Math.sin(fold) + 0.07 * Math.cos(2.1 * fold + phase) +
          0.18 * d * d + 0.06 * Math.sin(3 * u + t * 0.45) - layer * 0.048);
        const beam = 0.72 + 0.18 * Math.sin(fold * 19) + 0.1 * Math.sin(fold * 53);
        c.globalAlpha = Math.min(1, s.opacity / 100 * beam * (0.62 + flare * Math.exp(-d * d * 32)) / (1 + layer * 0.7));
        c.save();
        c.transform(1, 0, d * 0.28, 1, i, y);
        c.fillStyle = light;
        c.fillRect(0, -height, step + 0.45, height * 1.08);
        c.restore();
      }
    }
    c.restore();
  };
  draw.pointer = (u) => { aim = u; flare = 0.85; };
  return draw;
}
