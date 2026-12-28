import type { Draw } from "./runtime.ts";
import { particles } from "./particles.ts";

export function countdownParts(now: Date, midnight: boolean) {
  const target=midnight
    ? new Date(now.getFullYear(),now.getMonth(),now.getDate()+1)
    : new Date(now.getFullYear()+1,0,1);
  const seconds=Math.ceil((+target-+now)/1000);
  return [Math.floor(seconds/86400),Math.floor(seconds/3600)%24,Math.floor(seconds/60)%60,seconds%60];
}

export function flipCountdown(): Draw {
  let minX=0, minY=0;
  let midnight=false, t=0, seed=-1, age=1, checked=Date.now();
  let digits=countdownParts(new Date(checked),midnight), previous=digits;
  let sparks: ReturnType<typeof particles>=[];
  const draw: Draw=(c,w,h,dt,s)=>{
    if(seed!==s.seed) sparks=particles(seed=s.seed);
    t+=dt*s.speed/25;
    age+=dt;
    const now=Date.now();
    if(dt && Math.floor(now/1000)!==Math.floor(checked/1000)){
      previous=digits; checked=now;
      digits=countdownParts(new Date(now),midnight);
      age=0;
    }
    const small=c.canvas?.parentElement?.style.position==="fixed";
    const r=Math.min(w/392,h/205,(small?.6:1.75)*(.4+s.size/40));
    minX=small?1-385*r/w:0; minY=small?1-185*r/h:0;
    c.save(); c.globalAlpha=s.opacity/100;
    c.translate(small?w-199*r:w/2,small?h-102*r:h/2); c.scale(r,r);
    for(let i=0;i<s.density;i++){
      const p=sparks[i], x=p.x*376-188, y=(p.y*200+200-t*15*p.depth%200)%200-100;
      c.fillStyle=i%2?s.color:"#fff8dd";
      c.fillRect(x,y,p.depth*3,p.depth*4);
    }
    c.textAlign="center";
    c.fillStyle=s.color; c.font="bold 17px system-ui";
    c.fillText(midnight?"00 : 00":String(new Date(checked).getFullYear()+1),0,-63);
    for(let i=0;i<4;i++){
      c.save(); c.translate((i-1.5)*92,0);
      function half(n:number,top:boolean,scale=1){
        c.save(); c.scale(1,scale);
        c.beginPath(); c.roundRect(-43,top?-46:1,86,45,5); c.clip();
        c.fillStyle=top?"#30334c":"#131629"; c.fill();
        c.font="bold "+(n>99?43:61)+"px system-ui";
        c.fillStyle=s.color; c.fillText(String(n).padStart(2,"0"),0,n>99?15:21,72); c.restore();
      }
      const p=age/.42;
      half(digits[i],true);
      if(p<1 && previous[i]!==digits[i]){
        half(previous[i],false);
        if(p<.5) half(previous[i],true,Math.cos(p*Math.PI));
        else half(digits[i],false,-Math.cos(p*Math.PI));
      } else half(digits[i],false);
      c.fillStyle="#b3bbd4";
      for(const side of [-1,1])c.fillRect(side*39-2,-5,4,10);
      c.fillStyle="#fff7df"; c.font="bold 16px system-ui";
      c.fillText("DHMS"[i],0,70); c.restore();
    }
    c.restore();
  };
  draw.burst=(x,y)=>{
    if(x<minX || y<minY)return;
    midnight=!midnight;
    checked=Date.now(); age=0; previous=digits;
    digits=countdownParts(new Date(checked),midnight);
  };
  return draw;
}
