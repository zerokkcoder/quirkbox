import type { Draw } from "./runtime.ts";
import { particles } from "./particles.ts";

export function blackHole(): Draw {
  let t=0, x=.5, y=.5, u=.5, v=.5, pull=0, seed=-1;
  let dust: ReturnType<typeof particles>=[];
  const draw: Draw=(c,w,h,dt,s)=>{
    const step=dt*s.speed/28;
    const decay=Math.exp(-3*step);
    t+=step+pull*(1-decay)*.86;
    pull*=decay;
    const follow=1-Math.exp(-step*6);
    x+=(u-x)*follow; y+=(v-y)*follow;
    if(seed!==s.seed) dust=particles(seed=s.seed);
    const radius=Math.min(w*.133,h*.207,22+s.size*2.34);
    const opacity=s.opacity/100;
    c.save();
    c.globalAlpha=opacity;
    c.translate(radius+(w-2*radius)*x,radius+(h-2*radius)*y);
    c.rotate(-.21+(x-.5)*.22);
    c.scale(radius,radius);
    const halo=c.createRadialGradient(0,0,.83,0,0,2.28);
    halo.addColorStop(0,"#fffde1");
    halo.addColorStop(.05,s.color);
    halo.addColorStop(.18,s.color+"51");
    halo.addColorStop(1,s.color+"00");
    c.fillStyle=halo; c.fillRect(-2.3,-2.3,4.6,4.6);
    for(let i=0;i<s.density;i++) {
      const p=dust[i], a=(p.x+t*.19)%1;
      const r=1+4.4*(1-a)**2;
      const angle=p.phase+a*(3+5*a);
      c.globalAlpha=opacity*Math.sin(a*Math.PI);
      c.strokeStyle=i%4?s.color:"#fff5d9";
      c.lineWidth=.007+.014*p.depth;
      c.beginPath();
      c.ellipse(0,0,r,r*(.45+p.y*.48),0,angle,angle+.012+.13*a*a);
      c.stroke();
    }
    const disk=c.createLinearGradient(-3,0,3,0);
    disk.addColorStop(0,s.color+"00");
    disk.addColorStop(.29,s.color);
    disk.addColorStop(.49,"#fff9cc");
    disk.addColorStop(.73,s.color);
    disk.addColorStop(1,s.color+"00");
    for(const front of [false,true]) {
      if(front) {
        c.globalAlpha=opacity;
        c.beginPath(); c.ellipse(0,0,.91,.91,0,0,7);
        c.fillStyle="#050410"; c.fill();
        c.strokeStyle="#fff3c9"; c.lineWidth=.032; c.stroke();
      }
      c.strokeStyle=disk;
      for(let i=0;i<36;i++){
        const r=1.02+i*.057;
        c.globalAlpha=opacity*(.54+.32*Math.sin(i*3.7+t*3))*(1-i/42);
        c.beginPath();
        if(front) {
          c.ellipse(0,0,r,r*.135,0,0,Math.PI);
        } else {
          c.moveTo(-r,0);
          c.quadraticCurveTo(-1,-.09,-.81,-.53-i*.013);
          c.quadraticCurveTo(0,-1.57-i*.023,.81,-.53-i*.013);
          c.quadraticCurveTo(1,-.09,r,0);
        }
        c.lineWidth=i%4 ? .016 : .046; c.stroke();
      }
    }
    c.restore();
  };
  function steer(a:number,b:number) { u=a; v=b; }
  draw.pointer=steer;
  draw.burst=(a,b)=>{ steer(a,b); pull=1; };
  return draw;
}
