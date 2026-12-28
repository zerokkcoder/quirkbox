import { particles } from "./particles.ts";
import type { Draw } from "./runtime.ts";

export function rosePetals(): Draw {
  const petal = new Path2D("M0 1 C-.4 .4 -1.5 -.4 -.82 -.93 Q-.5 -1.2 -.1 -.96 Q.95 -1.35 1 -.55 C1 .07 .39 .68 0 1");
  const fold = new Path2D("M-1 -.64 Q-.54 -1.05 -.08 -.74 Q.43 -.48 .9 -.78 Q.54 -1.28 -.1 -.96 Q-.76 -1.35 -1 -.64");
  let seed = -1, t = 0, x = 0, y = 0, gust = 0;
  let refresh = 0;
  let edges: { left: number; right: number; top: number }[] = [];
  let petals: (ReturnType<typeof particles>[number] & { shift: number; wait: number; delay: number })[] = [];
  const draw: Draw = (c,w,h,dt,s) => {
    if (seed !== s.seed) petals = particles(seed = s.seed).map(p => ({ ...p, shift: 0, wait: 0, delay: 0 }));
    const step = dt*s.speed/30;
    t += step;
    refresh -= dt;
    const host = c.canvas.parentElement;
    if (host && (refresh <= 0 || !dt)) {
      refresh = .2;
      const root = host.style.position === "fixed" ? document : host;
      const rect = c.canvas.getBoundingClientRect();
      edges = [];
      for (const heading of Array.from(root.querySelectorAll("h1,h2,h3")).slice(0,60)) {
        const box = heading.getBoundingClientRect();
        if (box.width && box.top > rect.top && box.top < rect.bottom) {
          const range = document.createRange();
          range.selectNodeContents(heading);
          const text = range.getBoundingClientRect();
          if (text.width) edges.push({ left: text.left-rect.left, right: text.right-rect.left, top: text.top-rect.top });
        }
      }
    }
    gust *= Math.exp(-dt*4);
    const silk = c.createLinearGradient(-.55,-1,.68,1);
    silk.addColorStop(0,"#ffdee6");
    silk.addColorStop(.44,s.color);
    silk.addColorStop(1,"#630834");
    for (let i=0; i<s.density; i++) {
      const p = petals[i];
      const angle = t*(.8+p.depth)+p.phase;
      const a = p.x*w + Math.sin(angle)*34 + 16*Math.sin(t*.74);
      const speed = 23+58*p.depth;
      const r = (.28+.6*p.depth)*s.size;
      const previous = (p.y*(h+90)+(t-step-p.delay)*speed)%(h+90)-45;
      const edge = edges.find(e => a+p.shift >= e.left && a+p.shift <= e.right &&
        Math.abs(previous+r*.55-e.top) <= (p.wait > 0 ? 2 : speed*step) && previous+r*.55 <= e.top+.01);
      if (edge && p.wait <= 0 && previous+r*.55 < edge.top-.01) p.wait = .65+p.depth;
      if (edge && p.wait > 0) {
        p.delay += step-(edge.top-r*.55-previous)/speed;
        p.wait -= dt;
      } else p.wait = 0;
      const b = (p.y*(h+90)+(t-p.delay)*speed)%(h+90)-45;
      const dx = a+p.shift-x*w, dy = b-y*h;
      p.shift += dt*(Math.sign(dx)*gust*680*Math.exp(-(dx*dx+dy*dy)/17000)-p.shift*1.2);
      c.save();
      c.translate(a+p.shift,b);
      c.rotate(Math.sin(angle)*.85+p.phase+t*.47);
      c.scale(r,r*(.14+.86*Math.abs(Math.cos(angle*1.42))));
      c.globalAlpha = s.opacity/100*(.58+.42*p.depth);
      c.fillStyle = silk;
      c.fill(petal);
      c.fillStyle = "#fff6fb70";
      c.fill(fold);
      c.restore();
    }
  };
  draw.pointer = (a,b) => { x=a; y=b; gust=1; };
  return draw;
}
