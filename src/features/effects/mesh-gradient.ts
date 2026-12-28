import { particles } from "./particles.ts";
import type { Draw } from "./runtime.ts";

export function meshGradient(): Draw {
  const buffer = document.createElement("canvas");
  buffer.width = 240;
  buffer.height = 144;
  const b = buffer.getContext("2d")!;
  let seed = -1, t = 0, x = 0.5, y = 0.5, aimX = x, aimY = y;
  let points: ReturnType<typeof particles> = [];
  const draw: Draw = (c, w, h, dt, s) => {
    if (seed !== s.seed) { points = particles(seed = s.seed); t = 0; }
    t += dt * s.speed / 42;
    x += (aimX-x) * (1-Math.exp(-dt*3));
    y += (aimY-y) * (1-Math.exp(-dt*3));
    const colors = [s.color, "#824fff", "#ff8fbc", "#ffd59e", "#69cfff"];
    b.fillStyle = "#281a60";
    b.fillRect(0,0,240,144);
    for (let i = Math.ceil(s.density/12); i >= 0; i--) {
      const p = points[i];
      const u = 240*(i ? p.x : x) + 48*Math.sin(t*p.depth+p.phase);
      const v = 144*(i ? p.y : y) + 34*Math.cos(t*0.47+p.phase);
      const g = b.createRadialGradient(u,v,0,u,v,54+s.size*4);
      const color = colors[i%colors.length];
      g.addColorStop(0,color);
      g.addColorStop(1,color+"00");
      b.fillStyle = g;
      b.fillRect(0,0,240,144);
    }
    c.save();
    c.globalAlpha = s.opacity/100;
    c.drawImage(buffer,0,0,w,h);
    c.restore();
  };
  draw.pointer = (u, v) => { aimX = u; aimY = v; };
  return draw;
}
