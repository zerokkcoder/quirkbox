import type { Draw } from "./runtime.ts";

export function penguins(): Draw {
  let t=0, tap=-10, origin=.5;
  const flipper = new Path2D("M0 0 Q-10 14 10 36 Q20 32 11 7 Q6 -2 0 0");
  const draw: Draw = (c,w,h,dt,s) => {
    t+=dt*s.speed/30;
    const n=Math.min(Math.ceil(s.density/12),Math.max(1,Math.floor(w/85)));
    const gap=Math.min(w/n,170);
    const k=Math.min(gap/118,h/176,.35+s.size/21);
    const first=Math.min(n-1,Math.max(0,Math.floor((origin-.5)*w/gap+n/2)));
    function oval(a:number,b:number,r:number,d:number,color:string) {
      c.beginPath(); c.ellipse(a,b,r,d,0,0,7);
      c.fillStyle=color; c.fill();
    }
    c.save();
    c.globalAlpha=s.opacity/100;
    oval(w/2,h+13*k,n*gap*.57,33*k,"#e2f7ff");
    for(let i=0;i<n;i++) {
      const age=t-tap-.115*Math.abs(i-first);
      const p=Math.min(1,Math.max(0,age/.54));
      const lift=4*p*(1-p);
      const rhythm=t*3+i*1.4+s.seed;
      const size=k*(.91+.09*Math.cos(i*2+s.seed));
      c.save();
      c.translate(w/2+(i-(n-1)/2)*gap,h-12*k);
      c.scale(size,size);
      oval(0,2,32-12*lift,5,"#659ac479");
      c.translate(0,-49*lift);
      c.rotate(.09*Math.sin(rhythm));
      for(const side of [-1,1]) {
        c.save(); c.scale(side,1);
        oval(13,-2,12,5,"#f69838");
        c.translate(23,-51);
        c.rotate(-.32-.16*Math.cos(rhythm)-lift*1.34);
        c.fillStyle="#192844"; c.fill(flipper); c.restore();
      }
      oval(0,-41,32,41,"#162840");
      oval(0,-33,25,28,"#fff9ee");
      oval(0,-67,32,29,"#1b314c");
      for (const side of [-1,1]) {
        oval(10*side,-65,16,19,"#fff9ee");
        const blink=Math.min(1,.05+16*Math.abs(Math.cos(t+i*1.2)));
        oval(12*side,-69,3.7,4.6*blink,"#0c1a31");
        oval(12*side-1,-69-2*blink,1.3,1.3*blink,"white");
        oval(18*side,-61,5,2.5,"#ffaca6");
      }
      oval(0,-62,7,4,"#ffac42");
      c.save();
      c.translate(14,-49); c.rotate(-.4-lift*.68+.09*Math.sin(rhythm));
      c.fillStyle=s.color; c.fillRect(0,0,11,28);
      c.fillStyle="#ffffffba"; c.fillRect(0,18,11,3); c.fillRect(0,23,11,2); c.restore();
      c.beginPath(); c.roundRect(-30,-53,60,12,6); c.fillStyle=s.color; c.fill();
      c.fillStyle="#ffffff70"; c.fillRect(-26,-51,52,2);
      c.restore();
    }
    c.restore();
  };
  draw.burst = a => { origin=a; tap=t; };
  return draw;
}
