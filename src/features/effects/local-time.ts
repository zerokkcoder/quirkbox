import { siteTool, ui } from "./site-tool.ts";

export type LocalTimeMode="date"|"datetime"|"time";

export function formatLocalTime(value:string,mode:LocalTimeMode="datetime",locale?:string,timeZone?:string){
  const date=new Date(value);
  if(Number.isNaN(date.getTime()))return;
  const options:Intl.DateTimeFormatOptions=mode==="time"?
    {hour:"numeric",minute:"2-digit",timeZoneName:"short"}:
    mode==="date"?{year:"numeric",month:"short",day:"numeric"}:
    {year:"numeric",month:"short",day:"numeric",hour:"numeric",minute:"2-digit",timeZoneName:"short"};
  if(timeZone)options.timeZone=timeZone;
  try{return new Intl.DateTimeFormat(locale,options).format(date);}catch{return;}
}

export function localTime(){
  return siteTool((root,demo,zh)=>{
    let placeholders:HTMLElement;
    if(demo){
      root.style.cssText+=";box-sizing:border-box;padding:16px;border-radius:20px;background:linear-gradient(145deg,#123840,#102238);color:#f2f8ff;box-shadow:0 18px 48px #06152966";
      const zone=Intl.DateTimeFormat().resolvedOptions().timeZone||"Local";
      const head=ui("div","display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:12px");
      head.append(
        ui("strong","font:700 16px/1.2 system-ui",zh?"活动时间":"Event times"),
        ui("span","color:#a9cbd3;font:600 11px/1.3 system-ui",(zh?"浏览器时区 · ":"Browser zone · ")+zone)
      );
      placeholders=ui("div","display:grid;gap:8px");root.append(head,placeholders);
      const rows=zh?[["开场","2026-07-04T13:30:00Z",""],["线上答疑","2026-07-05T09:00:00Z","time"]]:[["Opening","2026-07-04T13:30:00Z",""],["Live questions","2026-07-05T09:00:00Z","time"]];
      for(const [label,value,mode] of rows){
        const row=ui("div","display:flex;align-items:center;justify-content:space-between;gap:12px;padding:9px 11px;border-radius:11px;background:#ffffff10");
        const time=ui("time","color:#a9e9ef;font:600 13px/1.25 system-ui",zh?"按访客本地时间":"Visitor local time");
        time.dateTime=value;time.dataset.srLocalTime=mode;row.append(ui("span","font:500 13px/1.25 system-ui",label),time);placeholders.append(row);
      }
    }
    const targets=Array.from(root.querySelectorAll<HTMLTimeElement>("time[data-sr-local-time][datetime]"));
    if(!targets.length)return ()=>{};
    const changed:{node:HTMLTimeElement,text:string}[]=[];
    for(const node of targets){
      if(node.childElementCount)continue;
      const mode=(node.dataset.srLocalTime||"datetime") as LocalTimeMode;
      if(!["date","datetime","time"].includes(mode))continue;
      const value=formatLocalTime(node.dateTime,mode);
      if(!value)continue;
      changed.push({node,text:node.textContent??""});node.textContent=value;
    }
    return ()=>{for(const {node,text} of changed)node.textContent=text;};
  });
}
