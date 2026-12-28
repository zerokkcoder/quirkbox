import { particles } from "./particles.ts";
import type { Draw } from "./runtime.ts";

export function glitch(): Draw {
  let t=0, split=0, target=0, pulse=0, seed=-1;
  let bands: ReturnType<typeof particles>=[];
  const draw: Draw=(c,w,h,dt,s)=>{
    if(seed!==s.seed) bands=particles(seed=s.seed);
    const step=dt*s.speed/27;
    t+=step;
    split+=(target-split)*(1-Math.exp(-step*9));
    pulse*=Math.exp(-dt*2.9);
    const opacity=s.opacity/100;
    const horizon=h*.73, r=Math.min(w*.34,h*.32,38+s.size*4);
    const n=14+Math.floor(s.density*.72);
    const shift=split*r*.085+Math.sin(t*1.7)*r*.024;
    const sunset=c.createLinearGradient(0,-r,0,r);
    sunset.addColorStop(0,"#fff599"); sunset.addColorStop(.49,s.color); sunset.addColorStop(1,"#8050ef");
    c.save();
    c.translate(w/2,horizon-r*.93);
    const aura=c.createRadialGradient(0,0,r*.6,0,0,1.7*r);
    aura.addColorStop(0,s.color+"85"); aura.addColorStop(1,s.color+"00");
    c.globalAlpha=opacity;
    c.fillStyle=aura; c.fillRect(-2*r,-2*r,4*r,4*r);
    const height=2*r/n;
    for(let i=0;i<n;i++) {
      const f=bands[i], q=(i+.5)/n;
      const half=r*Math.sqrt(4*q*(1-q));
      const y=(q*2-1)*r;
      const wave=Math.sin(t*3+f.phase);
      const offset=r*(.07+pulse*.46)*wave*f.depth**2;
      const edge=shift+r*.034*(1+pulse*3)*Math.sin(f.phase+t);
      const thickness=height*(1.02-.69*q*q);
      c.fillStyle="#49faff"; c.fillRect(-half+offset-edge,y,2*half,thickness);
      c.fillStyle="#fb326a"; c.fillRect(-half+offset+edge,y,2*half,thickness);
      c.fillStyle=sunset; c.fillRect(-half+offset,y,2*half,thickness);
      if(i%3===0) {
        c.fillStyle=i%2?s.color:"#47efff";
        c.globalAlpha=opacity*(.3+.35*f.y);
        const side=i%2?1:-1;
        c.fillRect(offset+side*(half+r*(.12+f.x*.5)),y,side*r*(.06+f.y*.42),Math.max(1,thickness*.38));
        c.globalAlpha=opacity;
      }
    }
    c.restore();
    c.save();
    c.globalAlpha=opacity;
    const grid=c.createLinearGradient(0,horizon,0,h);
    grid.addColorStop(0,s.color); grid.addColorStop(1,"#52dfff88");
    c.strokeStyle=grid; c.lineWidth=1.3;
    c.beginPath();
    for(let i=-18;i<=18;i++) {
      c.moveTo(w/2+i*w/36,horizon); c.lineTo(w/2+i*w/9+shift*4,h);
    }
    for(let i=0;i<11;i++) {
      const y=horizon+(h-horizon)*((i+t*.86)%11/11)**2;
      c.moveTo(0,y); c.lineTo(w,y);
    }
    c.stroke();
    c.restore();
  };
  draw.pointer=a=>{ target=2*a-1; };
  draw.burst=a=>{ target=2*a-1; pulse=1; };
  return draw;
}
