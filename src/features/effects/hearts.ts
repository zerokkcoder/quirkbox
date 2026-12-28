import { particles } from "./particles.ts";
import type { Draw } from "./runtime.ts";

export function hearts(): Draw {
  const shape = new Path2D("M0 .92 C-.28 .6 -1 .12 -1 -.36 C-1 -1.02 -.28 -1.14 0 -.61 C.28 -1.14 1 -1.02 1 -.36 C1 .12 .28 .6 0 .92");
  const bouquets: { x: number; y: number; start: number }[] = [];
  let seed = -1, t = 0, floats: ReturnType<typeof particles> = [];
  const draw: Draw = (c,w,h,dt,s) => {
    if (seed !== s.seed) floats = particles(seed = s.seed);
    t += dt*s.speed/28;
    const gloss = c.createRadialGradient(-.36,-.52,.06,0,0,1.12);
    gloss.addColorStop(0,"#fff4f8");
    gloss.addColorStop(.33,s.color+"80");
    gloss.addColorStop(.86,s.color);
    gloss.addColorStop(1,"#ffe8ed");
    function heart(x: number, y: number, r: number, angle: number, opacity: number) {
      c.save();
      c.translate(x,y);
      c.rotate(angle);
      c.scale(r,r);
      c.globalAlpha = s.opacity/100*opacity;
      c.fillStyle = gloss;
      c.fill(shape);
      c.lineWidth = .06;
      c.strokeStyle = "#ffffffbc";
      c.beginPath();
      c.arc(-.51,-.39,.3,3.36,4.8);
      c.stroke();
      c.restore();
    }
    for (let i=0; i<s.density; i++) {
      const p = floats[i], wave = Math.sin(t*1.6+p.phase);
      const y = h+40-(p.y*(h+80)+t*(22+p.depth*55))%(h+80);
      heart(w*p.x+wave*23,y,s.size*(.23+p.depth*.85),.26*wave,.56+.44*p.depth);
    }
    while (bouquets.length && t-bouquets[0].start >= 1.8) bouquets.shift();
    for (const b of bouquets) {
      const age = t-b.start;
      for (let i=0; i<9; i++) {
        const p = floats[i], fan = (i-4)/4;
        heart(b.x*w+fan*130*(1-Math.exp(-age*3)),b.y*h-age*(85+65*p.y),
          s.size*(.4+p.depth*.52),fan*.5,1-age/1.8);
      }
    }
  };
  draw.burst = (x,y) => {
    if (bouquets.length >= 6) bouquets.shift();
    bouquets.push({ x,y,start:t });
  };
  return draw;
}
