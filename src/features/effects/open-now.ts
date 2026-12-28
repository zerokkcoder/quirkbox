import { siteTool, ui } from "./site-tool.ts";

export function isOpen(hours:string, now:string) {
  if(!/^([01]\d|2[0-3]):[0-5]\d-([01]\d|2[0-3]):[0-5]\d$/.test(hours))return;
  const [start,end]=hours.split("-");
  if(start===end)return;
  return start<end ? now>=start && now<end : now>=start || now<end;
}

export function openNow(){
  return siteTool((root,demo,zh,s)=>{
    const target=demo?root:root.querySelector<HTMLElement>("[data-sr-hours]");
    const hours=demo?"08:00-18:00":target?.dataset.srHours;
    const zone=demo?"Asia/Shanghai":target?.dataset.srZone;
    if(!target||!hours||!zone||isOpen(hours,"00:00")===undefined)return ()=>{};
    let clock:Intl.DateTimeFormat;
    try{
      clock=new Intl.DateTimeFormat("en-GB",{hour:"2-digit",minute:"2-digit",hourCycle:"h23",timeZone:zone});
    }catch{return ()=>{};}
    const card=ui("div","box-sizing:border-box;width:min(100%,364px);margin:auto;border-radius:21px;padding:19px 22px;background:#102d2a;color:#fff;font:600 14px/1.4 system-ui;box-shadow:0 16px 40px #00181244");
    const row=ui("div","display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap");
    const badge=ui("span","border-radius:20px;padding:6px 11px;color:#122d23");
    badge.setAttribute("role","status");
    const time=ui("span","font:700 34px/1.2 system-ui;font-variant-numeric:tabular-nums;letter-spacing:-1px");
    row.append(time,badge);
    card.append(row,ui("div","margin:12px 0 4px;border-top:1px solid #ffffff30;padding-top:12px;color:#b7e6d4",zone),
      ui("div","font-weight:500",(zh?"每日营业  ":"Daily  ")+hours.replace("-"," – ")));
    target.append(card);
    const show=(now:string)=>{
      const open=isOpen(hours,now);
      if(time.textContent!==now)time.textContent=now;
      badge.style.background=open?(demo?"var(--accent)":s.color):"#ffcd96";
      const text=open?(zh?"● 营业中":"● Open now"):(zh?"已打烊":"Closed");
      if(badge.textContent!==text)badge.textContent=text;
    };
    if(demo){
      const slider=ui("input","display:block;cursor:pointer;width:100%;margin:16px 0 2px;accent-color:var(--accent)");
      slider.type="range";slider.max="1439";slider.value="630";
      slider.setAttribute("aria-label",zh?"模拟门店时间":"Simulate local time");
      function change(){
        const n=slider.valueAsNumber;
        const now=String(Math.floor(n/60)).padStart(2,"0")+":"+String(n%60).padStart(2,"0");
        slider.setAttribute("aria-valuetext",now);
        show(now);
      }
      slider.oninput=change;card.append(slider);change();
      return ()=>card.remove();
    }
    const tick=()=>show(clock.format(new Date()));
    tick();
    const timer=window.setInterval(tick,1000);
    return ()=>{window.clearInterval(timer);card.remove();};
  });
}
