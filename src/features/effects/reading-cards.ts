import { siteTool, ui } from "./site-tool.ts";

function readingCard(note:boolean){
  return siteTool((root,demo,zh,s,paused)=>{
    const accent=demo?"var(--accent)":s.color;
    const card=ui("div","box-sizing:border-box;overflow-wrap:anywhere;border-radius:13px;background:#15243a;color:#fff;box-shadow:0 10px 28px #06112640;font:500 14px/1.4 system-ui;"+(demo?"width:100%;margin-top:12px":"position:fixed;z-index:2147483000;width:min(330px,100vw - 24px);max-height:45dvh;overflow:auto;overscroll-behavior:contain"));
    card.setAttribute("role","tooltip");
    card.id="sr-tip-"+Math.random().toString(36).slice(2);
    card.hidden=true;
    const body=ui("div","padding:12px 15px");
    const title=ui("strong","display:block;margin-bottom:4px;color:"+accent);
    const description=ui("div","");
    body.append(title,description);card.append(body);
    const img=ui("img","display:block;width:100%;height:96px;object-fit:cover;border-radius:13px 13px 0 0");
    img.alt="";img.referrerPolicy="no-referrer";img.onerror=()=>img.remove();
    if(demo){
      root.style.cssText+=";padding:18px;background:"+(note?"#fff4de":"#f7faff")+";border-radius:19px;box-shadow:0 14px 42px #10152344";
      const row=ui("div","display:flex;flex-wrap:wrap;align-items:center;gap:8px;font:700 clamp(16px,5cqw,21px) Georgia,serif");
      const labels=note?(zh?["潮汐","月相"]:["Tides","Moon phases"]):(zh?["山湖指南","松林小径"]:["Lake guide","Pine trail"]);
      const summaries=note?(zh?["月球与太阳的引力共同影响潮汐。","一个朔望月约为 29.53 天。"]:["The Moon and Sun both influence the tides.","A lunar cycle lasts about 29.53 days."]):(zh?["沿湖步道与日落观景点。","穿过松林的两公里步道。"]:["Lake walks and sunset viewpoints.","A two-kilometre walk under the pines."]);
      labels.forEach((label,i)=>{
        const link=ui("a","color:#21466a;text-decoration:underline;text-underline-offset:4px",label+(note?" ["+(i+1)+"]":" ↗"));
        link.href="#ref-"+i;link.dataset.srPreview=summaries[i];
        row.append(link);
      });
      if(!note)card.prepend(ui("div","height:48px;border-radius:13px 13px 0 0;background:radial-gradient(circle at 72% 42%,#fffac6 0 12px,transparent 13px),linear-gradient(155deg,#165960 32%,transparent 32%),linear-gradient(25deg,#287583 40%,transparent 40%),linear-gradient(#91dae3,#ffe0ae 68%,#32899b 68%)"));
      root.append(row);
    }
    const links=root.querySelectorAll<HTMLAnchorElement>(demo?"a":note?"a[data-sr-note][href]":"a[data-sr-preview][href]");
    const controller=new AbortController();
    const options={signal:controller.signal};
    let active:HTMLAnchorElement|undefined,previous:string|null=null,delay:number|undefined;
    function close(){
      window.clearTimeout(delay);
      if(active){
        if(previous===null)active.removeAttribute("aria-describedby");
        else active.setAttribute("aria-describedby",previous);
      }
      active=undefined;card.hidden=true;
    }
    function position(){
      if(!active||demo)return;
      const rect=active.getBoundingClientRect();
      const x=Math.max(12,Math.min(innerWidth-card.offsetWidth-12,rect.left));
      const y=rect.bottom+card.offsetHeight+10<innerHeight?rect.bottom+8:rect.top-card.offsetHeight-8;
      card.style.left=x+"px";card.style.top=Math.max(8,y)+"px";
    }
    function leave(){
      window.clearTimeout(delay);
      if(!demo)delay=window.setTimeout(close,160);
    }
    card.onpointerenter=()=>window.clearTimeout(delay);card.onpointerleave=leave;
    root.append(card);
    for(const link of links){
      if(!demo&&(link.origin!==location.origin||!/^https?:$/.test(link.protocol)))continue;
      let text=link.dataset.srPreview;
      if(note&&!demo){
        if(!link.hash||link.pathname!==location.pathname||link.search!==location.search)continue;
        try{text=document.getElementById(decodeURIComponent(link.hash.slice(1)))?.textContent?.trim();}catch{continue;}
      }
      if(!text?.trim())continue;
      const summary=text;
      const show=()=>{
        window.clearTimeout(delay);
        if(active===link)return;
        close();active=link;previous=link.getAttribute("aria-describedby");
        link.setAttribute("aria-describedby",((previous||"")+" "+card.id).trim());
        title.textContent=(note?(zh?"脚注 ":"Note "):"")+link.textContent?.trim();
        description.textContent=summary;
        img.remove();
        if(!note&&link.dataset.srImageSrc)try{
          const url=new URL(link.dataset.srImageSrc,location.href);
          if(url.origin===location.origin&&/^https?:$/.test(url.protocol)&&!url.username&&!url.password){
            img.src=url.href;card.prepend(img);
          }
        }catch{}
        card.hidden=false;card.scrollTop=0;position();
        if(!paused())card.animate([{opacity:0,translate:"0 4px"},{opacity:1,translate:"0 0"}],180);
      };
      link.addEventListener("pointerenter",show,options);
      link.addEventListener("pointerleave",leave,options);
      link.addEventListener("focus",show,options);
      link.addEventListener("blur",leave,options);
      if(demo||note)link.addEventListener("click",e=>{
        if(!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey){e.preventDefault();show();}
      },options);
      if(demo&&!active)show();
    }
    document.addEventListener("keydown",e=>{if(e.key==="Escape")close();},options);
    document.addEventListener("pointerdown",e=>{
      if(active&&!e.composedPath().includes(active)&&!e.composedPath().includes(card))close();
    },options);
    if(!demo){
      window.addEventListener("resize",position,options);
      window.addEventListener("scroll",e=>{if(e.target!==card)close();},{...options,capture:true});
    }
    return ()=>{controller.abort();close();card.remove();};
  });
}

export function linkPreview(){return readingCard(false);}
export function footnotes(){return readingCard(true);}
