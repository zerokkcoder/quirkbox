import { siteTool, ui } from "./site-tool.ts";

const carbonGramsPerGb=0.396*442;

export function transferredBytes(entries:ReadonlyArray<{transferSize?:number}>){
  return entries.reduce((total,entry)=>{
    const size=entry.transferSize;
    return total+(typeof size==="number"&&Number.isFinite(size)&&size>0?size:0);
  },0);
}

export function carbonEstimate(bytes:number){
  if(!Number.isFinite(bytes)||bytes<=0)return 0;
  return bytes/1_000_000_000*carbonGramsPerGb;
}

function sizeLabel(bytes:number){
  if(bytes>=1_000_000)return (bytes/1_000_000).toFixed(2)+" MB";
  if(bytes>=1_000)return (bytes/1_000).toFixed(bytes>=100_000?0:1)+" KB";
  return Math.round(bytes)+" B";
}

export function carbonMeter(){
  return siteTool((root,demo,zh)=>{
    let placeholder:HTMLElement|undefined;
    if(demo){
      root.style.cssText+=";box-sizing:border-box;padding:18px;border-radius:20px;background:radial-gradient(circle at 85% 15%,#2e7665,transparent 46%),#102f32;color:#f3fff9;box-shadow:0 18px 48px #061f2266";
      const title=ui("div","font:700 clamp(20px,6cqw,28px)/1.15 Georgia,serif",zh?"页面碳足迹":"Page carbon footprint");
      const copy=ui("p","max-width:35ch;margin:7px 0 14px;color:#c2ded4;font:500 13px/1.45 system-ui",zh?"根据浏览器这次实际传输的资源体积，估算加载页面的碳排放。":"Estimates the emissions from the resources this browser actually transferred for the page.");
      placeholder=ui("div","margin-top:12px");placeholder.dataset.srCarbon="";root.append(title,copy,placeholder);
    }
    const hosts=demo?[placeholder!]:Array.from(root.querySelectorAll<HTMLElement>("[data-sr-carbon]"));
    let fallback:HTMLElement|undefined;
    if(!hosts.length&&!demo){
      fallback=ui("div","position:fixed;left:14px;bottom:max(14px,env(safe-area-inset-bottom));z-index:2147483000;max-width:calc(100vw - 28px)");
      fallback.dataset.srCarbonFallback="";root.append(fallback);hosts.push(fallback);
    }
    if(!hosts.length)return ()=>{};
    const entries=[
      ...performance.getEntriesByType("navigation"),
      ...performance.getEntriesByType("resource"),
    ] as Array<{transferSize?:number}>;
    const bytes=transferredBytes(entries),grams=carbonEstimate(bytes);
    const amount=grams===0?"0.00":grams<.01?grams.toFixed(3):grams<1?grams.toFixed(2):grams.toFixed(1);
    const badges:HTMLElement[]=[];
    for(const host of hosts){
      const badge=ui("div","display:inline-flex;align-items:center;gap:9px;box-sizing:border-box;max-width:100%;padding:8px 12px;border:1px solid #c6dfd3;border-radius:999px;background:#f4fbf6;color:#173b33;box-shadow:0 8px 22px #0d2a2633;font:600 12px/1.25 system-ui");
      badge.dataset.srCarbonBadge="";badge.dataset.srCarbonValue=grams.toFixed(3);
      const leaf=ui("span","width:8px;height:8px;flex:none;border-radius:50%;background:#51a86c;box-shadow:0 0 0 4px #51a86c20");
      const text=ui("div","min-width:0;display:grid;gap:2px");
      text.append(
        ui("strong","font:700 12px/1.2 system-ui","≈ "+amount+" g CO₂e"),
        ui("span","overflow-wrap:anywhere;color:#527068;font:500 10.5px/1.25 system-ui",zh?"按本次传输 "+sizeLabel(bytes)+" 估算":"Estimated from "+sizeLabel(bytes)+" transferred")
      );
      badge.append(leaf,text);
      badge.title=zh?"按 Resource Timing 的 transferSize 与 Sustainable Web Design 2022 模型估算；缓存和跨源限制可能使数值偏低。":"Estimated from Resource Timing transferSize with the Sustainable Web Design 2022 model. Caching and cross-origin limits can make this lower.";
      host.append(badge);badges.push(badge);
    }
    return ()=>{for(const badge of badges)badge.remove();fallback?.remove();};
  });
}
