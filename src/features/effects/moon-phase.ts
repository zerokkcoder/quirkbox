import { particles } from "./particles.ts";
import type { Draw } from "./runtime.ts";

// Mean synodic month from the 6 January 2000 new moon. Approximate, not an ephemeris.
export function moonPhase(now: number) {
  const cycles = (now - Date.UTC(2000, 0, 6, 18, 14)) / (29.530588853 * 86400000);
  return cycles - Math.floor(cycles);
}

export function lunarDisc(): Draw {
  let seed = -1, t = 0;
  let points: ReturnType<typeof particles> = [];
  return (c, w, h, dt, s) => {
    if (seed !== s.seed) { points = particles(seed = s.seed); t = 0; }
    t += dt * s.speed / 36;
    const phase = moonPhase(Date.now());
    const cos = Math.cos(phase * Math.PI * 2);
    const r = Math.min(w, h) * (0.055 + s.size / 120);
    c.save();
    c.translate(w * 0.5, h * 0.45);
    const halo = c.createRadialGradient(0, 0, r, 0, 0, r * 2.4);
    halo.addColorStop(0, s.color + "52");
    halo.addColorStop(1, s.color + "00");
    c.globalAlpha = (0.84 + 0.16 * Math.cos(t)) * s.opacity / 100;
    c.fillStyle = halo;
    c.fillRect(-3*r, -3*r, 6*r, 6*r);
    c.globalAlpha = s.opacity / 100;
    c.save();
    c.scale(phase < 0.5 ? 1 : -1, 1);
    c.fillStyle = "#283758";
    c.beginPath();
    c.arc(0, 0, r, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = s.color;
    c.beginPath();
    c.arc(0, 0, r, -Math.PI / 2, Math.PI / 2);
    c.ellipse(0, 0, Math.abs(cos) * r, r, 0, Math.PI / 2, -Math.PI / 2, cos > 0);
    c.fill();
    c.beginPath();
    c.arc(0, 0, r, 0, Math.PI * 2);
    c.clip();
    for (const p of points.slice(0, s.density)) {
      c.fillStyle = "#33416e24";
      c.strokeStyle = "#ffffff2e";
      c.beginPath();
      c.ellipse((2*p.x-1)*r, (2*p.y-1)*r, r*p.depth*0.17, r*p.depth*0.15, p.phase, 0, Math.PI*2);
      c.fill();
      c.stroke();
    }
    c.restore();
    c.fillStyle = s.color;
    c.textAlign = "center";
    c.font = "500 " + Math.max(12, Math.min(22, r * 0.24)) + "px system-ui";
    c.fillText(Math.round(50 * (1 - cos)) + "%", 0, r + 29);
    c.restore();
  };
}
