import { siteTool, toolButton, ui } from "./site-tool.ts";

export function codeLanguage(explicit?:string,className?:string){
  const named=explicit?.trim().replace(/[^a-zA-Z0-9+#._-]/g,"").slice(0,24);
  if(named)return named;
  const token=(className??"").split(/\s+/).map(name=>/^(?:language|lang)-([a-zA-Z0-9+#._-]+)$/i.exec(name)?.[1]).find(Boolean);
  return token?.slice(0,24)??"";
}

function restoreStyle(node:HTMLElement,value:string|null){
  if(value!==null){node.setAttribute("style",value);return;}
  node.removeAttribute("style");
  const empty=node.getAttributeNode("style");
  if(empty)node.removeAttributeNode(empty);
}

export function copyCode(){
  return siteTool((root,demo,zh,s)=>{
    const accent=demo?"var(--accent)":s.color;
    const removals:(()=>void)[]=[];
    if(demo){
      root.style.cssText+=";padding:15px;border-radius:20px;background:linear-gradient(145deg,#172840,#241a3b);box-shadow:0 18px 48px #08152c66";
      const pre=ui("pre","margin:0;overflow:auto;color:#eaf2ff;font:500 13px/1.65 ui-monospace,SFMono-Regular,Consolas,monospace");
      pre.dataset.srCode="TypeScript";
      const code=ui("code","","");
      code.textContent="const lake = {\n  quiet: true,\n  sunrise: \"06:12\",\n  trailKm: 4.8,\n};\nexport default lake;";
      pre.append(code);root.append(pre);
    }
    for(const block of demo?[root.querySelector("pre")!]:root.querySelectorAll<HTMLElement>("pre")){
      if(!block||block.closest("[data-sr-code-wrap]"))continue;
      const code=block.querySelector("code")??block;
      const language=codeLanguage(block.dataset.srCode??block.getAttribute("data-sr-code")??undefined,code.className||block.className);
      const originalStyle=block.getAttribute("style");
      const wrapper=ui("div","position:relative;box-sizing:border-box;margin:"+(demo?"0":"12px 0")+";padding-top:42px;overflow:hidden;border-radius:14px;background:#132238;color:#f4f7ff;box-shadow:0 10px 28px #0715283d");
      wrapper.dataset.srCodeWrap="";
      const header=ui("div","position:absolute;z-index:2;top:8px;left:12px;right:8px;display:flex;align-items:center;gap:8px;pointer-events:none");
      const badge=ui("span","min-width:0;margin-right:auto;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#aebed9;font:700 11px/1.2 ui-monospace,SFMono-Regular,Consolas,monospace;letter-spacing:.05em",language);
      badge.hidden=!language;badge.setAttribute("aria-hidden","true");
      const live=ui("span","position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap");
      live.setAttribute("role","status");
      const copyLabel=zh?(language?"复制 "+language+" 代码":"复制代码"):(language?"Copy "+language+" code":"Copy code");
      const button=toolButton(copyLabel,zh?"复制":"Copy","pointer-events:auto;flex:none;min-height:30px;padding:7px 12px;border-radius:9px;background:"+accent+";color:#102039;font-size:13px");
      header.append(badge,live,button);wrapper.append(header);
      block.parentNode?.insertBefore(wrapper,block);wrapper.append(block);
      block.style.overflowX="auto";block.style.maxWidth="100%";block.style.overscrollBehavior="contain";
      let timer:number|undefined,request=0;
      button.onclick=async()=>{
        const id=++request;window.clearTimeout(timer);
        const text=code.textContent??"";
        let copied=false;
        try{
          if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(text);copied=true;}
        }catch{}
        if(!copied&&id===request){
          const selection=window.getSelection(),range=document.createRange();
          range.selectNodeContents(code);selection?.removeAllRanges();selection?.addRange(range);
          try{copied=document.execCommand("copy");}catch{}
        }
        if(id!==request||!button.isConnected)return;
        const message=copied?(zh?"代码已复制":"Code copied"):(zh?"请按 Ctrl+C 复制":"Press Ctrl+C to copy");
        button.textContent=copied?(zh?"已复制":"Copied"):(zh?"请手动复制":"Copy manually");
        button.setAttribute("aria-label",copyLabel+" · "+message);live.textContent=message;
        if(copied)timer=window.setTimeout(()=>{
          if(!button.isConnected)return;
          button.textContent=zh?"复制":"Copy";button.setAttribute("aria-label",copyLabel);live.textContent="";
        },1800);
      };
      removals.push(()=>{
        request++;window.clearTimeout(timer);restoreStyle(block,originalStyle);
        if(wrapper.parentNode)wrapper.replaceWith(block);
      });
    }
    return ()=>{for(const remove of removals)remove();};
  });
}
