import { siteTool, toolButton, ui } from "./site-tool.ts";

type Saved={value:string,priority:string};

function save(node:HTMLElement,property:string):Saved{
  return {value:node.style.getPropertyValue(property),priority:node.style.getPropertyPriority(property)};
}

function restore(node:HTMLElement,property:string,saved:Saved){
  if(saved.value)node.style.setProperty(property,saved.value,saved.priority);
  else node.style.removeProperty(property);
}

function dropEmptyStyle(node:HTMLElement){
  if(node.getAttribute("style")!=="")return;
  const attribute=node.getAttributeNode("style");
  if(attribute)node.removeAttributeNode(attribute);
}

export function readingComfort(){
  return siteTool((root,demo,zh,s)=>{
    const target=demo?ui("article",""):root.querySelector<HTMLElement>("[data-sr-comfort]");
    if(!target)return ()=>{};
    const accent=demo?"var(--accent)":s.color;
    if(demo){
      root.style.cssText+=";position:relative;box-sizing:border-box;padding:16px 18px;border-radius:20px;background:#fffaf0;color:#20344b;box-shadow:0 18px 48px #1a142c44";
      target.dataset.srComfort="";
      target.style.cssText="max-width:33ch;padding-right:22px;font:500 13px/1.55 Georgia,serif";
      target.append(
        ui("h3","margin:0 0 7px;font:700 19px/1.2 Georgia,serif",zh?"给阅读留一点空间":"Make room for reading"),
        ui("p","margin:0 0 9px",zh?"调整文字、间距和字体，让长文章更适合自己。设置只影响正在阅读的内容。":"Adjust size, spacing and typeface so a longer article fits the way you read. Changes affect only this passage."),
        ui("div","display:inline-flex;padding:5px 9px;border-radius:999px;background:"+accent+";color:#17283d;font:700 11px/1.2 system-ui",zh?"动态示例":"Moving sample")
      );
      target.lastElementChild?.animate([{transform:"translateX(0)"},{transform:"translateX(7px)"},{transform:"translateX(0)"}],{duration:2400,iterations:Infinity});
      root.append(target);
    }
    const article=target;
    const base=getComputedStyle(article),fontSize=parseFloat(base.fontSize)||16,line=parseFloat(base.lineHeight),letter=parseFloat(base.letterSpacing);
    const baseLine=Number.isFinite(line)?line:fontSize*1.4,baseLetter=Number.isFinite(letter)?letter:0;
    const properties=["font-size","line-height","letter-spacing","font-family"] as const;
    const saved=properties.map(property=>save(article,property));
    const trigger=toolButton(zh?"阅读舒适度":"Reading comfort","Aa","box-sizing:border-box;width:44px;height:44px;border-radius:50%;background:"+accent+";color:#16263f;font:800 16px/1 Georgia,serif;box-shadow:0 10px 28px #08142655;"+(demo?"position:absolute;top:12px;right:12px;z-index:5":"position:fixed;left:16px;bottom:max(16px,env(safe-area-inset-bottom));z-index:2147483000"));
    const panelId="sr-comfort-"+Math.random().toString(36).slice(2);
    const panel=ui("div","box-sizing:border-box;width:min(250px,calc(100vw - 30px));padding:6px;border:1px solid #d6dde8;border-radius:15px;background:#fffefa;color:#20344b;box-shadow:0 16px 42px #0b192f4d;"+(demo?"position:absolute;top:62px;right:12px;width:min(230px,calc(100% - 24px));z-index:6":"position:fixed;left:16px;bottom:max(70px,calc(env(safe-area-inset-bottom) + 60px));z-index:2147483000"));
    panel.id=panelId;panel.hidden=true;panel.setAttribute("role","group");panel.setAttribute("aria-label",zh?"阅读舒适度选项":"Reading comfort options");
    const stack=ui("div","display:grid;gap:3px");
    const specs=[
      [zh?"放大文字":"Larger text",zh?"放大文字":"Larger text"],
      [zh?"增加间距":"More spacing",zh?"增加行距和字距":"Increase line and letter spacing"],
      [zh?"清晰字体":"Plain typeface",zh?"切换为清晰字体":"Use plain typeface"],
      [zh?"停用动画":"No animations",zh?"停用页面动画":"Disable animations"],
    ] as const;
    const buttons=specs.map(([text,aria])=>toolButton(aria,text,"display:flex;width:100%;align-items:center;justify-content:flex-start;text-align:left;padding:8px 10px;border:1px solid #d9e1eb;border-radius:9px;background:#fff;color:#20344b;font-size:12.5px"));
    stack.append(...buttons);panel.append(stack);
    root.append(trigger);root.append(panel);
    let large=false,spacious=false,plain=false,calm=false;
    let calmSaved:Map<HTMLElement,{animation:Saved,transition:Saved}>|undefined;
    let paused:Animation[]=[];
    function draw(){
      buttons.forEach((button,index)=>{
        const active=[large,spacious,plain,calm][index];
        button.setAttribute("aria-pressed",String(active));
        button.style.background=active?accent:"#fff";
        button.style.fontWeight=active?"750":"600";
      });
    }
    function typography(){
      for(const [index,property] of properties.entries())restore(article,property,saved[index]);
      const scale=large?1.18:1;
      if(large)article.style.setProperty("font-size",(fontSize*scale).toFixed(2)+"px","important");
      if(large||spacious){
        const height=spacious?Math.max(baseLine*scale,fontSize*scale*1.75):baseLine*scale*1.06;
        article.style.setProperty("line-height",height.toFixed(2)+"px","important");
      }
      if(spacious)article.style.setProperty("letter-spacing",(baseLetter+fontSize*scale*.055).toFixed(2)+"px","important");
      if(plain)article.style.setProperty("font-family","Arial, \"Helvetica Neue\", \"Noto Sans\", sans-serif","important");
      dropEmptyStyle(article);
    }
    function setCalm(on:boolean){
      if(on===calm)return;
      calm=on;
      if(on){
        calmSaved=new Map();
        const animations=article.getAnimations?.({subtree:true})??[];
        paused=animations.filter(animation=>animation.playState==="running");
        for(const animation of paused)animation.pause();
        const nodes=[article,...Array.from(article.querySelectorAll("*"))].filter((node):node is HTMLElement=>node instanceof HTMLElement);
        for(const node of nodes){
          calmSaved.set(node,{animation:save(node,"animation"),transition:save(node,"transition")});
          node.style.setProperty("animation","none","important");node.style.setProperty("transition","none","important");
        }
      }else{
        if(calmSaved)for(const [node,state] of calmSaved){
          restore(node,"animation",state.animation);restore(node,"transition",state.transition);dropEmptyStyle(node);
        }
        for(const animation of paused)animation.play();
        calmSaved=undefined;paused=[];
      }
      draw();
    }
    function toggle(index:number){
      if(index===0){large=!large;typography();}
      if(index===1){spacious=!spacious;typography();}
      if(index===2){plain=!plain;typography();}
      if(index===3)setCalm(!calm);
      draw();
    }
    buttons.forEach((button,index)=>{button.onclick=()=>toggle(index);});
    function close(){panel.hidden=true;trigger.setAttribute("aria-expanded","false");}
    trigger.setAttribute("aria-controls",panelId);trigger.setAttribute("aria-expanded","false");
    trigger.onclick=()=>{panel.hidden=!panel.hidden;trigger.setAttribute("aria-expanded",String(!panel.hidden));};
    function escape(event:KeyboardEvent){if(event.key==="Escape"&&!panel.hidden){close();trigger.focus();}}
    function outside(event:PointerEvent){if(!panel.hidden&&!event.composedPath().includes(trigger)&&!event.composedPath().includes(panel))close();}
    document.addEventListener("keydown",escape);document.addEventListener("pointerdown",outside);
    draw();
    return ()=>{
      document.removeEventListener("keydown",escape);document.removeEventListener("pointerdown",outside);
      setCalm(false);
      for(const [index,property] of properties.entries())restore(article,property,saved[index]);
      dropEmptyStyle(article);
      trigger.remove();panel.remove();
    };
  });
}
