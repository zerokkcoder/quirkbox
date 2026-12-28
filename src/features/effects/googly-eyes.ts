import type { Draw } from "./runtime.ts";

export function googlyEyes(): Draw {
  let t=0, u=.5, v=.5, x=.5, y=.5, last=-5, tap=-5;
  const draw: Draw=(c,w,h,dt,s)=>{
    const step=dt*s.speed/30;
    t+=step;
    const idle=t-last>2.2;
    const follow=1-Math.exp(-step*10);
    x+=((idle ? .5+.4*Math.sin(t*1.9+s.seed):u)-x)*follow;
    y+=((idle ? .42+.26*Math.cos(t*2.7):v)-y)*follow;
    const n=Math.min(Math.ceil(s.density/22),Math.max(1,Math.floor(w/135)));
    const spacing=Math.min(234,w/n);
    const k=Math.min(spacing/142,h/172,.42+s.size/19);
    const age=t-tap;
    function oval(a:number,b:number,r:number,d:number,color:string) {
      c.beginPath(); c.ellipse(a,b,r,d,0,0,7); c.fillStyle=color; c.fill();
    }
    c.save();
    c.globalAlpha=s.opacity/100;
    for(let i=0;i<n;i++) {
      const phase=i*2.5+s.seed;
      const delay=age-i*.105;
      const hop=delay>0 && delay<.46?Math.sin(delay*Math.PI/.46):0;
      const a=w/2+(i-(n-1)/2)*spacing;
      const b=h-k*(56+16*Math.cos(phase)+5*Math.sin(t*2+phase)+34*hop);
      const size=k*(.9+.1*Math.cos(phase));
      const blink=Math.min(1,.065+Math.abs(delay-.155)*10,.065+Math.abs(Math.cos(t*.86+phase))*16);
      for(const side of [-1,1]) {
        const cx=a+side*31*size;
        const dx=x*w-cx, dy=y*h-b;
        const distance=Math.max(46,Math.hypot(dx,dy));
        c.save();
        c.translate(cx,b);
        c.scale(size,size);
        c.rotate(side*.1);
        c.strokeStyle="#201635"; c.lineWidth=5;
        c.beginPath();
        c.moveTo(-16,-34-9*hop); c.quadraticCurveTo(0,-47-9*hop,16,-34-9*hop); c.stroke();
        c.rotate(-side*.1);
        if(blink<.23) {
          c.beginPath(); c.moveTo(-24,0); c.quadraticCurveTo(0,15,24,0); c.stroke();
          c.restore();
          continue;
        }
        c.scale(1,blink);
        oval(0,3,31,35,"#221838");
        oval(0,1,28,32,"#d0c9e5");
        oval(0,-2,27,29,"#fffef7");
        c.translate(11*dx/distance,14*dy/distance);
        oval(0,0,16,17,"#251c3b");
        oval(0,0,14,15,s.color);
        oval(0,0,10,12,"#161326");
        oval(-4,-6,4.5,4.5,"white");
        oval(5,4,2,2,"white");
        c.restore();
      }
    }
    c.restore();
  };
  function look(a:number,b:number) { u=a; v=b; last=t; }
  draw.pointer=look;
  draw.burst=(a,b)=>{ look(a,b); tap=t; };
  return draw;
}
