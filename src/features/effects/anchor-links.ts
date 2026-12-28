import { siteTool, toolButton, ui } from "./site-tool.ts";

export function anchorLinks(){
  return siteTool((root,demo,zh,s)=>{
    if(demo){
      root.style.cssText+=";background:#181e39;color:white;padding:17px 22px;border-radius:20px;box-shadow:0 16px 46px #0c0c3344";
      const labels=zh?["出发前准备","沿途风景","住宿指南"]:["Before you go","Scenic stops","Where to stay"];
      labels.forEach((label,i)=>{
        const heading=ui("h2","display:flex;align-items:center;justify-content:space-between;gap:4px;padding:6px 0;margin:0;border-bottom:1px solid #ffffff24;font:650 clamp(16px,5cqw,21px)/1.15 system-ui",label);
        heading.id=["packing","views","stays"][i];root.append(heading);
      });
    }
    const buttons:HTMLButtonElement[]=[];
    const status=ui("span","display:block;font:500 13px/1.4 system-ui");
    status.setAttribute("role","status");
    const manual=ui("input","box-sizing:border-box;width:100%;border-radius:8px;padding:8px;font:14px system-ui;color:#13233d;background:white;border:1px solid #bccce2");
    manual.readOnly=true;
    manual.setAttribute("aria-label",zh?"手动复制段落链接":"Copy section link manually");
    const feedback=ui("div","margin-top:6px");
    feedback.append(status,manual);
    let timer:number|undefined,request=0;
    for(const heading of root.querySelectorAll<HTMLElement>("h2[id],h3[id],h4[id]")){
      if(!heading.id||heading.closest("a,button")||(!demo&&document.getElementById(heading.id)!==heading))continue;
      const label=heading.textContent?.trim();
      const button=toolButton((zh?"复制段落链接 ":"Copy link to ")+label,"#","margin-inline-start:6px;font-size:19px;background:"+(demo?"var(--accent)":s.color)+";color:#17223b;border-radius:9px;vertical-align:middle");
      heading.append(button);buttons.push(button);
      button.onclick=async()=>{
        const id=++request;
        window.clearTimeout(timer);feedback.remove();
        const url=new URL(demo?"https://example.org/trails":location.href);
        url.search="";url.hash=encodeURIComponent(heading.id);
        let copied=false;
        try{await navigator.clipboard.writeText(url.href);copied=true;}catch{}
        if(id!==request||!button.isConnected)return;
        status.textContent=copied?(zh?"链接已复制":"Link copied"):(zh?"请手动复制":"Copy manually");
        manual.hidden=copied;
        if(demo)root.append(feedback);else heading.after(feedback);
        if(copied)timer=window.setTimeout(()=>feedback.remove(),2200);
        else{manual.value=url.href;manual.focus({preventScroll:true});manual.select();}
      };
    }
    return ()=>{
      request++;window.clearTimeout(timer);feedback.remove();
      for(const button of buttons)button.remove();
    };
  });
}
