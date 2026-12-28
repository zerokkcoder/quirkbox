import { siteTool, toolButton, ui } from "./site-tool.ts";

export function countFormat(text:string){
  const match=/^([^0-9.,+-]*)([+-]?)(\d{1,3}(?:,\d{3})+|\d+)(\.\d{1,6})?([^0-9.,]*)$/.exec(text);
  if(!match)return;
  const [,prefix,sign,whole,fraction="",suffix]=match;
  const digits=fraction.slice(1);
  const units=Number(whole.replaceAll(",","")+digits);
  if(!Number.isSafeInteger(units))return;
  const format=new Intl.NumberFormat("en-US",{useGrouping:whole.includes(","),minimumFractionDigits:digits.length,maximumFractionDigits:digits.length});
  return (progress:number)=>progress>=1?text:prefix+sign+format.format(Math.floor(units*progress)/10**digits.length)+suffix;
}

export function countUp(){
  return siteTool((root,demo,zh,s,paused)=>{
    const replay=toolButton(zh?"重新播放":"Replay",zh?"↻  重播":"↻  Replay","background:#ffffff19;color:white;margin-top:18px;padding:7px 15px");
    if(demo){
      root.style.cssText+=";padding:23px 10px;background:#0d2826;color:white;text-align:center;border-radius:20px;box-shadow:0 18px 46px #08192755";
      const row=ui("div","display:flex;justify-content:space-evenly;gap:4px");
      const labels=zh?["访客","好评率","销售额"]:["Visitors","Positive","Sales"];
      ["2,400","98.5%","$1.2M"].forEach((text,i)=>{
        const item=ui("div","flex:1;font:500 13px system-ui;color:#c4dbd3");
        const value=ui("div","font:700 clamp(17px,6.6cqw,34px)/1.3 system-ui;letter-spacing:-.04em;color:var(--accent);font-variant-numeric:tabular-nums;margin-bottom:4px",text);
        value.dataset.srCount="";
        item.append(value,labels[i]);row.append(item);
      });
      root.append(row,replay);
    }
    const starts=new Map<Element,()=>void>();
    const cleanup:(()=>void)[]=[];
    const observer=new IntersectionObserver(entries=>{
      for(const entry of entries)if(entry.isIntersecting){
        observer.unobserve(entry.target);
        starts.get(entry.target)?.();
      }
    });
    for(const target of root.querySelectorAll<HTMLElement>("[data-sr-count]")){
      const node=target.firstChild;
      if(target.childNodes.length!==1||!(node instanceof Text))continue;
      const format=countFormat(node.data);
      if(!format)continue;
      const holder=ui("span","display:inline-grid;vertical-align:baseline");
      const real=ui("span","grid-area:1/1;opacity:0");
      const visual=ui("span","grid-area:1/1");
      visual.setAttribute("aria-hidden","true");
      let frame=0;
      function restore(){
        cancelAnimationFrame(frame);
        if(holder.parentNode===target)holder.replaceWith(real.firstChild!);
      }
      const start=()=>{
        restore();
        if(paused()||node.parentNode!==target)return;
        node.replaceWith(holder);real.append(node);holder.append(real,visual);
        const began=performance.now();
        const tick=()=>{
          const progress=(performance.now()-began)/Math.max(600,37500/s.speed);
          if(progress>=1||paused()){restore();return;}
          visual.textContent=format(1-(1-progress)**3);
          frame=requestAnimationFrame(tick);
        };
        tick();
      };
      starts.set(target,start);observer.observe(target);cleanup.push(restore);
    }
    replay.onclick=()=>{for(const start of starts.values())start();};
    return ()=>{observer.disconnect();for(const restore of cleanup)restore();};
  });
}
