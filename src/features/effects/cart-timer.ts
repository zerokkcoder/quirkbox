import { siteTool, toolButton, ui } from "./site-tool.ts";

export function cartTimer(){
  return siteTool((root,demo,zh,s,paused)=>{
    const target=demo?root:root.querySelector<HTMLElement>("[data-sr-cart-timer]");
    if(!target)return ()=>{};
    const seconds=demo?300:Number(target.dataset.srCartTimer);
    if(!Number.isSafeInteger(seconds)||seconds<1||seconds>86400)return ()=>{};
    const key="starrudder.cart.v1."+(target.dataset.srCartKey||"default");
    let end=Date.now()+seconds*1000;
    if(!demo)try{
      const stored=sessionStorage.getItem(key);
      if(stored===null)sessionStorage.setItem(key,String(end));
      else if(/^\d+$/.test(stored)&&Number.isSafeInteger(+stored))end=+stored;
      else return ()=>{};
    }catch{return ()=>{};}
    const accent=demo?"var(--accent)":s.color;
    const card=ui("div","box-sizing:border-box;max-width:390px;margin:auto;padding:20px;border-radius:20px;color:#fff;background:#291930;box-shadow:0 14px 44px #1f091855;font:600 15px/1.4 system-ui");
    const label=ui("div","color:#ffdcca",zh?"购物车剩余时间":"Time left in cart");
    label.setAttribute("role","status");
    const line=ui("div","display:flex;gap:8px;align-items:center;justify-content:space-between;margin:10px 0 14px;flex-wrap:wrap");
    const clock=ui("span","font:700 "+(demo?"clamp(32px,12cqw,52px)":"32px")+"/1.1 system-ui;font-variant-numeric:tabular-nums;letter-spacing:.02em");
    clock.setAttribute("role","timer");
    const track=ui("div","height:7px;background:#ffffff26;overflow:hidden;border-radius:8px");
    const fill=ui("div","height:100%;background:"+accent+";transform-origin:left");
    track.append(fill);line.append(clock);card.append(label,line,track);target.append(card);
    let timer:number|undefined,last=Date.now();
    function tick(){
      const now=Date.now();
      if(demo&&paused())end+=now-last;
      last=now;
      const left=Math.max(0,Math.ceil((end-now)/1000));
      const pad=(v:number)=>String(v).padStart(2,"0");
      const text=(left>=3600?pad(Math.floor(left/3600))+":":"")+pad(Math.floor(left/60)%60)+":"+pad(left%60);
      if(clock.textContent!==text)clock.textContent=text;
      fill.style.transform="scaleX("+Math.min(1,left/seconds)+")";
      if(!left){
        label.textContent=zh?"计时已结束":"Time expired";
        window.clearInterval(timer);
      }
    }
    if(demo){
      const restart=toolButton(zh?"重新计时":"Restart","↻","background:"+accent+";color:#321933;border-radius:50%;width:40px;height:40px;font-size:23px");
      const title=label.textContent;
      restart.onclick=()=>{label.textContent=title;last=Date.now();end=last+seconds*1000;start();};
      line.append(restart);end-=87000;
    }
    function start(){
      window.clearInterval(timer);
      timer=window.setInterval(tick,250);
      tick();
    }
    start();
    return ()=>{window.clearInterval(timer);card.remove();};
  });
}
