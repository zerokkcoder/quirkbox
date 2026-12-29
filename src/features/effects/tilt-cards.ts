import { siteTool, ui } from "./site-tool.ts";

type Saved={value:string,priority:string};

export function tiltVector(x:number,y:number,max=10){
  const nx=Math.min(1,Math.max(0,Number.isFinite(x)?x:.5)),ny=Math.min(1,Math.max(0,Number.isFinite(y)?y:.5));
  return {rotateX:(.5-ny)*max,rotateY:(nx-.5)*max,shadowX:(.5-nx)*18,shadowY:(.5-ny)*18};
}

function save(node:HTMLElement,property:string):Saved{
  return {value:node.style.getPropertyValue(property),priority:node.style.getPropertyPriority(property)};
}

function restore(node:HTMLElement,property:string,saved:Saved){
  if(saved.value)node.style.setProperty(property,saved.value,saved.priority);
  else node.style.removeProperty(property);
}

function restoreStyle(node:HTMLElement,value:string|null){
  if(value!==null){node.setAttribute("style",value);return;}
  node.removeAttribute("style");
  const empty=node.getAttributeNode("style");if(empty)node.removeAttributeNode(empty);
}

export function tiltCards(){
  return siteTool((root,demo,zh,s,paused)=>{
    const accent=demo?"var(--accent)":s.color;
    if(demo){
      root.style.cssText+=";display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;box-sizing:border-box;padding:11px;border-radius:20px;background:#f0eee9;box-shadow:0 18px 46px #111a2b55";
      const product=ui("div","min-width:0;box-sizing:border-box;padding:13px;border:1px solid #dde2e9;border-radius:16px;background:#fff;color:#20324a;box-shadow:0 8px 22px #26364a26");
      product.dataset.srTilt="11";
      product.append(ui("span","display:inline-block;padding:4px 7px;border-radius:999px;background:"+accent+";color:#17253a;font:700 10px/1.2 system-ui",zh?"新品":"New"),ui("h3","margin:11px 0 5px;font:700 18px/1.2 Georgia,serif",zh?"山湖手记":"Lake notes"),ui("p","margin:0 0 12px;color:#687789;font:500 11px/1.4 system-ui",zh?"一本适合慢读的旅行小刊。":"A small travel journal made for slow reading."),ui("strong","font:700 15px/1.2 system-ui","USD 19"));
      const art=ui("div","min-width:0;box-sizing:border-box;padding:13px;border-radius:16px;background:radial-gradient(circle at 75% 20%,#ffd59a 0 18%,transparent 19%),linear-gradient(155deg,#1a5969 34%,#2e8791 34% 63%,#183445 63%);color:white;box-shadow:0 8px 22px #142a3c45;display:flex;flex-direction:column;justify-content:flex-end");
      art.dataset.srTilt="13";
      art.append(ui("span","font:700 10px/1.2 system-ui;color:#bff0e1",zh?"互动场景":"INTERACTIVE SCENE"),ui("strong","margin-top:5px;font:700 18px/1.15 Georgia,serif",zh?"山谷日落":"Valley sunset"));
      root.append(product,art);
    }
    if(paused())return ()=>{};
    const cleanups:(()=>void)[]=[];
    for(const card of Array.from((demo?root:root).querySelectorAll<HTMLElement>("[data-sr-tilt]"))){
      const raw=Number(card.dataset.srTilt),max=Number.isFinite(raw)&&raw>0?Math.min(20,Math.max(4,raw)):10;
      const originalStyle=card.getAttribute("style");
      const computed=getComputedStyle(card),baseShadow=computed.boxShadow,staticPosition=computed.position==="static";
      const properties=["transform","box-shadow","transition","will-change","transform-style","position"] as const;
      const saved=new Map(properties.map(property=>[property,save(card,property)]));
      if(staticPosition)card.style.position="relative";
      const glare=ui("div","position:absolute;inset:0;z-index:2;border-radius:inherit;pointer-events:none;opacity:0;transition:opacity 180ms ease-out");
      glare.setAttribute("aria-hidden","true");card.append(glare);
      let active=false,timer=0;
      function putBack(){
        for(const property of properties)restore(card,property,saved.get(property)!);
      }
      function rest(){
        glare.style.opacity="0";
        window.clearTimeout(timer);timer=0;
        if(!active)return;
        if(paused()){
          putBack();active=false;
          if(originalStyle===null){const empty=card.getAttributeNode("style");if(empty&&card.getAttribute("style")==="")card.removeAttributeNode(empty);}
          return;
        }
        card.style.setProperty("transition","transform 280ms cubic-bezier(.2,.75,.2,1), box-shadow 280ms ease-out","important");
        restore(card,"transform",saved.get("transform")!);restore(card,"box-shadow",saved.get("box-shadow")!);
        timer=window.setTimeout(()=>{
          restore(card,"transition",saved.get("transition")!);restore(card,"will-change",saved.get("will-change")!);restore(card,"transform-style",saved.get("transform-style")!);
          active=false;timer=0;
        },290);
      }
      function lift(){
        window.clearTimeout(timer);timer=0;
        putBack();
        if(staticPosition)card.style.position="relative";
        card.style.setProperty("transition","none","important");
        card.style.setProperty("will-change","transform","important");
        card.style.setProperty("transform-style","preserve-3d","important");
        active=true;
      }
      function move(event:PointerEvent){
        if(event.pointerType==="touch"||paused())return;
        const rect=card.getBoundingClientRect();if(!rect.width||!rect.height)return;
        if(!active)lift();
        const x=Math.min(1,Math.max(0,(event.clientX-rect.left)/rect.width)),y=Math.min(1,Math.max(0,(event.clientY-rect.top)/rect.height));
        const value=tiltVector(x,y,max),energy=Math.min(1,Math.hypot(x-.5,y-.5)*1.5);
        card.style.setProperty("transform","perspective(900px) rotateX("+value.rotateX.toFixed(2)+"deg) rotateY("+value.rotateY.toFixed(2)+"deg) translateZ("+(energy*7).toFixed(2)+"px)","important");
        const extra=value.shadowX.toFixed(1)+"px "+value.shadowY.toFixed(1)+"px "+(26+energy*14).toFixed(1)+"px #0b192e55";
        card.style.setProperty("box-shadow",(baseShadow&&baseShadow!=="none"?baseShadow+", ":"")+extra,"important");
        glare.style.background="radial-gradient(circle at "+(x*100).toFixed(1)+"% "+(y*100).toFixed(1)+"%, color-mix(in srgb, "+accent+" 52%, white 48%), transparent 60%)";
        glare.style.opacity="1";
      }
      card.addEventListener("pointermove",move,{passive:true});card.addEventListener("pointerleave",rest);window.addEventListener("blur",rest);
      cleanups.push(()=>{
        window.clearTimeout(timer);
        card.removeEventListener("pointermove",move);card.removeEventListener("pointerleave",rest);window.removeEventListener("blur",rest);
        glare.remove();restoreStyle(card,originalStyle);
      });
    }
    return ()=>{for(const cleanup of cleanups)cleanup();};
  });
}
