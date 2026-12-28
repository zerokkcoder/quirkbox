import { siteTool, toolButton, ui } from "./site-tool.ts";

export function readingProgress(position:number,maximum:number){
  if(!Number.isFinite(position)||!Number.isFinite(maximum)||maximum<=0)return 0;
  return Math.min(1,Math.max(0,position/maximum));
}

export function backToTop(){
  return siteTool((root,demo,zh,s,paused)=>{
    const accent=demo?"var(--accent)":s.color;
    let viewport:HTMLElement|undefined,scroller:HTMLElement|undefined;
    const button=toolButton(zh?"返回顶部":"Back to top","","box-sizing:border-box;display:grid;place-items:center;width:54px;height:54px;padding:4px;border-radius:50%;box-shadow:0 10px 28px #07152c66;background:#ffffff35;color:white;"+(demo?"position:absolute;right:12px;bottom:12px;z-index:2":"position:fixed;right:18px;bottom:max(18px,env(safe-area-inset-bottom));z-index:2147483000"));
    button.append(ui("span","display:grid;place-items:center;width:100%;height:100%;border-radius:50%;background:#14253d;color:#fff;font:700 22px/1 system-ui","↑"));
    button.hidden=true;
    if(demo){
      root.style.cssText+=";overflow:hidden;border-radius:20px;box-shadow:0 16px 44px #07152c55;background:#f7f4ec";
      viewport=ui("div","position:relative;height:190px;overflow:hidden;background:#f7f4ec");
      scroller=ui("div","position:absolute;inset:0;overflow:auto;scrollbar-width:none;-ms-overflow-style:none;overscroll-behavior:contain;padding:16px 62px 110px 18px;color:#1a3047;font:500 14px/1.5 system-ui");
      scroller.tabIndex=0;
      scroller.setAttribute("aria-label",zh?"可滚动的文章预览":"Scrollable article preview");
      scroller.append(
        ui("h3","margin:0 0 7px;font:700 18px/1.2 Georgia,serif",zh?"湖岸手记":"Notes from the shore"),
        ui("p","margin:0 0 12px;color:#4e6171",zh?"清晨的湖面很安静，木栈道从松林伸向水边。沿着弯道走十分钟，可以看到整片山谷。" :"The lake is quiet in the morning. A wooden boardwalk leads through the pines toward the water."),
        ui("h3","margin:12px 0 7px;font:700 18px/1.2 Georgia,serif",zh?"继续往上":"Further uphill"),
        ui("p","margin:0 0 12px;color:#4e6171",zh?"山坡上的风向不断变化，适合观察飞鸟，也适合停下喝一口水。" :"The wind changes on the ridge. It is a good place to watch birds and pause for water."),
        ui("h3","margin:12px 0 7px;font:700 18px/1.2 Georgia,serif",zh?"返程":"The way back"),
        ui("p","margin:0 0 12px;color:#4e6171",zh?"傍晚前回到入口，夕阳会给湖面留下一道温暖的光。" :"Return before dusk. The low sun leaves a warm line across the lake.")
      );
      viewport.append(scroller,button);root.append(viewport);
      scroller.addEventListener("scroll",schedule,{passive:true});
    }else{
      root.append(button);
      window.addEventListener("scroll",schedule,{passive:true});
      window.addEventListener("resize",schedule,{passive:true});
    }
    let frame=0,focused:HTMLElement|undefined,previousTabindex:string|null=null;
    function restoreFocus(){
      if(!focused)return;
      if(previousTabindex===null)focused.removeAttribute("tabindex");else focused.setAttribute("tabindex",previousTabindex);
      focused=undefined;
    }
    function update(){
      frame=0;
      const position=demo&&scroller?scroller.scrollTop:window.scrollY;
      const maximum=scroller?scroller.scrollHeight-scroller.clientHeight:document.documentElement.scrollHeight-innerHeight;
      const progress=readingProgress(position,maximum);
      button.style.background="conic-gradient("+accent+" "+(progress*360).toFixed(1)+"deg,#ffffff42 0deg)";
      button.hidden=progress<=.015||position<(demo?16:80);
    }
    function schedule(){
      if(!frame)frame=requestAnimationFrame(update);
    }
    button.onclick=()=>{
      if(scroller)scroller.scrollTo({top:0,behavior:paused()?"auto":"smooth"});
      else{
        window.scrollTo({top:0,behavior:paused()?"auto":"smooth"});
        const top=document.querySelector<HTMLElement>("main h1,h1,[role=main],main");
        if(top&&top!==focused){
          restoreFocus();focused=top;previousTabindex=top.getAttribute("tabindex");
          top.setAttribute("tabindex","-1");top.focus({preventScroll:true});
        }
      }
      schedule();
    };
    schedule();
    return ()=>{
      cancelAnimationFrame(frame);
      if(scroller)scroller.removeEventListener("scroll",schedule);
      else{
        window.removeEventListener("scroll",schedule);
        window.removeEventListener("resize",schedule);
      }
      restoreFocus();button.remove();viewport?.remove();
    };
  });
}
