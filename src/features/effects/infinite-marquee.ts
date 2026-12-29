import { siteTool, ui } from "./site-tool.ts";

export function wrapMarquee(value:number,distance:number){
  if(!Number.isFinite(value)||!Number.isFinite(distance)||distance<=0)return 0;
  return ((value%distance)+distance)%distance;
}

function restoreStyle(node:HTMLElement,value:string|null){
  if(value!==null){node.setAttribute("style",value);return;}
  node.removeAttribute("style");
  const empty=node.getAttributeNode("style");if(empty)node.removeAttributeNode(empty);
}

export function infiniteMarquee(){
  return siteTool((root,demo,zh,s,paused)=>{
    const accent=demo?"var(--accent)":s.color;
    if(demo){
      root.style.cssText+=";height:124px;display:flex;align-items:center;border-radius:20px;background:linear-gradient(145deg,#172740,#2b1e42);color:#f5f8ff;box-shadow:0 18px 46px #07152866";
      const items=zh?["星舵工坊","每日灵感","用户故事","新版本","山湖手记"]:["StarRudder","Daily ideas","Customer stories","New release","Field notes"];
      for(const [index,label] of items.entries()){
        const item=ui("span","display:inline-flex;align-items:center;gap:8px;padding:11px 15px;border:1px solid #ffffff24;border-radius:14px;background:#ffffff10;color:#f6f9ff;white-space:nowrap;font:700 14px/1.2 system-ui",label);
        item.prepend(ui("span","width:22px;height:22px;display:grid;place-items:center;border-radius:7px;background:"+accent+";color:#14253d;font:800 11px/1 system-ui",String(index+1)));
        root.append(item);
      }
    }
    const cleanups:(()=>void)[]=[];
    for(const container of demo?[root]:Array.from(root.querySelectorAll<HTMLElement>("[data-sr-marquee]"))){
      const nodes=Array.from(container.childNodes);
      if(!nodes.length)continue;
      const originalStyle=container.getAttribute("style");
      const originalTabindex=container.getAttribute("tabindex"),originalRole=container.getAttribute("role"),originalLabel=container.getAttribute("aria-label");
      const gap=Math.max(14,Math.round(s.size*1.15));
      const marker=document.createComment("sr-marquee");
      container.insertBefore(marker,container.firstChild);
      const group=ui("div","display:flex;align-items:center;flex:none;gap:"+gap+"px;padding-right:"+gap+"px");
      const track=ui("div","display:flex;align-items:center;width:max-content;will-change:transform;transform:translate3d(0,0,0)");
      group.append(...nodes);track.append(group);
      container.style.position="relative";
      container.style.overflow="hidden";
      container.style.touchAction="pan-y";
      container.style.userSelect="none";
      container.style.cursor="grab";
      container.style.setProperty("mask-image","linear-gradient(to right,transparent,#000 6%,#000 94%,transparent)");
      container.style.setProperty("-webkit-mask-image","linear-gradient(to right,transparent,#000 6%,#000 94%,transparent)");
      container.setAttribute("role",originalRole??"group");
      if(originalTabindex===null)container.tabIndex=0;
      const label=originalLabel??(zh?"滚动内容":"Scrolling content");
      container.setAttribute("aria-label",label+" · "+(zh?"按空格暂停或继续":"Press Space to pause or resume"));
      container.append(track);
      const clones:HTMLElement[]=[];
      let groupWidth=0,offset=0,velocity=0,frame=0,lastTime=performance.now();
      let dragging=false,dragPointer=-1,lastX=0,lastMove=0,hovered=false,focused=false,userPaused=paused();
      const speed=Math.max(14,s.speed*1.45);
      function draw(){track.style.transform="translate3d("+(-offset).toFixed(2)+"px,0,0)";}
      function rebuild(){
        for(const clone of clones)clone.remove();
        clones.length=0;
        groupWidth=group.offsetWidth||group.scrollWidth;
        if(!groupWidth)return;
        let covered=groupWidth;
        while(covered<container.clientWidth+groupWidth&&clones.length<40){
          const copy=group.cloneNode(true) as HTMLElement;
          copy.setAttribute("aria-hidden","true");copy.inert=true;
          for(const node of Array.from(copy.querySelectorAll("[id]")))node.removeAttribute("id");
          for(const node of Array.from(copy.querySelectorAll<HTMLElement>("a,button,input,select,textarea,[tabindex]")))node.tabIndex=-1;
          track.append(copy);clones.push(copy);covered+=groupWidth;
        }
        offset=wrapMarquee(offset,groupWidth);draw();
      }
      function interactive(target:EventTarget|null){
        return target instanceof Element&&!!target.closest("a,button,input,select,textarea,[contenteditable=true]");
      }
      function down(event:PointerEvent){
        if(!event.isPrimary||event.button!==0||interactive(event.target)||!groupWidth)return;
        dragging=true;dragPointer=event.pointerId;lastX=event.clientX;lastMove=performance.now();velocity=0;
        container.style.cursor="grabbing";
        try{container.setPointerCapture(event.pointerId);}catch{}
      }
      function move(event:PointerEvent){
        if(!dragging||event.pointerId!==dragPointer)return;
        const now=performance.now(),dx=event.clientX-lastX,dt=Math.max(1,now-lastMove)/1000;
        velocity=Math.max(-2.2,Math.min(2.2,dx/dt));lastX=event.clientX;lastMove=now;
        offset=wrapMarquee(offset-dx,groupWidth);draw();
      }
      function up(event:PointerEvent){
        if(!dragging||event.pointerId!==dragPointer)return;
        if(performance.now()-lastMove>110)velocity=0;
        dragging=false;dragPointer=-1;container.style.cursor="grab";
        try{container.releasePointerCapture(event.pointerId);}catch{}
      }
      function cancel(event:PointerEvent){if(event.pointerId===dragPointer){dragging=false;dragPointer=-1;velocity=0;container.style.cursor="grab";}}
      function enter(event:PointerEvent){if(event.pointerType!=="touch")hovered=true;}
      function leave(){hovered=false;}
      function focusIn(){focused=true;}
      function focusOut(event:FocusEvent){if(!container.contains(event.relatedTarget as Node|null))focused=false;}
      function key(event:KeyboardEvent){
        if(event.key===" "){event.preventDefault();userPaused=!userPaused;if(userPaused)velocity=0;container.setAttribute("aria-label",label+" · "+(userPaused?(zh?"已暂停，按空格继续":"Paused, press Space to resume"):(zh?"按空格暂停或继续":"Press Space to pause or resume")));}
        if(event.key==="ArrowLeft"||event.key==="ArrowRight"){
          event.preventDefault();userPaused=true;velocity=0;offset=wrapMarquee(offset+(event.key==="ArrowRight"?36:-36),groupWidth);draw();
          container.setAttribute("aria-label",label+" · "+(zh?"已暂停，按空格继续":"Paused, press Space to resume"));
        }
      }
      function tick(now:number){
        const dt=Math.min(.05,(now-lastTime)/1000);lastTime=now;
        if(groupWidth&&!document.hidden){
          if(!dragging&&Math.abs(velocity)>.01){
            offset=wrapMarquee(offset-velocity*dt*1000,groupWidth);
            velocity*=Math.exp(-dt*3.8);
            if(Math.abs(velocity)<.01)velocity=0;
            draw();
          }else if(!dragging&&!hovered&&!focused&&!userPaused&&!paused()){
            offset=wrapMarquee(offset+speed*dt,groupWidth);draw();
          }
        }
        frame=requestAnimationFrame(tick);
      }
      const observer=new ResizeObserver(rebuild);observer.observe(group);observer.observe(container);
      container.addEventListener("pointerdown",down);container.addEventListener("pointermove",move);
      container.addEventListener("pointerup",up);container.addEventListener("pointercancel",cancel);container.addEventListener("lostpointercapture",cancel);
      container.addEventListener("pointerenter",enter);container.addEventListener("pointerleave",leave);
      container.addEventListener("focusin",focusIn);container.addEventListener("focusout",focusOut);container.addEventListener("keydown",key);
      rebuild();frame=requestAnimationFrame(tick);
      cleanups.push(()=>{
        cancelAnimationFrame(frame);observer.disconnect();
        container.removeEventListener("pointerdown",down);container.removeEventListener("pointermove",move);
        container.removeEventListener("pointerup",up);container.removeEventListener("pointercancel",cancel);container.removeEventListener("lostpointercapture",cancel);
        container.removeEventListener("pointerenter",enter);container.removeEventListener("pointerleave",leave);
        container.removeEventListener("focusin",focusIn);container.removeEventListener("focusout",focusOut);container.removeEventListener("keydown",key);
        for(const node of nodes)container.insertBefore(node,marker);
        marker.remove();track.remove();
        restoreStyle(container,originalStyle);
        if(originalTabindex===null)container.removeAttribute("tabindex");else container.setAttribute("tabindex",originalTabindex);
        if(originalRole===null)container.removeAttribute("role");else container.setAttribute("role",originalRole);
        if(originalLabel===null)container.removeAttribute("aria-label");else container.setAttribute("aria-label",originalLabel);
      });
    }
    return ()=>{for(const cleanup of cleanups)cleanup();};
  });
}
