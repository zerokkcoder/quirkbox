import type { Draw } from "./runtime.ts";
import { particles } from "./particles.ts";

export function origami(): Draw {
  let t=0, seed=-1;
  let flock: ReturnType<typeof particles>=[];
  const released: { x:number; y:number; start:number }[]=[];
  const body=new Path2D("M-66 -24 L-12 -4 L7 -13 L23 -3 L47 -37 L64 -21 L48 -27 L23 10 L-11 15Z");
  const folds=new Path2D("M-66 -24 L-11 15 L-12 -4Z M7 -13 L-11 15 L23 10Z M47 -37 L48 -27 L23 10Z");
  const crease=new Path2D("M-12 -4 L7 -13 L-11 15Z M47 -37 L64 -21 L48 -27Z");
  const draw: Draw=(c,w,h,dt,s)=>{
    t+=dt*s.speed/27;
    if(seed!==s.seed) flock=particles(seed=s.seed);
    const k=Math.min(w/284,h/180,.31+s.size/24);
    function crane(x:number,y:number,scale:number,phase:number) {
      const angle=.37+.82*Math.sin(phase);
      c.save();
      c.translate(x,y+6*k*Math.cos(phase));
      c.scale(scale,Math.abs(scale));
      c.rotate(.07*Math.cos(phase));
      for(const side of [-1,1]) {
        if(side===1) {
          c.fillStyle=s.color; c.fill(body);
          c.fillStyle="#42184155"; c.fill(folds);
          c.fillStyle="#fff7f889"; c.fill(crease);
        }
        const span=side*Math.cos(angle);
        const tipX=-24-25*span, tipY=-54*Math.sin(angle)+22*span;
        c.beginPath(); c.moveTo(-22,2); c.lineTo(tipX,tipY); c.lineTo(21,2); c.lineTo(-3,10); c.fillStyle=s.color; c.fill();
        c.fillStyle=side<0?"#46183f46":"#fff5da61"; c.fill();
        c.beginPath(); c.moveTo(-22,2); c.lineTo(tipX,tipY); c.lineTo(-3,10);
        c.fillStyle=tipY<2?"#fff9ed57":"#51194555"; c.fill();
      }
      c.restore();
    }
    c.save();
    c.globalAlpha=s.opacity/100;
    const count=Math.min(Math.ceil(s.density/11),Math.max(1,Math.floor(w/133)));
    const span=w+150*k;
    for(let i=0;i<count;i++){
      const f=flock[i], lane=(i+.5)/count;
      const x=(lane*w+75*k+t*42*k)%span-75*k;
      const y=h*(.48+.18*Math.sin(i*2.4)+.06*Math.sin(f.phase+t));
      crane(x,y,k*(i===Math.floor(count/2)?1:.48+.35*f.depth),t*3.4+f.phase);
    }
    for(let i=released.length-1;i>=0;i--) {
      const bird=released[i], age=t-bird.start;
      const dir=bird.x<.5?1:-1;
      const x=w*bird.x+dir*age*(w+150*k)/5;
      if(x< -75*k || x>w+75*k) { released.splice(i,1); continue; }
      const y=Math.max(67*k,Math.min(h-48*k,bird.y*h-40*k*Math.sin(age*1.3)));
      crane(x,y,dir*k*Math.min(1,.35+age*2),age*4.6);
    }
    c.restore();
  };
  draw.burst=(x,y)=>{
    if(released.length>=10) released.shift();
    released.push({x,y,start:t});
  };
  return draw;
}
