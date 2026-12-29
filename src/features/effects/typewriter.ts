import { siteTool, ui } from "./site-tool.ts";

export function typewriterPhrases(value:string|undefined,fallback:string){
  const parts=(value??"").split("|").map(phrase=>phrase.replace(/\s+/g," ").trim()).filter(Boolean);
  const cleanFallback=fallback.replace(/\s+/g," ").trim();
  return parts.length?parts:cleanFallback?[cleanFallback]:[];
}

function restoreStyle(node:HTMLElement,value:string|null){
  if(value!==null){node.setAttribute("style",value);return;}
  node.removeAttribute("style");
  const empty=node.getAttributeNode("style");if(empty)node.removeAttributeNode(empty);
}

export function typewriter(){
  return siteTool((root,demo,zh,s,paused)=>{
    const accent=demo?"var(--accent)":s.color;
    if(demo){
      root.style.cssText+=";box-sizing:border-box;padding:18px 20px;border-radius:20px;background:radial-gradient(circle at 88% 12%,#2a6072,transparent 43%),#12263d;color:#f3fbff;box-shadow:0 18px 46px #06142666";
      root.append(ui("div","margin-bottom:10px;color:"+accent+";font:700 10.5px/1.2 ui-monospace,Consolas,monospace;letter-spacing:.12em","LIVE TEXT / 01"));
      const heading=ui("h2","margin:0;max-width:25ch;font:700 clamp(22px,6cqw,31px)/1.25 Georgia,serif;color:#f7fcff","We build websites.");
      heading.dataset.srTypewriter=zh?"让想法慢慢成形。 | 让文字找到节奏。 | 让页面真正活起来。":"We build websites. | We shape clear ideas. | We bring pages to life.";
      root.append(heading,ui("p","margin:12px 0 0;color:#b7d1dc;font:500 12px/1.45 system-ui",zh?"标题会逐字出现，再轮换下一句；减少动态效果时直接显示完整文字。":"Your heading types itself, then cycles to the next phrase. Reduced motion shows the full phrase at once."));
    }
    const cleanups:(()=>void)[]=[];
    const targets=demo?[root.querySelector<HTMLElement>("[data-sr-typewriter]")!]:Array.from(root.querySelectorAll<HTMLElement>("[data-sr-typewriter]"));
    for(const heading of targets){
      const fallback=heading.textContent??"",phrases=typewriterPhrases(heading.dataset.srTypewriter,fallback);
      if(!phrases.length)continue;
      const rect=heading.getBoundingClientRect();
      if(!rect.width&&!demo)continue;
      const originalNodes=Array.from(heading.childNodes),originalStyle=heading.getAttribute("style"),originalLabel=heading.getAttribute("aria-label");
      const longest=phrases.reduce((best,phrase)=>phrase.length>best.length?phrase:best,phrases[0]);
      if(rect.width){
        const probe=heading.cloneNode(false) as HTMLElement;
        probe.removeAttribute("id");probe.removeAttribute("data-sr-typewriter");probe.removeAttribute("aria-label");
        probe.style.cssText=(originalStyle??"")+";position:absolute!important;visibility:hidden!important;pointer-events:none!important;left:-99999px!important;top:0!important;width:"+rect.width+"px!important;height:auto!important;min-height:0!important";
        probe.textContent=longest;heading.parentElement?.append(probe);
        const reserve=Math.max(rect.height,probe.getBoundingClientRect().height);probe.remove();
        heading.style.minHeight=Math.ceil(reserve)+"px";
      }
      const visual=ui("span","");visual.setAttribute("aria-hidden","true");
      const caret=ui("span","display:inline-block;width:2px;height:.95em;margin-left:3px;border-radius:2px;vertical-align:-.12em;background:"+accent);
      caret.setAttribute("aria-hidden","true");
      heading.replaceChildren(visual,caret);
      if(originalLabel===null||!originalLabel.trim())heading.setAttribute("aria-label",phrases.join(" "));
      const typeMs=Math.max(34,110-s.speed*2),deleteMs=Math.max(18,55-s.speed),holdMs=Math.max(900,1450-longest.length*10);
      let phrase=0,count=paused()?phrases[0].length:0,acc=0,last=performance.now(),frame=0;
      let mode:"typing"|"hold"|"deleting"|"done"=paused()?(phrases.length>1?"hold":"done"):"typing";
      visual.textContent=phrases[phrase].slice(0,count);
      function blink(now:number){
        caret.style.opacity=paused()||mode==="typing"||mode==="deleting"?"1":Math.floor(now/520)%2?".22":"1";
      }
      function tick(now:number){
        if(!heading.isConnected){cancelAnimationFrame(frame);return;}
        const dt=Math.min(60,now-last);last=now;
        if(!paused()&&!document.hidden){
          acc+=dt;
          if(mode==="typing"){
            while(acc>=typeMs&&count<phrases[phrase].length){count++;acc-=typeMs;}
            if(count>=phrases[phrase].length){mode=phrases.length>1?"hold":"done";acc=0;}
            visual.textContent=phrases[phrase].slice(0,count);
          }else if(mode==="hold"){
            if(acc>=holdMs){mode="deleting";acc=0;}
          }else if(mode==="deleting"){
            while(acc>=deleteMs&&count>0){count--;acc-=deleteMs;}
            visual.textContent=phrases[phrase].slice(0,count);
            if(count===0){phrase=(phrase+1)%phrases.length;mode="typing";acc=0;}
          }
        }else if(paused()){
          visual.textContent=phrases[phrase].slice(0,count);
        }
        blink(now);frame=requestAnimationFrame(tick);
      }
      frame=requestAnimationFrame(tick);blink(last);
      cleanups.push(()=>{
        cancelAnimationFrame(frame);heading.replaceChildren(...originalNodes);restoreStyle(heading,originalStyle);
        if(originalLabel===null)heading.removeAttribute("aria-label");else heading.setAttribute("aria-label",originalLabel);
      });
    }
    return ()=>{for(const cleanup of cleanups)cleanup();};
  });
}
