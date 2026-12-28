import { particles } from "./particles.ts";
import type { Draw } from "./runtime.ts";

export function lanterns(): Draw {
  let seed = -1, t = 0;
  let lights: ReturnType<typeof particles> = [];
  let launches: { x: number; y: number; start: number }[] = [];
  const draw: Draw = (c, w, h, dt, s) => {
    if (seed !== s.seed) { lights = particles(seed = s.seed); t = 0; launches = []; }
    t += dt * s.speed / 36;
    function paint(x: number, y: number, d: number, phase: number) {
      const r = s.size * d;
      c.save();
      c.globalAlpha = s.opacity / 100 * (0.6 + d * 0.4);
      c.translate(x + Math.sin(t + phase) * 12, y);
      c.rotate(Math.sin(phase + t * 0.92) * 0.16);
      c.scale(r, r);
      const halo = c.createRadialGradient(0, 0.26, 0, 0, 0.26, 2);
      halo.addColorStop(0, "#ffce6d9c");
      halo.addColorStop(1, "#ff782000");
      c.fillStyle = halo;
      c.fillRect(-2, -2, 4, 5);
      const paper = c.createRadialGradient(0, 0.33, 0, 0, 0.33, 1.12);
      paper.addColorStop(0, "#fff8bc");
      paper.addColorStop(0.36, "#ffb645");
      paper.addColorStop(0.75, s.color);
      paper.addColorStop(1, "#a32328");
      c.fillStyle = paper;
      c.beginPath();
      c.moveTo(-0.34, 0.64);
      c.quadraticCurveTo(-0.87, -1.24, 0, -0.85);
      c.quadraticCurveTo(0.87, -1.24, 0.34, 0.64);
      c.closePath();
      c.fill();
      c.strokeStyle = "#8a2b315c";
      c.lineWidth = 0.034;
      for (const side of [-1, 1]) {
        c.beginPath();
        c.moveTo(side*0.16, -0.85);
        c.quadraticCurveTo(side*0.32, 0, side*0.16, 0.62);
        c.stroke();
      }
      c.fillStyle = "#8c2e23";
      c.beginPath();
      c.ellipse(0, 0.64, 0.35, 0.08, 0, 0, Math.PI*2);
      c.fill();
      c.fillStyle = "#fff8cc";
      c.beginPath();
      c.ellipse(0, 0.44, 0.085, 0.17+0.035*Math.sin(phase+t*11), 0, 0, Math.PI*2);
      c.fill();
      c.restore();
    }
    for (const p of lights.slice(0, s.density)) paint(p.x*w, h+52-(p.y*(h+104)+t*(10+24*p.depth))%(h+104), p.depth, p.phase);
    launches = launches.filter(p => p.y*h - (t-p.start)*68 > -60);
    for (const p of launches) paint(p.x*w, p.y*h-(t-p.start)*68, 1, p.start);
  };
  draw.burst = (x,y) => { if (launches.length >= 10) launches.shift(); launches.push({ x,y,start:t }); };
  return draw;
}
