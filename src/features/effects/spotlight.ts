import { particles } from "./particles.ts";
import type { Draw } from "./runtime.ts";

export function spotlight(): Draw {
  let t=0, x=.56, y=.66, u=.56, v=.66, flash=0, idle=true, seed=-1;
  let dust: ReturnType<typeof particles>=[];
  const draw: Draw=(c,w,h,dt,s)=>{
    if(seed!==s.seed) dust=particles(seed=s.seed);
    const step=dt*s.speed/25;
    t+=step;
    flash*=Math.exp(-step*4);
    if(idle) u=.5+.26*Math.sin(t*.85+.24);
    const follow=1-Math.exp(-step*10);
    x+=(u-x)*follow; y+=(v-y)*follow;
    const r=Math.min(w*.31,h*.35,38+s.size*4)*(1+.42*flash);
    const alpha=s.opacity/100;
    c.save();
    c.translate(x*w,y*h);
    const top=w*(.28-x), height=h*(y+.14);
    const beam=c.createLinearGradient(0,-height,0,0);
    beam.addColorStop(0,"#fffdf3");
    beam.addColorStop(.52,s.color);
    beam.addColorStop(1,s.color+"72");
    c.fillStyle=beam;
    for(let i=0;i<10;i++){
      const span=r*(1-i*.086);
      c.globalAlpha=alpha*(.105+flash*.05);
      c.beginPath(); c.moveTo(top-span*.08,-height);
      c.lineTo(top+span*.08,-height); c.lineTo(span,0); c.lineTo(-span,0); c.fill();
    }
    c.globalAlpha=alpha;
    c.save(); c.scale(1,.34);
    const pool=c.createRadialGradient(0,0,0,0,0,1.48*r);
    pool.addColorStop(0,"#fffde6"); pool.addColorStop(.38,s.color+"e8");
    pool.addColorStop(.66,s.color+"8c"); pool.addColorStop(.7,s.color+"35");
    pool.addColorStop(1,s.color+"00");
    c.fillStyle=pool; c.fillRect(-1.5*r,-1.5*r,3*r,3*r); c.restore();
    for(let i=0;i<s.density;i++){
      const f=dust[i], q=(f.y+t*.08)%1;
      const px=top*q+r*(1-q*.92)*((f.x-.5)*2+.13*Math.sin(t+f.phase));
      c.globalAlpha=alpha*Math.sin(q*Math.PI)*(.62+.36*Math.cos(f.phase+t*2));
      c.fillStyle="#fffcef";
      c.beginPath(); c.ellipse(px,-height*q,f.depth*2,f.depth*2,0,0,7); c.fill();
    }
    c.restore();
  };
  function aim(a:number,b:number){ idle=false; u=a; v=b; }
  draw.pointer=aim;
  draw.burst=(a,b)=>{ aim(a,b); flash=1; };
  return draw;
}
