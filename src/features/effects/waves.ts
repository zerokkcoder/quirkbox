import type { Draw } from "./runtime.ts";

export function waves(): Draw {
  let t = 0;
  return (c, w, h, dt, s) => {
    t += dt * s.speed / 32;
    c.save();
    const layers = Math.min(7, Math.ceil(s.density / 14));
    for (let i = 0; i < layers; i++) {
      const depth = (i + 1) / layers, phase = s.seed + i * 1.7;
      const a = Math.min(h * 0.15, s.size * 1.9);
      const base = h - a * (1.15 + (1 - depth) * 2.3);
      const water = c.createLinearGradient(0, base - a, 0, h);
      water.addColorStop(0, "#c8fbff");
      water.addColorStop(0.38, s.color);
      water.addColorStop(1, "#102b65");
      c.beginPath();
      c.moveTo(-2, h + 2);
      for (let x = -2; x <= w + 6; x += 4) {
        const u = x / w * 6.28;
        const swell = Math.sin(u * (1 + depth) + t * (0.6 + depth) + phase);
        const chop = Math.sin(u * 3.2 - t + phase) + 0.24 * Math.sin(u * 6 + t * 1.8);
        c.lineTo(x, base + a * (0.64 * swell + 0.25 * chop));
      }
      c.lineTo(w + 8, h + 2);
      c.globalAlpha = s.opacity / 100 * (0.3 + 0.7 * depth);
      c.fillStyle = water;
      c.fill();
      c.strokeStyle = "#d2fcffbc";
      c.lineWidth = 1.25;
      c.stroke();
    }
    c.restore();
  };
}
