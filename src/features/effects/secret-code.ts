import type { Draw } from "./runtime.ts";
import { particles } from "./particles.ts";

export function secretCode(): Draw {
  const star=new Path2D("M0 -44 L13 -15 44 -12 21 10 27 38 0 24 -27 38 -21 10 -44 -12 -13 -15Z");
  const keys=["↑","↑","↓","↓","←","→","←","→","B","A"];
  let t=0, age=3, seed=-1;
  let dust:ReturnType<typeof particles>=[];
  const draw: Draw=(c,w,h,dt,s)=>{
    if(seed!==s.seed)dust=particles(seed=s.seed);
    const step=dt*s.speed/25;
    t+=step; age+=step;
    const r=Math.min(w/348,h/248,.5+s.size*.041);
    const p=Math.min(1,age/2);
    c.save(); c.translate(w/2,h/2); c.scale(r,r);
    c.globalAlpha=s.opacity/100;
    for(let i=0;i<s.density;i++){
      const f=dust[i], a=f.phase+t*.32;
      const d=58+f.depth*52+Math.sin(p*Math.PI)*57;
      c.save(); c.translate(Math.cos(a)*d*1.22,Math.sin(a)*d*.75-19);
      c.rotate(a+t); c.fillStyle=[s.color,"#6bedff","#fa76da","#fff"][i%4];
      c.fillRect(-2,-2,5*f.depth+1,3+(1-p)*9); c.restore();
    }
    c.save(); c.translate(0,-22+3*Math.sin(t*3));
    const size=1+.48*Math.sin(Math.PI*p);
    c.scale(size,size); c.rotate(.12*Math.sin(t*2)+Math.PI*2*(1-p)**4);
    for(const [y,scale,color] of [[4,1,"#b85822"],[0,1,s.color],[0,.72,"#fff6b1"]] as const){
      c.save(); c.translate(0,y); c.scale(scale,scale); c.fillStyle=color; c.fill(star); c.restore();
    }
    c.fillStyle="#502555";
    for(const x of [-8,8]){c.beginPath(); c.ellipse(x,1,2.5,5,0,0,7); c.fill();}
    c.restore();
    c.textAlign="center"; c.font="bold 18px system-ui";
    keys.forEach((key,i)=>{
      const x=(i-4.5)*31, on=age<2 || i<=Math.floor(t*4)%11;
      c.beginPath();c.roundRect(x-14,65,28,34,6);c.fillStyle="#160f37";c.fill();
      c.beginPath();c.roundRect(x-14,61,28,33,6);c.fillStyle=on?s.color:"#574392";c.fill();
      c.fillStyle=on?"#26183b":"#fff"; c.fillText(key,x,84);
    });
    c.restore();
  };
  draw.burst=()=>{age=0;};
  draw.install=(layer,s,reduced)=>{
    const code=["arrowup","arrowup","arrowdown","arrowdown","arrowleft","arrowright","arrowleft","arrowright","b","a"];
    let index=0,last=0,taps=0,start=0,button:Element|null=null;
    let timer=0;
    function unlock(){
      index=taps=0;
      window.clearTimeout(timer);
      const badge=document.createElement("div");
      badge.textContent="★";
      badge.style.cssText="position:absolute;top:40%;left:50%;translate:-50% -50%;line-height:1;text-shadow:0 4px 0 #a64c23,0 0 28px #ffdc6f";
      badge.style.color=s.color; badge.style.fontSize=52+s.size*2+"px";
      layer.style.opacity=String(s.opacity/100);
      layer.replaceChildren(badge);
      if(!reduced){
        badge.animate([{transform:"scale(0) rotate(-120deg)"},{transform:"scale(1.2)",offset:.3},{transform:"scale(1)"}],650);
        for(const f of particles(s.seed).slice(0,s.density)){
          const spark=document.createElement("div");
          spark.style.cssText="position:absolute;top:40%;left:50%;width:7px;height:11px;border-radius:2px";
          spark.style.background=f.y>.5?s.color:"#85eaff";
          layer.append(spark);
          const x=Math.cos(f.phase)*f.depth*42, y=Math.sin(f.phase)*f.depth*42;
          spark.animate([{transform:"scale(0)"},{transform:"translate("+x+"vmin,"+y+"vmin) rotate(300deg)",offset:.6},
            {transform:"translate("+x*1.25+"vmin,"+(y+12)+"vmin) rotate(540deg)",opacity:0}],{duration:1400,fill:"forwards"});
        }
      }
      timer=window.setTimeout(()=>layer.replaceChildren(),1800);
    }
    function key(e:KeyboardEvent){
      if(e.repeat)return;
      if(e.isComposing||e.ctrlKey||e.altKey||e.metaKey||e.defaultPrevented||
        e.composedPath().some(el=>el instanceof HTMLElement && (el.isContentEditable||el.matches("input,textarea,select,[role=textbox]")))){
        index=0; return;
      }
      if(e.timeStamp-last>3000)index=0;
      last=e.timeStamp;
      const k=e.key.toLowerCase();
      if(k===code[index])index++;
      else index=k===code[0]?(index===2?2:1):0;
      if(index===code.length)unlock();
    }
    function tap(e:MouseEvent){
      const target=e.target instanceof Element && e.target.closest("[data-sr-secret]");
      if(!target){taps=0;return;}
      if(!taps||button!==target||e.timeStamp-start>3000){button=target;start=e.timeStamp;taps=0;}
      if(++taps===5)unlock();
    }
    document.addEventListener("keydown",key);
    document.addEventListener("click",tap);
    return ()=>{
      document.removeEventListener("keydown",key);
      document.removeEventListener("click",tap);
      window.clearTimeout(timer);
    };
  };
  return draw;
}
