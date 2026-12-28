import { lightTrail, particles } from "./particles.ts";
import type { Draw } from "./runtime.ts";

export function fairyDust(): Draw {
  const trail = lightTrail();
  let seed = -1, dust: ReturnType<typeof particles> = [];
  const star = new Path2D("M0 -1 Q.1 -.1 .78 0 Q.1 .1 0 1 Q-.1 .1 -.78 0 Q-.1 -.1 0 -1");
  const draw: Draw = (c,w,h,dt,s) => {
    if (seed !== s.seed) dust = particles(seed = s.seed);
    const { points, time, flash } = trail.step(dt*s.speed/25);
    const colors = [s.color, "#ffcaef", s.color, "#fff5b0"];
    c.save();
    c.globalCompositeOperation = "lighter";
    for (let i=0; i<s.density; i++) {
      const p = dust[i];
      const burst = time-flash.time < 1 && i%2 === 0;
      const origin = burst ? flash : points[Math.floor(p.x*points.length)];
      if (!origin) continue;
      const age = (time-origin.time)/(burst ? 1 : 1.5);
      const radius = s.size*(burst ? p.depth*age*(11-4*age) : (.4+p.depth)*(1+age*2.7));
      const scale = .6+s.size*p.depth*(.45+.38*Math.sin(p.phase+time*9))*(1-age);
      c.save();
      c.translate(origin.x*w+Math.cos(p.phase+age)*radius,origin.y*h+Math.sin(p.phase)*radius+age*age*115);
      c.rotate(p.y+age);
      c.scale(scale,scale);
      c.globalAlpha = s.opacity/100*(1-age);
      c.fillStyle = colors[i%4];
      if (scale > 3) {
        const halo = c.createRadialGradient(0,0,0,0,0,2.2);
        halo.addColorStop(0,colors[i%4]+"99");
        halo.addColorStop(1,colors[i%4]+"00");
        c.fillStyle = halo;
        c.fillRect(-2.2,-2.2,4.4,4.4);
        c.fillStyle = colors[i%4];
      }
      c.fill(star);
      c.scale(.38,.38);
      c.fillStyle = "white";
      c.fill(star);
      c.restore();
    }
    c.restore();
  };
  draw.pointer = trail.pointer;
  draw.burst = trail.burst;
  return draw;
}
