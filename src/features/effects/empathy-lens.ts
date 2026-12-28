import { siteTool, toolButton, ui } from "./site-tool.ts";

export function empathyLens(){
  return siteTool((root,demo,zh,s)=>{
    const target=demo?ui("div",""):root.querySelector<HTMLElement>("[data-sr-lens]");
    if(!target)return ()=>{};
    const controls=ui("div","display:flex;align-items:center;gap:8px;box-sizing:border-box;"+(demo?"margin-bottom:12px":"position:fixed;right:12px;bottom:max(12px,env(safe-area-inset-bottom));background:#18273b;padding:10px;box-shadow:0 6px 26px #10203544;border-radius:18px;max-width:94vw;z-index:2147483000"));
    const select=ui("select","font:600 14px system-ui;cursor:pointer;background:#fff;color:#16283e;border:0;border-radius:10px;min-width:0;flex:1;padding:10px");
    select.setAttribute("aria-label",zh?"视觉模拟":"Vision simulation");
    const reset=toolButton(zh?"还原":"Reset",zh?"还原":"Reset","padding:10px 14px;background:"+(demo?"var(--accent)":s.color)+";color:#171e34");
    controls.append(select,reset);
    const names=zh?["原始视图","红色盲","绿色盲","蓝色盲","灰度","模糊","低对比度"]:["Original","Protanopia","Deuteranopia","Tritanopia","Grayscale","Blur","Low contrast"];
    for(const label of names)select.append(ui("option","",label));
    if(demo){
      root.style.cssText+=";background:#142339;color:white;padding:18px;border-radius:20px;box-shadow:0 14px 40px #08122355";
      const swatches=ui("div","display:flex;gap:5px;margin:5px 0 10px");
      for(const color of ["#ed5867","#ffa739","#f1df43","#5ac76c","#27c4ce","#4d87ff","#a762e4"]){
        swatches.append(ui("span","flex:1;border-radius:8px;height:35px;background:"+color));
      }
      const label=ui("div","font:600 13px system-ui;color:#f4f6ff",zh?"原图":"Original");
      target.append(ui("div","font:600 13px system-ui;color:#f4f6ff",zh?"模拟效果":"Simulation"),swatches);
      root.append(controls,label,swatches.cloneNode(true),target);
    }else root.append(controls);
    const ns="http://www.w3.org/2000/svg";
    const svg=document.createElementNS(ns,"svg");
    svg.style.cssText="position:absolute;width:0;height:0;pointer-events:none";
    svg.setAttribute("aria-hidden","true");
    const filter=document.createElementNS(ns,"filter");
    filter.id="sr-lens-"+Math.random().toString(36).slice(2);
    const matrix=document.createElementNS(ns,"feColorMatrix");
    matrix.setAttribute("type","matrix");filter.append(matrix);svg.append(filter);root.append(svg);
    // Machado, Oliveira & Fernandes (2009), severity 1.0 in linear RGB.
    const values=[
      ".152286 1.052583 -.204868 0 0 .114503 .786281 .099216 0 0 -.003882 -.048116 1.051998 0 0",
      ".367322 .860646 -.227968 0 0 .280085 .672501 .047413 0 0 -.011820 .042940 .968881 0 0",
      "1.255528 -.076749 -.178779 0 0 -.078411 .930809 .147602 0 0 .004733 .691367 .303900 0 0"
    ];
    const originalStyle=target.getAttribute("style");
    const original=target.style.filter;
    const priority=target.style.getPropertyPriority("filter");
    const apply=()=>{
      const index=select.selectedIndex;
      if(index>=1&&index<=3)matrix.setAttribute("values",values[index-1]+" 0 0 0 1 0");
      const mode=index<=3?"url(#"+filter.id+")":["grayscale(1)","blur(2px)","contrast(.45)"][index-4];
      target.style.setProperty("filter",index?mode:original,priority);
    };
    const restore=()=>{select.selectedIndex=0;apply();};
    function escape(e:KeyboardEvent){if(e.key==="Escape")restore();}
    select.onchange=apply;reset.onclick=restore;
    if(demo){select.selectedIndex=2;apply();}
    document.addEventListener("keydown",escape);
    return ()=>{
      document.removeEventListener("keydown",escape);
      restore();controls.remove();svg.remove();
      if(originalStyle===null){
        // Chromium can retain an empty style attribute after CSSOM access.
        target.removeAttribute("style");
        const emptyStyle=target.getAttributeNode("style");
        if(emptyStyle)target.removeAttributeNode(emptyStyle);
      }else target.setAttribute("style",originalStyle);
    };
  });
}
