import { siteTool, toolButton, ui } from "./site-tool.ts";

export function quoteFragment(text:string,max=300){
  // shortcut: share links cover at most 300 selected characters; upgrade to server-backed anchors for longer exact ranges.
  const value=text.replace(/\s+/g," ").trim().slice(0,max);
  return value?"#:~:text="+encodeURIComponent(value).replace(/-/g,"%2D"):"";
}

export function quoteShare(){
  return siteTool((root,demo,zh,s)=>{
    const target=demo?ui("article",""):root.querySelector<HTMLElement>("[data-sr-quote-share]");
    if(!target)return ()=>{};
    const article=target;
    if(demo){
      root.style.cssText+=";position:relative;box-sizing:border-box;padding:11px 14px;border-radius:20px;background:#fffaf1;color:#203149;box-shadow:0 18px 46px #16162c4d;font:500 11.5px/1.42 Georgia,serif";
      target.dataset.srQuoteShare="";
      target.style.cssText="user-select:text";
      target.append(
        ui("h3","margin:0 0 5px;font:700 17px/1.2 Georgia,serif",zh?"湖边的一个下午":"An afternoon by the lake"),
        ui("p","margin:0 0 6px",zh?"风从松林间吹下来，湖面收起最后一束光。我们沿着木栈道慢慢走。":"Wind came down through the pines as the lake gathered the last light. We followed the boardwalk slowly."),
        ui("p","margin:0",zh?"选中一句，复制文字，或生成回到这句话的链接。":"Select any sentence to copy it, or link back to those exact words.")
      );
      root.append(target);
    }
    const accent=demo?"var(--accent)":s.color;
    const bar=ui("div","box-sizing:border-box;display:flex;flex-wrap:wrap;align-items:center;gap:6px;width:max-content;max-width:"+(demo?"100%":"min(340px,calc(100vw - 20px))")+";padding:7px;border-radius:13px;background:#14253d;color:#f6f9ff;box-shadow:0 12px 32px #07152866;z-index:2147483000;"+(demo?"position:absolute":"position:fixed"));
    bar.setAttribute("role","toolbar");bar.setAttribute("aria-label",zh?"引用与分享":"Quote and share");
    const copyQuote=toolButton(zh?"复制所选引用":"Copy selected quote",zh?"复制引用":"Copy quote","padding:7px 10px;border-radius:9px;background:"+accent+";color:#13233b;font-size:12.5px");
    const copyLink=toolButton(zh?"复制所选文字的链接":"Copy link to selected text",zh?"复制链接":"Copy link","padding:7px 10px;border-radius:9px;background:#ffffff18;color:#f6f9ff;font-size:12.5px");
    const manual=ui("input","box-sizing:border-box;width:220px;max-width:100%;border:0;border-radius:8px;padding:7px 8px;background:#fff;color:#17283e;font:500 12px/1.2 system-ui");
    manual.readOnly=true;manual.hidden=true;manual.setAttribute("aria-label",zh?"手动复制链接":"Copy link manually");
    const live=ui("span","position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap");
    live.setAttribute("role","status");live.setAttribute("aria-live","polite");
    bar.append(copyQuote,copyLink,manual,live);
    let quote="",lastRect:DOMRect|undefined,request=0;
    const timers:number[]=[];
    function selection(){
      const scope=root.getRootNode() as ShadowRoot&{getSelection?:()=>Selection|null};
      return scope.getSelection?.()??window.getSelection();
    }
    function place(rect:DOMRect){
      if(!bar.isConnected)return;
      lastRect=rect;
      const base=demo?root.getBoundingClientRect():{left:0,top:0};
      const width=bar.offsetWidth,height=bar.offsetHeight;
      const limit=demo?root.clientWidth-width-8:innerWidth-width-8;
      const left=Math.max(8,Math.min(Math.max(8,limit),rect.left+rect.width/2-width/2-base.left));
      const above=rect.top-height-10-base.top;
      bar.style.left=left+"px";bar.style.top=Math.max(8,above<8?rect.bottom+10-base.top:above)+"px";
    }
    function reset(button:HTMLButtonElement,text:string,label:string){
      button.textContent=text;button.setAttribute("aria-label",label);
    }
    function update(){
      const selected=selection();
      const range=selected?.rangeCount?selected.getRangeAt(0):undefined;
      const inside=selected&&range&&article.contains(selected.anchorNode)&&article.contains(selected.focusNode);
      const text=inside?selected.toString().replace(/\s+/g," ").trim():"";
      if(!text&&bar.matches(":focus-within"))return;
      quote=text;
      if(!quote){bar.remove();return;}
      if(!bar.isConnected)root.append(bar);
      manual.hidden=true;live.textContent="";
      const rect=range?.getBoundingClientRect();
      if(rect&&(rect.width||rect.height))place(rect);else if(lastRect)place(lastRect);
    }
    async function copy(text:string,button:HTMLButtonElement,original:string,label:string,done:string,message:string,reveal:boolean){
      const id=++request;let copied=false;
      try{copied=!!navigator.clipboard?.writeText;if(copied)await navigator.clipboard.writeText(text);}catch{}
      if(id!==request||!bar.isConnected)return;
      if(!copied&&reveal){manual.value=text;manual.hidden=false;manual.focus({preventScroll:true});manual.select();}
      button.textContent=copied?done:(reveal&&!copied?zh?"请手动复制":"Copy manually":zh?"请按 Ctrl+C":"Press Ctrl+C");
      button.setAttribute("aria-label",label+" · "+message);live.textContent=message;
      if(lastRect)place(lastRect);
      if(copied){
        const timer=window.setTimeout(()=>{
          if(button.isConnected)reset(button,original,label);
        },1900);
        timers.push(timer);
      }
    }
    copyQuote.onpointerdown=e=>{if(e.pointerType==="mouse")e.preventDefault();};
    copyLink.onpointerdown=e=>{if(e.pointerType==="mouse")e.preventDefault();};
    copyQuote.onclick=()=>copy(
      quote,copyQuote,zh?"复制引用":"Copy quote",zh?"复制所选引用":"Copy selected quote",
      zh?"已复制引用":"Quote copied",zh?"引用已复制":"Quote copied",false
    );
    copyLink.onclick=()=>{
      const base=demo?"https://example.org/lake-guide":location.origin+location.pathname+location.search;
      const url=base+quoteFragment(quote);
      copy(url,copyLink,zh?"复制链接":"Copy link",zh?"复制所选文字的链接":"Copy link to selected text",
        zh?"已复制链接":"Link copied",zh?"链接已复制":"Link copied",true);
    };
    function escape(event:KeyboardEvent){if(event.key==="Escape"){quote="";bar.remove();}}
    function reposition(){if(bar.isConnected&&lastRect)place(lastRect);}
    document.addEventListener("selectionchange",update);
    document.addEventListener("keydown",escape);
    window.addEventListener("resize",reposition);
    if(demo)update();
    return ()=>{
      request++;
      for(const timer of timers)window.clearTimeout(timer);
      document.removeEventListener("selectionchange",update);document.removeEventListener("keydown",escape);
      window.removeEventListener("resize",reposition);
      copyQuote.onclick=null;copyLink.onclick=null;bar.remove();
    };
  });
}
