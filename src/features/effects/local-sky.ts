import { particles } from "./particles.ts";
import type { Draw } from "./runtime.ts";

export function localSky(): Draw {
  let seed = -1, t = 0;
  let points: ReturnType<typeof particles> = [];
  return (c, w, h, dt, s) => {
    if (seed !== s.seed) { points = particles(seed = s.seed); t = 0; }
    t += dt * s.speed / 40;
    const now = new Date();
    const hours = now.getHours() + now.getMinutes() / 60;
    const elevation = -Math.cos(hours * Math.PI / 12);
    const twilight = Math.exp(-(elevation ** 2) * 10);
    const daylight = Math.max(0, Math.min(1, 0.5 + 2 * elevation));
    c.save();
    function sky(top: string, low: string, alpha: number) {
      const g = c.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, top);
      g.addColorStop(1, low);
      c.fillStyle = g;
      c.globalAlpha = alpha;
      c.fillRect(0, 0, w, h);
    }
    sky("#08112d", "#493d78", 1);
    sky("#2372c6", "#bff6ff", daylight);
    sky("#503c89", "#ff9580", twilight);
    const x = w * (0.1 + ((hours + 6) % 12) / 15);
    const y = h * (0.65 - 0.40 * Math.abs(elevation));
    const r = Math.min(w, h) * (0.035 + s.size / 340);
    const glow = c.createRadialGradient(x, y, r, x, y, r * 5);
    glow.addColorStop(0, s.color + "ab");
    glow.addColorStop(1, s.color + "00");
    c.globalAlpha = 1;
    c.fillStyle = glow;
    c.fillRect(0, 0, w, h);
    c.fillStyle = s.color;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
    for (const p of points.slice(0, s.density)) {
      c.globalAlpha = (1-daylight) * p.depth * (0.7 + 0.3 * Math.sin(t+p.phase));
      c.fillRect(p.x*w, p.y*h, 2*p.depth, 2*p.depth);
      if (p.depth < 0.68) continue;
      const u = (p.x * (w + h) + t * 10 * p.depth) % (w + h) - h/2;
      c.globalAlpha = 0.05 + daylight * 0.11;
      c.beginPath();
      c.ellipse(u, p.y*h, p.depth*h*0.45, h*0.015, -0.05, 0, 2*Math.PI);
      c.fill();
    }
    c.globalCompositeOperation = "destination-in";
    const fade = c.createLinearGradient(0, 0, 0, h);
    fade.addColorStop(0.53, "#fff");
    fade.addColorStop(1, "#fff0");
    c.fillStyle = fade;
    c.globalAlpha = s.opacity / 100;
    c.fillRect(0, 0, w, h);
    c.restore();
  };
}
