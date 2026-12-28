import type { Draw } from "./runtime.ts";
import { particles } from "./particles.ts";

export function pageSnap(){return pageWipe(false);}
export function pageBurn(){return pageWipe(true);}

function pageWipe(fire:boolean): Draw {
  let t=0, age=4, seed=-1;
  let dust:ReturnType<typeof particles>=[];
  function progress(p:number){
    return Math.min(1,p/.43,(1-p)/.4);
  }
  function edge(u:number,q:number){
    const wave=Math.sin(u*17+seed)*.041+Math.sin(u*59)*.022+Math.cos(u*179+seed)*.014;
    return 1-q*((fire?1.1:.5)+wave);
  }
  function outline(q:number,point:(x:number,y:number)=>void){
    point(0,0);
    for(let i=0;i<=96;i++){
      const u=i/96, v=edge(u,q);
      point(fire?u:v,fire?v:u);
    }
    point(fire?1:0,fire?0:1);
  }
  const draw: Draw=(c,w,h,dt,s)=>{
    if(seed!==s.seed)dust=particles(seed=s.seed);
    const step=dt*s.speed/25;
    age+=step; t+=step;
    const live=!!c.canvas?.closest?.("[data-sr-widget]");
    const p=live?age:Math.min(1,age/3);
    const q=progress(p);
    const r=live?1:Math.min(w/380,h/268,.54+s.size*.041);
    const a=live?w:276,b=live?h:178;
    c.save(); c.globalAlpha=s.opacity/100;
    if(!live){
      c.translate(w*.5,h*.5);c.scale(r,r);c.rotate(fire?-.09:.05);c.translate(-a/2,-b/2);
      c.save(); c.beginPath(); c.moveTo(0,0); outline(q,(x,y)=>c.lineTo(x*a,y*b)); c.clip();
      c.fillStyle=fire?"#ffedbd":"#fff7e6"; c.beginPath(); c.roundRect(0,0,a,b,10); c.fill();
      if(fire){
        const zh=c.canvas?.ownerDocument?.documentElement.lang.startsWith("zh");
        c.fillStyle="#86472d"; c.font="italic bold 28px Georgia"; c.fillText(zh?"亲爱的朋友，":"Dear friend,",23,43);
        c.fillStyle="#ae7451";
        for(let i=0;i<5;i++)c.fillRect(23,61+13*i,170+45*Math.cos(i*7),3);
        c.fillStyle="#a42832";c.beginPath();c.ellipse(227,130,25,25,0,0,7);c.fill();
        c.fillStyle="#ffcb93";c.font="bold 26px Georgia";c.fillText("S",220,139);
      } else {
        const sky=c.createLinearGradient(0,0,0,160);
        sky.addColorStop(0,"#20264e"); sky.addColorStop(.7,"#835eb0"); sky.addColorStop(1,s.color);
        c.fillStyle=sky;c.fillRect(8,8,260,148);
        c.fillStyle="#fff1ad";c.beginPath();c.ellipse(82,62,31,31,0,0,7);c.fill();
        for(const f of dust.slice(0,46)){c.fillStyle="#fff6de";c.fillRect(12+f.x*250,12+f.y*94,2*f.depth,2);}
        for(let i=0;i<3;i++){
          c.fillStyle=["#745797","#403663","#171e40"][i];
          c.beginPath();c.moveTo(8,156);
          for(let x=8;x<=268;x+=4)c.lineTo(x,95+i*19+17*Math.cos(x*.029+i*2));
          c.lineTo(268,156);c.fill();
        }
      }
      c.restore();
    }
    const unit=live?Math.min(1.6,Math.min(a,b)/120)*(.4+s.size/40):1;
    if(fire && q>0){
      for(const [color,width] of [["#741717",12],[s.color,7],["#fff7aa",2]] as const){
        c.strokeStyle=color;c.lineWidth=width*unit;c.beginPath();
        for(let i=0;i<=96;i++)c.lineTo(i*a/96,edge(i/96,q)*b);
        c.stroke();
      }
    }
    for(let i=0;i<s.density;i++){
      const f=dust[i], drift=(t*.48+f.y)%1;
      const u=f.x,v=edge(u,q);
      const d=q>0?Math.min(q*1.7,f.depth)*drift:drift*.12;
      const x=fire?u*a+Math.sin(t*3+f.phase)*d*26:(v+d*.68)*a;
      const y=fire?(v-d*.68)*b:(u-d*.3)*b;
      c.save(); c.translate(x,y); c.rotate(f.phase+drift*5);
      c.globalAlpha=s.opacity/100*(1-drift)*(live?Math.min(1,q*6):1);
      const size=unit*(1+f.depth*(q>0?7:3));
      c.fillStyle=i%3?s.color:fire?"#fffab0":"#fff6d4";
      c.fillRect(-size/2,-size/2,size,fire?size*2:size);
      c.restore();
    }
    c.restore();
  };
  draw.burst=()=>{age=0;};
  draw.install=(layer,s,reduced)=>{
    if(reduced)return ()=>{};
    let frame=0, mask:Animation|undefined;
    function clear(){
      cancelAnimationFrame(frame); mask?.cancel(); mask=undefined; layer.replaceChildren();
    }
    function play(e:MouseEvent){
      if(!(e.target instanceof Element)||!e.target.closest(fire?"[data-sr-burn]":"[data-sr-snap]"))return;
      const panel=document.querySelector<HTMLElement>("[data-sr-target]");
      if(!panel)return;
      const rect=panel.getBoundingClientRect();
      if(!rect.width||!rect.height)return;
      clear();
      const canvas=document.createElement("canvas");
      const ctx=canvas.getContext("2d");
      if(!ctx)return;
      const pad=Math.min(160,rect.height*.5), width=rect.width+pad, height=rect.height+pad;
      const ratio=Math.min(devicePixelRatio,2,2048/width,2048/height);
      canvas.width=Math.ceil(width*ratio);canvas.height=Math.ceil(height*ratio);
      canvas.style.cssText="position:absolute;width:"+width+"px;height:"+height+"px";
      layer.append(canvas); ctx.scale(ratio,ratio); ctx.translate(0,pad);
      const duration=Math.max(1200,Math.min(5000,75000/s.speed));
      seed=s.seed; dust=particles(seed);
      const frames=[0,.43,.6,1].map(p=>{
        const points:string[]=[];
        outline(progress(p),(x,y)=>points.push(x*100+"% "+y*100+"%"));
        return {offset:p,clipPath:"polygon("+points.join(",")+")"};
      });
      const effect=panel.animate(frames,duration);
      mask=effect; effect.onfinish=()=>{if(mask===effect)clear();};
      const tick=()=>{
        if(!panel.isConnected||effect.playState==="finished"||effect.playState==="idle"){clear();return;}
        const box=panel.getBoundingClientRect();
        canvas.style.left=box.left+"px";canvas.style.top=box.top-pad+"px";
        age=Math.min(1,Number(effect.currentTime)/duration); t=age*3;
        ctx.clearRect(0,-pad,width,height);
        draw(ctx,rect.width,rect.height,0,s);
        frame=requestAnimationFrame(tick);
      };
      tick();
    }
    function escape(e:KeyboardEvent){if(e.key==="Escape")clear();}
    document.addEventListener("click",play);
    document.addEventListener("keydown",escape);
    window.addEventListener("resize",clear);
    return ()=>{
      clear();
      document.removeEventListener("click",play);
      document.removeEventListener("keydown",escape);
      window.removeEventListener("resize",clear);
    };
  };
  return draw;
}
