import type { Draw } from "./runtime";

export function glowBorder(): Draw {
  let t=0,x=.8,y=0,hold=0;
  const draw: Draw=(c,w,h,dt,s)=>{
    t+=dt*s.speed/38;
    hold-=dt;
    const angle=t+s.seed*.1;
    const step=1-Math.exp(-dt*6);
    if(hold<=0){
      x+=(.5+.69*Math.cos(angle)-x)*step;
      y+=(.5+.69*Math.sin(angle)-y)*step;
    }
    const radius=Math.min(w,h)*(.6+s.density/150);
    const glow=c.createRadialGradient(x*w,y*h,0,x*w,y*h,radius);
    glow.addColorStop(0,"#ffffff");
    glow.addColorStop(.22,s.color);
    glow.addColorStop(.63,"#a763ff99");
    glow.addColorStop(1,s.color+"33");
    c.save();
    c.beginPath();
    c.roundRect(3,3,Math.max(0,w-6),Math.max(0,h-6),Math.min(32,s.size));
    c.strokeStyle=glow;
    c.clip();
    for(let i=10;i>0;i--){
      c.globalAlpha=s.opacity/100*(i===1 ? 1 : .071);
      c.lineWidth=i===1 ? 5 : i*i*s.size*.052;
      c.stroke();
    }
    c.restore();
  };
  draw.pointer=(a,b)=>{x=a;y=b;hold=1.3;};
  return draw;
}
