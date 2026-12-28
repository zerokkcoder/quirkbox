import type { Draw } from "./runtime.ts";

export function markerHighlight(): Draw {
  let t=.45;
  const draw: Draw=(c,w,h,dt,s)=>{
    t=(t+dt*s.speed/25)%3.6;
    const p=1-Math.max(0,1-t/1.62)**2;
    const r=Math.min(w/375,h/245,.5+s.size*.043);
    const zh=c.canvas?.ownerDocument?.documentElement.lang.startsWith("zh");
    c.save(); c.translate(w/2,h/2); c.scale(r,r); c.rotate(-.052);
    c.globalAlpha=s.opacity/100;
    c.fillStyle="#14313566";c.beginPath();c.roundRect(-144,-86,298,194,12);c.fill();
    c.fillStyle="#fff9e6";c.beginPath();c.roundRect(-149,-94,298,194,12);c.fill();
    c.fillStyle="#aec9c861";
    for(let i=-3;i<=3;i++)c.fillRect(-148,i*25,296,1);
    c.fillStyle="#ff989890";c.fillRect(-118,-94,2,194);
    c.fillStyle="#385063";c.font="bold 13px system-ui";c.fillText(zh?"01    /    笔记":"01    /    NOTES",-98,-56);
    for(let i=0;i<s.density;i++){
      const y=2+Math.sin(i*13+s.seed)*9;
      c.fillStyle=s.color+"75"; c.beginPath(); c.moveTo(-105,y);
      c.lineTo(-105+225*p,y-3); c.lineTo(-111+225*p,y+9); c.lineTo(-111,y+12); c.fill();
    }
    c.fillStyle="#202a38";c.font="bold 33px system-ui";
    c.fillText(zh?"记住这一刻":"Remember",-98,12,211);
    c.fillStyle="#5275798c";c.fillRect(-98,47,188,4);c.fillRect(-98,62,119,4);
    c.translate(-105+225*p,12-12*Math.sin(t*2)**2); c.rotate(.58);
    c.fillStyle="#26334a"; c.fillRect(-8,-33,16,28);
    c.fillStyle=s.color; c.beginPath(); c.roundRect(-13,-103,26,79,5); c.fill();
    c.fillRect(-6,-9,12,10);c.fillStyle="#ffffff90";c.fillRect(-9,-96,4,62);
    c.fillStyle="#304052"; c.fillRect(-13,-42,26,4);
    c.restore();
  };
  draw.burst=()=>{t=0;};
  draw.install=(_,s,reduced)=>{
    const strokes=new Map<Element,Animation>();
    function paint(el:Element){
      strokes.get(el)?.cancel();
      const alpha=Math.round(s.opacity*1.76).toString(16).padStart(2,"0");
      const finish={backgroundImage:"linear-gradient(176deg, transparent 15%, "+s.color+alpha+" 18% 88%, transparent 91%)",
        backgroundPosition:"left bottom",backgroundRepeat:"no-repeat",backgroundSize:"100% "+(30+s.size*1.5)+"%"};
      strokes.set(el,el.animate([{...finish,backgroundSize:"0% "+(30+s.size*1.5)+"%"},finish],
        {duration:reduced?0:Math.min(2000,18000/s.speed),fill:"forwards",easing:"ease-out"}));
    }
    const observer=new IntersectionObserver(entries=>{
      for(const entry of entries)if(entry.isIntersecting){observer.unobserve(entry.target);paint(entry.target);}
    });
    const targets=document.querySelectorAll("[data-sr-marker]");
    function replay(e:Event){if(!reduced && e.currentTarget instanceof Element)paint(e.currentTarget);}
    for(const el of targets){observer.observe(el);el.addEventListener("pointerenter",replay);}
    return ()=>{
      observer.disconnect();
      for(const el of targets)el.removeEventListener("pointerenter",replay);
      for(const animation of strokes.values())animation.cancel();
    };
  };
  return draw;
}
