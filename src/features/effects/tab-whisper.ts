import { siteTool, toolButton, ui } from "./site-tool.ts";

export function safeFaviconUrl(value:string|undefined,base:string){
  if(!value)return;
  try{
    const url=new URL(value,base),origin=new URL(base);
    if(value.startsWith("data:"))return /^data:image\/(?:svg\+xml|png|gif|webp|x-icon)/i.test(value)?url.href:undefined;
    if(!["http:","https:"].includes(url.protocol)||url.username||url.password)return;
    if(url.protocol==="http:"&&url.origin!==origin.origin)return;
    return url.href;
  }catch{return;}
}

export function tabWhisper(){
  return siteTool((root,demo,zh,s)=>{
    const accent=demo?"var(--accent)":s.color;
    if(demo){
      root.style.cssText+=";box-sizing:border-box;padding:15px;border-radius:20px;background:linear-gradient(145deg,#f7f9fc,#e7edf6);color:#203147;box-shadow:0 18px 46px #09162c55";
      const tab=ui("div","display:flex;align-items:center;gap:7px;min-width:0;padding:9px 11px;border-radius:12px;background:#d8e1ee;box-shadow:inset 0 1px 0 #ffffffaa");
      const icon=ui("span","display:grid;place-items:center;flex:none;width:23px;height:23px;border-radius:7px;background:"+accent+";color:#14263d;font:800 11px/1 system-ui","S");
      const title=ui("span","min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:650 13px/1.25 system-ui",zh?"湖岸手记":"Field notes");
      tab.append(icon,title);root.append(tab);
      const copy=ui("p","margin:12px 0 10px;color:#506176;font:500 13px/1.45 system-ui",zh?"访客切换到别的标签页时，让标题替你轻轻提醒。也可以改成自己的文案和图标。":"When a visitor switches tabs, the title can quietly call them back. Use your own message and icon when it fits.");
      const button=toolButton(zh?"预览切到其他标签页":"Preview another tab",zh?"预览离开":"Preview away","padding:8px 12px;border-radius:10px;background:"+accent+";color:#14263d;font-size:12.5px");
      root.append(copy,button);
      let away=false;
      button.setAttribute("aria-pressed","false");
      button.onclick=()=>{
        away=!away;button.setAttribute("aria-pressed",String(away));
        title.textContent=away?(zh?"回来看看！湖边的风还在等你。":"Come back! The lake is still waiting."):(zh?"湖岸手记":"Field notes");
        icon.textContent=away?"↩":"S";icon.style.background=away?"#ffbd88":accent;
        button.textContent=away?(zh?"回到当前标签页":"Return to this tab"):(zh?"预览离开":"Preview away");
      };
      return ()=>{button.onclick=null;};
    }
    const config=root.querySelector<HTMLElement>("[data-sr-tab-whisper]");
    const message=config?.getAttribute("data-sr-tab-whisper")?.trim()||(zh?"回来看看！":"Come back!");
    const iconAttr=config?.getAttribute("data-sr-tab-icon")?.trim();
    const builtIn="data:image/svg+xml,"+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="16" fill="'+s.color+'"/><path d="M32 15v22M32 47h.1" stroke="#102039" stroke-width="7" stroke-linecap="round"/></svg>');
    const iconUrl=iconAttr==="auto"?builtIn:safeFaviconUrl(iconAttr,location.href);
    let originalTitle:string|undefined,icon:HTMLLinkElement|undefined,disabled:{link:HTMLLinkElement,rel:string}[]=[];
    function restore(){
      if(originalTitle===undefined)return;
      document.title=originalTitle;originalTitle=undefined;
      icon?.remove();icon=undefined;
      for(const {link,rel} of disabled)link.setAttribute("rel",rel);
      disabled=[];
    }
    function away(){
      if(originalTitle!==undefined)return;
      originalTitle=document.title;document.title=message;
      if(!iconUrl)return;
      disabled=Array.from(document.querySelectorAll<HTMLLinkElement>('link[rel~="icon"]')).map(link=>({link,rel:link.getAttribute("rel")??"icon"}));
      for(const {link} of disabled)link.setAttribute("rel","sr-disabled-icon");
      icon=document.createElement("link");icon.rel="icon";icon.href=iconUrl;icon.dataset.srTabWhisperIcon="";
      document.head.append(icon);
    }
    const visibility=()=>{if(document.hidden)away();else restore();};
    window.addEventListener("blur",away);window.addEventListener("focus",restore);document.addEventListener("visibilitychange",visibility);
    return ()=>{
      window.removeEventListener("blur",away);window.removeEventListener("focus",restore);document.removeEventListener("visibilitychange",visibility);
      restore();
    };
  });
}
