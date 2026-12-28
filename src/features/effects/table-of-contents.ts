import { siteTool, toolButton, ui } from "./site-tool.ts";

let tocSequence=0;

export function tableOfContents(){
  return siteTool((root,demo,zh,s,paused)=>{
    const placeholder=demo?ui("nav",""):root.querySelector<HTMLElement>("[data-sr-toc]");
    const target=demo?ui("article",""):root.querySelector<HTMLElement>("[data-sr-toc-content]");
    if(!placeholder||!target)return ()=>{};
    if(demo){
      root.style.cssText+=";position:relative;box-sizing:border-box;padding:10px 12px;border-radius:20px;background:#f9f8f3;color:#17253b;box-shadow:0 16px 44px #0b172c38;font:500 12px/1.35 system-ui";
      placeholder.dataset.srToc="";
      placeholder.setAttribute("aria-label",zh?"演示文章目录":"Demo table of contents");
      target.style.cssText="min-width:0;color:#1a2a3f;font:500 11.5px/1.35 system-ui";
      const sections=zh?["出发之前","湖岸小径"]:["Before you go","Lakeside trail"];
      for(const title of sections){
        target.append(ui("h2","margin:0 0 2px;font:700 16px/1.15 Georgia,serif",title),ui("p","margin:0 0 8px;color:#596a7b",zh?"带好水和轻便外套，留意沿途路标。":"Bring water and a light jacket."));
      }
      root.append(placeholder,target);
    }
    const headings=Array.from(target.querySelectorAll<HTMLElement>("h2,h3,h4")).filter(heading=>!heading.hidden&&!heading.closest("[hidden],[aria-hidden=true],[data-sr-widget]")&&!!heading.textContent?.replace(/\s+/g," ").trim());
    if(!headings.length)return ()=>{};
    const accent=demo?"var(--accent)":s.color;
    const card=ui("div","box-sizing:border-box;max-width:100%;border:1px solid #dfe4ec;border-radius:12px;background:#fffefa;color:#1c2d43;padding:8px 9px;box-shadow:0 8px 24px #12233b24;font:500 11.5px/1.3 system-ui;overflow:auto;overscroll-behavior:contain");
    const header=ui("div","display:flex;align-items:center;gap:5px;margin-bottom:4px");
    const title=ui("strong","margin-right:auto;font:700 12px/1.2 system-ui;letter-spacing:.01em",zh?"目录":"Contents");
    header.append(title);
    let sideMode=!demo&&placeholder.dataset.srToc==="side";
    let inlineButton:HTMLButtonElement|undefined,sideButton:HTMLButtonElement|undefined;
    if(demo){
      const modes=ui("div","display:flex;gap:4px");
      inlineButton=toolButton(zh?"页内":"Inline",zh?"页内":"Inline","min-width:0;min-height:24px;padding:3px 5px;font-size:10.5px;border-radius:6px");
      sideButton=toolButton(zh?"侧栏":"Side",zh?"侧栏":"Side","min-width:0;min-height:24px;padding:3px 5px;font-size:10.5px;border-radius:6px");
      modes.append(inlineButton,sideButton);header.append(modes);
    }
    const list=ui("ol","list-style:none;margin:0;padding:0;display:grid;gap:2px");
    card.append(header,list);placeholder.append(card);
    const created:string[]=[],links:HTMLAnchorElement[]=[],linked:{heading:HTMLElement,link:HTMLAnchorElement}[]=[];
    function layout(){
      if(inlineButton&&sideButton){
        title.hidden=sideMode;
        inlineButton.setAttribute("aria-pressed",String(!sideMode));sideButton.setAttribute("aria-pressed",String(sideMode));
        inlineButton.style.background=!sideMode?accent:"#eef1f6";inlineButton.style.color="#17253b";
        sideButton.style.background=sideMode?accent:"#eef1f6";sideButton.style.color="#17253b";
      }
      if(!demo){
        card.style.position=sideMode?"fixed":"relative";
        card.style.width=sideMode?"min(240px,calc(100vw - 32px))":"100%";
        if(sideMode){card.style.right="16px";card.style.top="max(16px,env(safe-area-inset-top))";card.style.zIndex="2147483000";card.style.maxHeight="min(65dvh,520px)";}
        return;
      }
      card.style.cssText="box-sizing:border-box;max-width:100%;border:1px solid #dfe4ec;border-radius:12px;background:#fffefa;color:#1c2d43;padding:8px 9px;box-shadow:0 8px 24px #12233b24;font:500 11.5px/1.3 system-ui;overflow:auto;overscroll-behavior:contain;"+(sideMode?"position:absolute;top:48px;right:12px;width:min(170px,46%);max-height:200px;z-index:2":"position:relative;width:100%");
      root.style.paddingRight=sideMode?"46%":"12px";
      root.style.minHeight=sideMode?"158px":"0";
    }
    for(const heading of headings){
      let id=heading.id;
      if(!id){
        do{id="sr-toc-"+(++tocSequence);}while(document.getElementById(id));
        heading.id=id;created.push(id);
      }else if(document.getElementById(id)!==heading)continue;
      const level=Number(heading.tagName.slice(1))-2;
      const link=ui("a","display:block;padding:4px 6px;border-left:2px solid transparent;border-radius:6px;color:#33465c;text-decoration:none;overflow-wrap:anywhere;line-height:1.25",heading.textContent?.replace(/\s+/g," ").trim()??"");
      link.href="#"+encodeURIComponent(id);link.style.marginInlineStart=(Math.max(0,level)*11)+"px";
      const item=ui("li","min-width:0");item.append(link);list.append(item);links.push(link);linked.push({heading,link});
      link.addEventListener("click",event=>{
        setActive(links.indexOf(link));
        if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
        event.preventDefault();
        heading.scrollIntoView({behavior:paused()?"auto":"smooth",block:demo?"nearest":"start"});
        if(!demo)try{history.pushState(null,"","#"+encodeURIComponent(id));}catch{}
      });
    }
    if(!links.length){card.remove();return ()=>{};}
    let active=-1,frame=0;
    function setActive(next:number){
      if(next===active)return;
      links[active]?.removeAttribute("aria-current");links[active]?.style.removeProperty("background");links[active]?.style.removeProperty("border-left-color");links[active]?.style.removeProperty("font-weight");
      active=next;
      const link=links[active];if(!link)return;
      link.setAttribute("aria-current","location");link.style.background="#edf2fa";link.style.borderLeftColor=accent;link.style.fontWeight="700";
    }
    function update(){
      frame=0;
      if(demo)return;
      const threshold=Math.min(150,innerHeight*.28);let next=-1;
      for(const [i,{heading}] of linked.entries()){
        if(heading.getClientRects().length&&heading.getBoundingClientRect().top<=threshold)next=i;
      }
      if(next<0&&linked[0]?.heading.getBoundingClientRect().top<innerHeight*.75)next=0;
      if(innerHeight+window.scrollY>=document.documentElement.scrollHeight-2)next=linked.length-1;
      setActive(next);
    }
    function schedule(){if(!frame&&!demo)frame=requestAnimationFrame(update);}
    sideButton?.addEventListener("click",()=>{sideMode=true;layout();});
    inlineButton?.addEventListener("click",()=>{sideMode=false;layout();});
    window.addEventListener("scroll",schedule,{passive:true});
    window.addEventListener("resize",schedule,{passive:true});
    layout();setActive(0);schedule();
    return ()=>{
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll",schedule);window.removeEventListener("resize",schedule);
      card.remove();
      for(const id of created){const heading=document.getElementById(id);if(heading)heading.removeAttribute("id");}
      if(demo){root.style.paddingRight="12px";root.style.minHeight="0";}
    };
  });
}
