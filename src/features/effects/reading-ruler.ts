import { siteTool, toolButton, ui } from "./site-tool.ts";

export function rulerTop(clientY:number,height:number,band:number){
  if(![clientY,height,band].every(Number.isFinite)||height<=0||band<=0)return 0;
  return Math.min(Math.max(0,height-band),Math.max(0,Math.min(height,clientY-band/2)));
}

export function readingRuler(){
  return siteTool((root,demo,zh,s)=>{
    const accent=demo?"var(--accent)":s.color;
    const bandHeight=Math.max(26,Math.min(88,Math.round(18+s.size)));
    let stage:HTMLElement|undefined;
    if(demo){
      root.style.cssText+=";position:relative;box-sizing:border-box;padding:10px;border-radius:20px;background:#f6f2e8;color:#182b3f;box-shadow:0 18px 42px #17202f44";
      stage=ui("div","position:relative;height:214px;overflow:hidden;border-radius:14px;background:#fffdf7;padding:52px 18px 18px;box-sizing:border-box;color:#20344b;font:500 13px/1.55 Georgia,serif;cursor:ns-resize");
      stage.tabIndex=0;stage.setAttribute("aria-label",zh?"移动阅读标尺":"Move the reading ruler");
      const text=zh?[
        "让眼睛慢下来",
        "阅读长文章时，上下方的内容会不断吸引注意力。把标尺移到正在看的那一行，其他区域自然退到背景里。",
        "移动鼠标、拖动手指或使用上下方向键，都可以调整清晰区域的位置。"
      ]:[
        "Let your eyes slow down",
        "Long pages compete for attention. Move the ruler to the line you are reading and let everything above and below fade into the background.",
        "Move the pointer, drag a finger or use the arrow keys to place the clear band."
      ];
      stage.append(ui("h3","margin:0 0 8px;font:700 19px/1.2 Georgia,serif",text[0]),ui("p","margin:0 0 9px",text[1]),ui("p","margin:0",text[2]));
      root.append(stage);
    }
    const target=stage;
    const button=toolButton(zh?"开关阅读标尺":"Toggle reading ruler",zh?"标尺":"Ruler","box-sizing:border-box;border-radius:12px;min-height:36px;box-shadow:0 8px 24px #07152844;z-index:2147483002;"+(demo?"position:absolute;top:12px;right:12px;width:42px;padding:7px;font-size:13px":"position:fixed;left:16px;bottom:max(16px,env(safe-area-inset-bottom));padding:8px 12px;font-size:12.5px"));
    button.dataset.srRuler="";
    root.append(button);
    let active=demo,currentY=demo?rulerTop(107,214,bandHeight):innerHeight/2;
    let topMask:HTMLElement|undefined,bottomMask:HTMLElement|undefined,band:HTMLElement|undefined;
    const container=demo?target!:root;
    function paintButton(){
      button.setAttribute("aria-pressed",String(active));
      button.style.background=active?accent:"#14253d";button.style.color=active?"#102033":"#f5f9ff";
    }
    function removeMasks(){
      topMask?.remove();bottomMask?.remove();band?.remove();
      topMask=bottomMask=band=undefined;
    }
    function height(){
      return demo&&target?target.clientHeight:innerHeight;
    }
    function place(clientY:number){
      if(!active)return;
      const local=demo&&target?clientY-target.getBoundingClientRect().top:clientY;
      currentY=rulerTop(local,height(),bandHeight);
      topMask!.style.height=currentY+"px";
      bottomMask!.style.top=(currentY+bandHeight)+"px";
      band!.style.top=currentY+"px";
    }
    function enable(on:boolean){
      active=on;
      if(active&&!topMask){
        const scope=demo?"absolute":"fixed",z=demo?"2":"2147483000";
        topMask=ui("div","position:"+scope+";left:0;right:0;top:0;height:0;background:#07111f99;pointer-events:none;z-index:"+z);
        bottomMask=ui("div","position:"+scope+";left:0;right:0;top:0;bottom:0;background:#07111f99;pointer-events:none;z-index:"+z);
        band=ui("div","position:"+scope+";left:0;right:0;height:"+bandHeight+"px;border-top:1px solid "+accent+";border-bottom:1px solid "+accent+";box-shadow:0 0 18px "+accent+"33;pointer-events:none;z-index:"+(Number(z)+1));
        topMask.dataset.srRulerMask="top";bottomMask.dataset.srRulerMask="bottom";band.dataset.srRulerMask="band";
        container.append(topMask,bottomMask,band);
        if(!demo)currentY=innerHeight/2;
        place(currentY);
      }else if(!active)removeMasks();
      paintButton();
    }
    function pointerMove(event:PointerEvent){
      if(!active)return;
      if(Number.isFinite(event.clientY))place(event.clientY);
    }
    function pointerTouch(event:TouchEvent){
      if(!active)return;
      const y=event.touches[0]?.clientY;
      if(Number.isFinite(y))place(y);
    }
    function keys(event:KeyboardEvent){
      if(event.key==="Escape"&&active){enable(false);return;}
      if(!active||!["ArrowUp","ArrowDown","Home","End"].includes(event.key))return;
      event.preventDefault();
      if(event.key==="Home")currentY=0;
      else if(event.key==="End")currentY=height()-bandHeight;
      else currentY=rulerTop(currentY+bandHeight/2+(event.key==="ArrowUp"?-7:7),height(),bandHeight);
      place(demo&&target?target.getBoundingClientRect().top+currentY+bandHeight/2:currentY+bandHeight/2);
    }
    button.onclick=()=>enable(!active);
    button.onkeydown=keys;target?.addEventListener("keydown",keys);
    if(demo&&target){
      target.addEventListener("pointermove",pointerMove,{passive:true});
      target.addEventListener("touchmove",pointerTouch,{passive:true});
    }else{
      window.addEventListener("pointermove",pointerMove,{passive:true});
      window.addEventListener("touchmove",pointerTouch,{passive:true});
    }
    const escape=(event:KeyboardEvent)=>{if(event.key==="Escape"&&active)enable(false);};
    document.addEventListener("keydown",escape);
    enable(active);
    return ()=>{
      target?.removeEventListener("keydown",keys);button.onkeydown=null;
      target?.removeEventListener("pointermove",pointerMove);target?.removeEventListener("touchmove",pointerTouch);
      window.removeEventListener("pointermove",pointerMove);window.removeEventListener("touchmove",pointerTouch);
      document.removeEventListener("keydown",escape);
      removeMasks();button.remove();
    };
  });
}
