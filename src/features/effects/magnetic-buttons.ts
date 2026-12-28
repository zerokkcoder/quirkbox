import type { Draw } from "./runtime.ts";

export function magneticButtons(demo=true): Draw {
  let t=0, x=0, y=0, u=0, v=0, pulse=0, idle=true;
  let motion: Animation | undefined;
  let offset="0px 0px";
  const draw: Draw=(c,w,h,dt,s)=>{
    if(!demo) return;
    if(c.canvas?.parentElement?.querySelector("button[data-sr-magnet],a[data-sr-magnet]")){
      draw.eventOnly=true;
      return;
    }
    const step=dt*s.speed/26;
    t+=step;
    pulse*=Math.exp(-step*5);
    const r=Math.min(w*.153,h*.18,18+s.size*1.6);
    const follow=1-Math.exp(-step*12);
    if(idle){ u=r*.68*Math.cos(t*2); v=r*.44*Math.sin(t*2); }
    x+=(u-x)*follow; y+=(v-y)*follow;
    c.save();
    c.translate(w/2,h/2);
    c.scale(r,r);
    const dx=x/r, dy=y/r;
    const alpha=s.opacity/100;
    for(let i=0;i<s.density;i++){
      const a=i*2.4+s.seed;
      const p=(i*.137+t*.31)%1;
      const radius=1+(1-p)*1.8+pulse;
      c.globalAlpha=alpha*Math.sin(p*Math.PI)*.8;
      c.strokeStyle=s.color; c.lineWidth=.017;
      c.beginPath();
      c.moveTo(radius*2*Math.cos(a),radius*1.23*Math.sin(a));
      c.lineTo((radius-.18)*2*Math.cos(a)+dx*.12,(radius-.18)*1.23*Math.sin(a)+dy*.12); c.stroke();
    }
    c.translate(dx,dy);
    c.globalAlpha=alpha;
    c.scale(1-pulse*.2,1-pulse*.2);
    const fill=c.createLinearGradient(-1,-1,1,1);
    fill.addColorStop(0,"#fffce3"); fill.addColorStop(.46,s.color); fill.addColorStop(1,"#ff824a");
    c.fillStyle=fill; c.strokeStyle="#fff9d6"; c.lineWidth=.035;
    c.beginPath(); c.roundRect(-2,-.84,4,1.68,.84); c.fill(); c.stroke();
    c.strokeStyle="#27162e"; c.lineWidth=.115; c.lineCap="round"; c.lineJoin="round";
    c.beginPath(); c.moveTo(-.61,0); c.lineTo(.61,0);
    c.moveTo(.23,-.38); c.lineTo(.61,0); c.lineTo(.23,.38); c.stroke();
    c.restore();
  };
  draw.eventOnly=!demo;
  draw.reset=()=>{ motion?.cancel(); motion=undefined; };
  draw.pointer=(a,b,pressed,event)=>{
    const target=event && event.target instanceof Element ? event.target.closest("button[data-sr-magnet],a[data-sr-magnet]") : null;
    if(target && !pressed && event && event.pointerType==="mouse"){
      const box=target.getBoundingClientRect();
      const dx=(event.clientX-box.left-box.width/2)*.14;
      const dy=(event.clientY-box.top-box.height/2)*.2;
      const k=Math.max(1,Math.hypot(dx,dy)/7);
      const start=motion?.playState==="running" && (motion.effect as KeyframeEffect).target===target
        ? offset : "0px 0px";
      draw.reset?.();
      offset=`${dx/k}px ${dy/k}px`;
      motion=target.animate([{translate:start},{translate:offset,offset:.22},{translate:"0px 0px"}],
        {duration:620,easing:"ease-out",composite:"add"});
    }
    idle=false;
    const strength=Math.exp(-10*((a-.5)**2+(b-.5)**2));
    u=(a-.5)*210*strength; v=(b-.5)*160*strength;
  };
  draw.burst=(a,b)=>{ draw.pointer?.(a,b); pulse=1; };
  return draw;
}
