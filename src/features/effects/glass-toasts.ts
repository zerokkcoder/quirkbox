import type { Draw } from "./runtime.ts";

export function glassToasts(): Draw {
  const marks=[new Path2D("M-9 0 L-3 6 10 -7"),new Path2D("M-10 0 H10 M0 -10 V10"),new Path2D("M0 9 C-20 -5 -5 -13 0 -6 C5 -13 20 -5 0 9")];
  let t=0, n=0, age=.8;
  const draw: Draw=(c,w,h,dt,s)=>{
    t+=dt*s.speed/25; age+=dt*s.speed/25;
    if(age>=2.7){age%=2.7;n++;}
    const r=Math.min(w/330,h/246,.56+s.size*.038);
    const labels=c.canvas?.ownerDocument?.documentElement.lang.startsWith("zh")
      ? ["已保存","有新动态","已点赞"] : ["Saved","New update","Liked"];
    c.save(); c.translate(w/2,h/2); c.scale(r,r);
    const enter=Math.max(0,1-age*2.3)**3;
    for(let i=2;i>=0;i--){
      const k=(n+i)%3;
      c.save(); c.translate(i===0?enter*84:0,(i-1-enter)*72);
      c.globalAlpha=s.opacity/100*(i===0?1-enter:1-i*.12);
      const accent=[s.color,"#8bcaff","#ff9cc1"][k];
      const g=c.createLinearGradient(-139,-30,139,30);
      g.addColorStop(0,"#121935dc");g.addColorStop(.8,"#243356b8");g.addColorStop(1,accent+"98");
      c.beginPath(); c.roundRect(-139,-30,278,60,19);
      c.fillStyle=g; c.fill(); c.strokeStyle="#ffffff80"; c.lineWidth=1; c.stroke();
      c.save(); c.translate(-108,0);
      c.fillStyle=accent; c.beginPath(); c.ellipse(0,0,18,18,0,0,7); c.fill();
      c.strokeStyle="#17223a"; c.lineWidth=3; c.lineCap="round"; c.stroke(marks[k]); c.restore();
      c.fillStyle="#ffffff"; c.font="bold 16px system-ui"; c.fillText(labels[k],-76,-1);
      c.fillStyle="#ffffff70"; c.fillRect(-76,9,87+12*k,4);
      c.fillStyle=accent; c.fillRect(-112,27,224*(1-age/2.7),2);
      for(let j=0;j<s.density;j++){
        const a=j*2.4+s.seed+t;
        c.fillRect(106+Math.cos(a)*(8+j%13),Math.sin(a)*(8+j%13),1.7,1.7);
      }
      c.restore();
    }
    c.restore();
  };
  draw.burst=()=>{n++;age=0;};
  draw.install=(_,s,reduced)=>{
    // The hosted overlay is aria-hidden, so keep the live region outside it.
    const stack=document.createElement("div");
    stack.setAttribute("role","status");
    stack.style.cssText="position:fixed;top:max(16px,env(safe-area-inset-top));right:16px;display:grid;gap:8px;width:min(320px,90vw);pointer-events:none;z-index:2147483001";
    document.body.append(stack);
    const timers=new Map<HTMLElement,number>();
    function remove(card:HTMLElement){
      window.clearTimeout(timers.get(card)); timers.delete(card); card.remove();
    }
    function show(event:Event){
      if(!(event.target instanceof Element))return;
      const text=event.target.closest("[data-sr-toast]")?.getAttribute("data-sr-toast")?.trim();
      if(!text)return;
      if(stack.childElementCount===3)remove(stack.lastElementChild as HTMLElement);
      const card=document.createElement("div");
      card.style.cssText="position:relative;overflow:hidden;overflow-wrap:anywhere;padding:16px 20px;border:1px solid #ffffff55;border-radius:18px;color:white;background:#101933dc;box-shadow:0 8px 32px #03143c26;font:600 15px/1.45 system-ui";
      card.style.backdropFilter="blur("+s.size+"px)";
      card.style.opacity=String(s.opacity/100);
      card.textContent=text.slice(0,160);
      const line=document.createElement("div");
      line.style.cssText="position:absolute;inset:auto 0 0;height:3px;transform-origin:left";
      line.style.background=s.color;
      card.append(line); stack.prepend(card);
      const duration=Math.max(3500,Math.min(10000,3500+text.length*50));
      if(!reduced){
        line.animate([{transform:"scaleX(1)"},{transform:"scaleX(0)"}],{duration,fill:"forwards"});
        card.animate([{translate:"0 -12px",opacity:0},{translate:"0 0",opacity:s.opacity/100,offset:.08},{opacity:s.opacity/100,offset:.9},{opacity:0}],duration);
      }
      timers.set(card,window.setTimeout(()=>remove(card),duration));
    }
    document.addEventListener("click",show);
    return ()=>{
      document.removeEventListener("click",show);
      for(const timer of timers.values())window.clearTimeout(timer);
      stack.remove();
    };
  };
  return draw;
}
