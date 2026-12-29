import { siteTool, toolButton, ui } from "./site-tool.ts";

export function zoomTarget(width:number,height:number,viewportWidth:number,viewportHeight:number,padding=22){
  if(![width,height,viewportWidth,viewportHeight,padding].every(Number.isFinite)||width<=0||height<=0)return {left:0,top:0,width:0,height:0};
  const availableWidth=Math.max(1,viewportWidth-padding*2),availableHeight=Math.max(1,viewportHeight-padding*2);
  const scale=Math.max(.1,Math.min(availableWidth/width,availableHeight/height,8));
  const nextWidth=width*scale,nextHeight=height*scale;
  return {left:(viewportWidth-nextWidth)/2,top:(viewportHeight-nextHeight)/2,width:nextWidth,height:nextHeight};
}

function restoreAttr(node:HTMLElement,name:string,value:string|null){
  if(value===null)node.removeAttribute(name);else node.setAttribute(name,value);
}

function dropEmptyStyle(node:HTMLElement){
  if(node.getAttribute("style")!=="")return;
  const attribute=node.getAttributeNode("style");if(attribute)node.removeAttributeNode(attribute);
}

export function imageZoom(){
  return siteTool((root,demo,zh,s,paused)=>{
    const accent=demo?"var(--accent)":s.color;
    if(demo){
      root.style.cssText+=";box-sizing:border-box;padding:14px;border-radius:20px;background:#eef3f6;color:#1b3047;box-shadow:0 18px 46px #07162955";
      const picture=ui("img","display:block;width:100%;height:166px;object-fit:cover;border-radius:14px;background:#31556b");
      picture.dataset.srZoom="";
      picture.alt=zh?"傍晚山谷中的湖泊与木屋":"A mountain lake and cabin at dusk";
      const art='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 240"><defs><linearGradient id="s" x2="0" y2="1"><stop stop-color="#ffd596"/><stop offset="1" stop-color="#ca6c7d"/></linearGradient></defs><rect width="480" height="240" fill="url(#s)"/><circle cx="362" cy="56" r="31" fill="#fff1bf"/><path fill="#774c69" d="M0 125L105 33 144 66 189 37 334 139 443 56 480 87V174H0"/><path fill="#224a60" d="M0 126L130 157 250 131 365 151 480 123V240H0"/><path fill="#2b8b94" d="M0 157C130 132 313 189 480 151V240H0"/><path fill="#173a4a" d="M0 177C152 148 304 205 480 168V240H0"/><path fill="#e9e1c4" d="M96 128H178V168H96Z"/><path fill="#874144" d="M82 132L132 91H177L205 133Z"/><path fill="#ffd66e" d="M112 143H131V157H112ZM154 143H174V168H154Z"/><path fill="#102d3c" d="M28 175L57 65 88 177ZM389 182L431 26 470 180ZM431 82L457 161H405Z"/><path stroke="#b8e6de" stroke-width="2.5" d="M220 188h83m15 23h62m-148 4h73M52 208h66"/></svg>';
      picture.src="data:image/svg+xml,"+encodeURIComponent(art);
      root.append(picture,ui("p","margin:10px 2px 0;color:#53677a;font:600 12px/1.35 system-ui",zh?"点按图片放大，再点一次、滚动或按 Esc 返回。":"Click the picture to zoom. Click again, scroll or press Escape to return."));
    }
    const images=new Set<HTMLImageElement>();
    for(const node of root.querySelectorAll<HTMLElement>("[data-sr-zoom]")){
      if(node instanceof HTMLImageElement)images.add(node);
      else for(const image of node.querySelectorAll<HTMLImageElement>("img"))images.add(image);
    }
    if(!images.size)return ()=>{};
    const cleanups:(()=>void)[]=[];
    let overlay:HTMLElement|undefined,source:HTMLImageElement|undefined,closing=false;
    function releaseEvents(){
      document.removeEventListener("keydown",escape);
      window.removeEventListener("wheel",closingEvent);
      window.removeEventListener("touchmove",closingEvent);
      window.removeEventListener("scroll",closingEvent);
      closing=false;
    }
    function close(immediate=false){
      if(!overlay)return;
      if(immediate){
        overlay.remove();overlay=undefined;releaseEvents();return;
      }
      if(closing)return;
      closing=true;
      const layer=overlay,img=source,clone=layer.querySelector<HTMLImageElement>("img[data-sr-zoom-clone]");
      const finish=()=>{
        layer.remove();window.removeEventListener("keydown",escape);
        window.removeEventListener("wheel",closingEvent);window.removeEventListener("touchmove",closingEvent);window.removeEventListener("scroll",closingEvent);
        overlay=undefined;closing=false;
        if(img?.isConnected)img.focus({preventScroll:true});
      };
      if(immediate||paused()||!clone){finish();return;}
      if(!img){finish();return;}
      const current=getComputedStyle(clone).transform;
      const rect=img.getBoundingClientRect(),to=zoomTarget(rect.width,rect.height,innerWidth,innerHeight);
      const transform="translate("+(rect.left-to.left)+"px,"+(rect.top-to.top)+"px) scale("+(rect.width/to.width)+","+(rect.height/to.height)+")";
      clone.getAnimations().forEach(animation=>animation.cancel());
      const back=clone.animate([{transform:current,borderRadius:"14px"},{transform,borderRadius:"9px"}],{duration:230,easing:"cubic-bezier(.2,.75,.2,1)"});
      layer.animate([{opacity:1},{opacity:0}],{duration:200,easing:"ease-out"});
      back.finished.then(finish,finish);
    }
    function escape(event:KeyboardEvent){if(event.key==="Escape")close();}
    function closingEvent(){close();}
    function open(image:HTMLImageElement){
      if(overlay)return;
      const rect=image.getBoundingClientRect();
      if(rect.width<=0||rect.height<=0)return;
      source=image;closing=false;
      const target=zoomTarget(rect.width,rect.height,innerWidth,innerHeight);
      overlay=ui("div","position:fixed;inset:0;z-index:2147483000;background:#07101dea;backdrop-filter:blur(8px)");
      overlay.setAttribute("role","dialog");overlay.setAttribute("aria-modal","true");overlay.setAttribute("aria-label",zh?"放大图片"+(image.alt?"："+image.alt:""):"Zoom image"+(image.alt?": "+image.alt:""));
      const closeButton=toolButton(zh?"关闭图片预览":"Close image preview","×","position:fixed;top:max(14px,env(safe-area-inset-top));right:14px;z-index:1;width:42px;height:42px;border-radius:50%;background:"+accent+";color:#102039;font-size:25px;line-height:1");
      const clone=ui("img","position:fixed;box-sizing:border-box;left:"+target.left+"px;top:"+target.top+"px;width:"+target.width+"px;height:"+target.height+"px;object-fit:contain;border-radius:14px;background:#0d1827;box-shadow:0 28px 80px #000a;user-select:none;pointer-events:none;transform-origin:top left");
      clone.dataset.srZoomClone="";clone.alt="";clone.draggable=false;clone.src=image.currentSrc||image.src;
      const dx=rect.left-target.left,dy=rect.top-target.top,sx=rect.width/target.width,sy=rect.height/target.height;
      overlay.append(clone,closeButton);document.body.append(overlay);
      overlay.onclick=()=>close();
      overlay.animate([{opacity:0},{opacity:1}],{duration:paused()?0:220,easing:"ease-out"});
      clone.animate(
        [{transform:"translate("+dx+"px,"+dy+"px) scale("+sx+","+sy+")",borderRadius:"9px"},{transform:"translate(0px,0px) scale(1,1)",borderRadius:"14px"}],
        {duration:paused()?0:280,easing:"cubic-bezier(.2,.75,.2,1)"}
      );
      document.addEventListener("keydown",escape);
      window.addEventListener("wheel",closingEvent,{passive:true});
      window.addEventListener("touchmove",closingEvent,{passive:true});
      window.addEventListener("scroll",closingEvent,{passive:true});
      closeButton.focus({preventScroll:true});
    }
    for(const image of images){
      const saved={
        role:image.getAttribute("role"),tabindex:image.getAttribute("tabindex"),label:image.getAttribute("aria-label"),
        haspopup:image.getAttribute("aria-haspopup"),style:image.getAttribute("style"),
      };
      if(saved.role===null)image.setAttribute("role","button");
      if(saved.tabindex===null)image.tabIndex=0;
      if(saved.label===null)image.setAttribute("aria-label",zh?"放大图片"+(image.alt?"："+image.alt:""):"Zoom image"+(image.alt?": "+image.alt:""));
      if(saved.haspopup===null)image.setAttribute("aria-haspopup","dialog");
      image.style.cursor="zoom-in";
      const click=(event:MouseEvent)=>{event.preventDefault();event.stopPropagation();open(image);};
      const key=(event:KeyboardEvent)=>{if(event.key==="Enter"||event.key===" "){event.preventDefault();open(image);}};
      image.addEventListener("click",click);image.addEventListener("keydown",key);
      cleanups.push(()=>{
        image.removeEventListener("click",click);image.removeEventListener("keydown",key);
        if(!image.isConnected&&saved.style===null)return;
        restoreAttr(image,"role",saved.role);restoreAttr(image,"tabindex",saved.tabindex);
        restoreAttr(image,"aria-label",saved.label);restoreAttr(image,"aria-haspopup",saved.haspopup);
        restoreAttr(image,"style",saved.style);dropEmptyStyle(image);
      });
    }
    return ()=>{
      close(true);
      for(const cleanup of cleanups)cleanup();
    };
  });
}
