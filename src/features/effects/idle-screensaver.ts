import type { Draw } from "./runtime.ts";

export function idleScreensaver(preview=false): Draw {
  let t=0, pattern=0;
  const draw: Draw=(c,w,h,dt,s)=>{
    t+=dt*s.speed/25;
    const r=Math.min(w,h)*(.23+s.size*.006);
    const phase=t*.48+s.seed;
    const petals=5+(s.seed+pattern)%4;
    c.save();
    c.translate(w*.5+(w*.48-r)*Math.sin(t*.19),h*.5+(h*.48-r)*Math.sin(t*.27));
    c.fillStyle="#05051c";
    c.globalAlpha=.84*s.opacity/100;
    c.fillRect(-w,-h,2*w,2*h);
    c.globalCompositeOperation="lighter";
    c.lineJoin="round";
    c.lineWidth=Math.max(1,r*.007);
    const count=6+s.density;
    for(let i=0;i<count;i++){
      const q=i/count, offset=q*Math.PI*2;
      c.save();
      c.rotate(t*.13+q*.73+.12*Math.sin(phase+offset));
      c.globalAlpha=s.opacity/100*(.12+.28*(.5+.5*Math.sin(offset*2+phase))**4);
      c.strokeStyle=q<.58?s.color:q<.85?"#af6aff":"#ff5389";
      c.beginPath();
      for(let j=0;j<=petals*12;j++){
        const a=j*Math.PI/(6*petals);
        const d=r*(.57+.26*Math.cos(a*petals+offset*.51)+.15*Math.sin(offset+phase+a*2));
        const x=d*Math.cos(a), y=d*Math.sin(a);
        if(j===0)c.moveTo(x,y); else c.lineTo(x,y);
      }
      c.stroke(); c.restore();
    }
    c.restore();
  };
  if(preview) draw.burst=()=>{pattern++;};
  else draw.idleOnly=true;
  return draw;
}
