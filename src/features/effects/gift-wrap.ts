import type { Draw } from "./runtime.ts";
import { particles } from "./particles.ts";

export function giftWrap(): Draw {
  const bow=new Path2D("M0 0 C-76 -100 -101 20 0 0 M-12 -6 C-63 -65 -76 6 -12 -6");
  const star=new Path2D("M0 -1 L.3 -.38 L.96 -.31 L.47 .16 L.59 .81 L0 .5 L-.59 .81 L-.47 .16 L-.96 -.31 L-.3 -.38Z");
  let t=0, age=4, seed=-1;
  let stars: ReturnType<typeof particles>=[];
  const draw: Draw=(c,w,h,dt,s)=>{
    if(seed!==s.seed) stars=particles(seed=s.seed);
    const step=dt*s.speed/24;
    t+=step; age+=step;
    const hosted=c.canvas?.parentElement?.style.position==="fixed";
    const k=Math.min(w/306,h/338,hosted ? .32+s.size*.009 : .53+s.size*.036);
    const open=Math.min(1,age*3.3,Math.max(0,(2.7-age)*2));
    const lift=Math.sin(open*Math.PI/2);
    const alpha=s.opacity/100;
    c.save(); c.globalAlpha=alpha;
    c.translate(hosted?w-105*k-12:w*.5,hosted?h-120*k-10:h*.593); c.scale(k,k);
    c.fillStyle="#42143745"; c.beginPath(); c.ellipse(0,107,100,11,0,0,7); c.fill();
    c.rotate(.034*Math.sin(t*3)*(1-lift));
    const paper=c.createLinearGradient(-90,0,94,0);
    paper.addColorStop(0,"#98254e"); paper.addColorStop(.15,s.color);
    paper.addColorStop(.72,s.color); paper.addColorStop(1,"#a6194b");
    const ribbon=c.createLinearGradient(-17,0,17,0);
    ribbon.addColorStop(0,"#ee8a26"); ribbon.addColorStop(.45,"#fff4a6"); ribbon.addColorStop(1,"#ffc045");
    c.fillStyle=paper; c.beginPath(); c.roundRect(-81,-2,162,107,7); c.fill();
    c.fillStyle="#64173955"; c.fillRect(-81,0,162,15);
    c.fillStyle="#ffdfae99";
    for(let i=-3;i<=3;i++) for(let j=0;j<3;j++){
      if(i===0) continue;
      c.save(); c.translate(i*22,26+j*30+Math.abs(i%2)*9); c.rotate(.78); c.fillRect(-3,-3,6,6); c.restore();
    }
    c.fillStyle=ribbon; c.fillRect(-17,0,34,105);
    if(lift>0){
      const light=c.createRadialGradient(0,0,0,0,0,105);
      light.addColorStop(0,"#fffeca"); light.addColorStop(1,"#ffaf3200");
      c.globalAlpha=alpha*lift; c.fillStyle=light; c.fillRect(-105,-105,210,110);
      for(let i=0;i<s.density;i++){
        const p=stars[i], q=Math.min(1,age*(.36+.34*p.depth));
        const size=(3+p.depth*9)*(1-q);
        c.save(); c.translate((p.x-.5)*q*414,-(61+p.y*116)*4*q*(1-q));
        c.rotate(t*3+p.phase); c.scale(size,size);
        c.fillStyle=i%3 ? "#ffda5a" : "#fff8db"; c.fill(star); c.restore();
      }
      c.globalAlpha=alpha;
    }
    c.translate(-52*lift,-lift*(101+4*Math.sin(t*5)));
    c.rotate(-.29*lift);
    c.fillStyle=paper; c.beginPath(); c.roundRect(-91,-29,182,37,6); c.fill();
    c.fillStyle=ribbon; c.fillRect(-17,-29,34,37);
    c.translate(0,-30);
    for(const side of [-1,1]){
      c.save(); c.scale(side,1); c.rotate(.08*Math.sin(4*t));
      c.fillStyle="#ffce56"; c.fill(bow,"evenodd");
      c.restore();
    }
    c.fillStyle=ribbon; c.beginPath(); c.roundRect(-13,-12,26,22,6); c.fill();
    c.restore();
  };
  draw.burst=()=>{ age=0; };
  return draw;
}
