import type { Draw } from "./runtime.ts";
import { particles } from "./particles.ts";

export function icicles(): Draw {
  let t = 0, seed = -1, tap: { x: number; y: number } | undefined;
  let ice: ReturnType<typeof particles> = [];
  const broken = new Float64Array(120).fill(-10);
  const shard = new Path2D("M-.54 0 L.49 0 L.35 .38 L.12 .93 L0 1 L-.2 .7 L-.44 .29Z");
  const facet = new Path2D("M-.54 0 L-.06 .08 L0 1 L-.2 .7 L-.44 .29Z");
  const draw: Draw = (c,w,h,dt,s) => {
    if (seed !== s.seed) {
      ice = particles(seed = s.seed);
      broken.fill(-10);
    }
    t += dt*s.speed/30;
    const n = Math.min(s.density,Math.max(1,Math.ceil(w/11)));
    const spacing = w/n;
    const glass = c.createLinearGradient(-.5,0,.5,0);
    glass.addColorStop(0,"white");
    glass.addColorStop(.34,s.color);
    glass.addColorStop(.68,s.color+"6e");
    glass.addColorStop(1,"#ffffff");
    c.save();
    c.globalAlpha = s.opacity/100;
    for (let i=0;i<n;i++) {
      const p = ice[i], x = (i+.5)*spacing;
      const length = Math.min(h*.35,12+s.size*4)*(.22+p.y*.78);
      if (tap && Math.abs(tap.x*w-x) <= spacing/2 && tap.y*h <= length+6 && t-broken[i] >= 3) broken[i] = t;
      const age = t-broken[i];
      function paint(y: number, angle: number, size: number) {
        c.save();
        c.translate(x,y);
        c.rotate(angle);
        c.scale(Math.min(44,spacing)*(.62+.37*p.x)*size,length*size);
        c.fillStyle = glass;
        c.fill(shard);
        c.fillStyle = "#ffffff7a";
        c.fill(facet);
        c.restore();
      }
      if (age < 1.5) paint((h+length)*age*age,age*(p.x-.5)*4,1);
      if (age > .38) paint(0,0,Math.min(1,(age-.38)/2.62));
      const drip = (t+p.phase*8)%5;
      if (age >= 3 && drip < 1.2) {
        c.fillStyle = s.color;
        c.beginPath();
        c.ellipse(x,length+2+(drip>.45 ? (drip-.45)**2*900 : 0),2,2+drip*4,0,0,7);
        c.fill();
      }
    }
    const rim = c.createLinearGradient(0,0,0,10);
    rim.addColorStop(0,"#ffffff");
    rim.addColorStop(1,s.color+"00");
    c.fillStyle = rim;
    c.fillRect(0,0,w,10);
    c.restore();
    tap = undefined;
  };
  draw.burst = (x,y) => { tap={ x,y }; };
  return draw;
}
