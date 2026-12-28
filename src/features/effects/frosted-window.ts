import type { Draw } from "./runtime.ts";
import { particles } from "./particles.ts";

export function frostedWindow(): Draw {
  const branch=new Path2D("M0 0V-1 M0 -.18L-.34 -.52 M0 -.18L.34 -.52 M0 -.42L-.28 -.7 M0 -.42L.28 -.7 M0 -.65L-.18 -.83 M0 -.65L.18 -.83 M-.2 -.38V-.56 M.2 -.38V-.56 M-.18 -.6V-.74 M.18 -.6V-.74");
  const marks: {x:number;y:number;time:number}[]=[];
  let t=0, seed=-1;
  let ice: ReturnType<typeof particles>=[];
  const draw: Draw=(c,w,h,dt,s)=>{
    if(seed!==s.seed) ice=particles(seed=s.seed);
    t+=dt*s.speed/23;
    const size=Math.min(w*.24,h*.3,24+s.size*4);
    const alpha=s.opacity/100;
    c.save();
    c.globalAlpha=alpha;
    const fog=c.createLinearGradient(0,0,0,h);
    fog.addColorStop(0,s.color+"bd"); fog.addColorStop(.32,s.color+"35");
    fog.addColorStop(.68,s.color+"29"); fog.addColorStop(1,s.color+"d5");
    c.fillStyle=fog; c.fillRect(0,0,w,h);
    c.lineCap="round";
    for(let i=0;i<s.density;i++){
      const f=ice[i], d=f.depth;
      const growth=.84+.16*Math.sin(t*.92+f.phase);
      const len=size*growth*d;
      const vertical=i%4<2;
      const offset=(i%2 ? 1 : -1)*(f.y-.25)*size*.7;
      const x=vertical?f.x*w:(i%2?0:w)+offset;
      const y=vertical?(i%2?0:h)+offset:f.x*h;
      c.save(); c.translate(x,y); c.rotate(f.phase); c.scale(len,len);
      c.globalAlpha=alpha*(.43+.5*growth);
      c.strokeStyle=i%3?"#edfaff":s.color;
      c.lineWidth=.016+.6/len;
      for(let j=0;j<6;j++){
        c.stroke(branch); c.rotate(Math.PI/3);
      }
      c.restore();
    }
    while(marks.length && t-marks[0].time>=3.4) marks.shift();
    c.globalCompositeOperation="destination-out";
    c.globalAlpha=1;
    for(const mark of marks){
      const r=size*Math.min(1,(3.4-t+mark.time)*.5);
      const x=mark.x*w, y=mark.y*h;
      const wipe=c.createRadialGradient(x,y,0,x,y,r);
      wipe.addColorStop(0,"#000"); wipe.addColorStop(.6,"#000e"); wipe.addColorStop(1,"#0000");
      c.fillStyle=wipe; c.fillRect(x-r,y-r,r*2,r*2);
    }
    c.restore();
  };
  function wipe(x:number,y:number){
    const last=marks.at(-1);
    if(last && (last.time===t || Math.hypot(x-last.x,y-last.y)<.018)) marks.pop();
    marks.push({x,y,time:t});
    if(marks.length>36) marks.shift();
  }
  draw.pointer=wipe;
  draw.burst=wipe;
  return draw;
}
