import { siteTool, ui } from "./site-tool.ts";
import { readingMinutes } from "./reading-time.ts";

export function articleProgress(readingLine:number,top:number,height:number){
  if(![readingLine,top,height].every(Number.isFinite)||height<=0)return 0;
  return Math.min(1,Math.max(0,(readingLine-top)/height));
}

export function readingProgressBar(){
  return siteTool((root,demo,zh,s)=>{
    const target=demo?ui("article",""):root.querySelector<HTMLElement>("[data-sr-progress]");
    if(!target)return ()=>{};
    const article=target;
    const accent=demo?"var(--accent)":s.color;
    let viewport:HTMLElement|undefined,scroller:HTMLElement|undefined;
    if(demo){
      root.style.cssText+=";box-sizing:border-box;border-radius:20px;box-shadow:0 18px 48px #07152c55;background:#f9f8f3";
      viewport=ui("div","position:relative;height:218px;overflow:hidden;border-radius:20px");
      scroller=ui("div","position:absolute;inset:0;overflow:auto;scrollbar-width:none;-ms-overflow-style:none;overscroll-behavior:contain;padding:22px 20px 90px;color:#182b40;font:500 13px/1.55 system-ui");
      scroller.tabIndex=0;scroller.setAttribute("aria-label",zh?"可滚动的阅读进度演示":"Scrollable reading progress preview");
      target.dataset.srProgress="";
      target.style.cssText="display:block";
      const sections=zh?[
        ["从湖岸出发","清晨的湖面很安静，木栈道从松林伸向水边。沿途的标牌记录着山谷里的风向和季节变化。"],
        ["穿过松林","树影在脚下缓慢移动，远处的山脊逐渐清晰。每走一段，新的景色都会从林间露出来。"],
        ["抵达观景台","风从山谷吹上来，整片湖水在阳光下闪动。停下脚步，把这一页慢慢读完。"]
      ]:[
        ["Leave the shore","The lake is quiet in the morning. A wooden boardwalk leads through the pines toward the water. Small signs mark the shifting wind and the seasons."],
        ["Through the pines","Tree shadows move across the path as the ridge comes into view. Each bend reveals another part of the valley."],
        ["At the viewpoint","Wind rises from below while sunlight moves across the lake. Slow down and finish this page at your own pace."]
      ];
      for(const [title,text] of sections)target.append(ui("h2","margin:0 0 5px;font:700 18px/1.2 Georgia,serif",title),ui("p","margin:0 0 18px;color:#56697b",text));
      scroller.append(target);viewport.append(scroller);root.append(viewport);
    }
    const track=ui("div","overflow:hidden;height:3px;border-radius:0 0 3px 0;background:#ffffff45;pointer-events:none;z-index:2147483000;"+(demo?"position:absolute;left:0;right:0;top:0":"position:fixed;left:0;right:0;top:0"));
    track.dataset.srProgressBar="";
    const fill=ui("div","height:100%;width:0;border-radius:inherit;background:"+accent);
    track.append(fill);
    const label=ui("div","box-sizing:border-box;max-width:min(230px,calc(100vw - 24px));padding:5px 9px;border-radius:999px;background:#14253d;color:#f5f9ff;box-shadow:0 7px 20px #0715284d;font:600 11.5px/1.25 system-ui;pointer-events:none;z-index:2147483000;"+(demo?"position:absolute;top:10px;right:10px":"position:fixed;top:max(10px,env(safe-area-inset-top));right:12px"));
    label.dataset.srProgressLabel="";
    if(demo)viewport?.append(track,label);else root.append(track,label);
    const blocks=Array.from(article.querySelectorAll<HTMLElement>("h2,h3,p,blockquote,li")).filter(node=>{
      if(node.hidden||node.closest("[hidden],[aria-hidden=true]"))return false;
      if(node.matches("li")&&node.querySelector("p,blockquote,li"))return false;
      return !!node.textContent?.replace(/\s+/g," ").trim();
    });
    const allText=blocks.length?blocks.map(node=>node.textContent??"").join(" "):article.innerText;
    const totalMinutes=readingMinutes(allText);
    let frame=0;
    function update(){
      frame=0;
      const bounds=article.getBoundingClientRect();
      const holder=demo&&viewport?viewport.getBoundingClientRect():{top:0,height:innerHeight};
      const line=holder.top+(demo?24:holder.height*.38);
      const progress=articleProgress(line,bounds.top,bounds.height);
      fill.style.width=(progress*100).toFixed(1)+"%";
      track.dataset.srProgressValue=String(Math.round(progress*100));
      const left=progress>=.999?0:blocks.length?
        readingMinutes(blocks.filter(node=>node.getBoundingClientRect().bottom>line).map(node=>node.textContent??"").join(" ")):
        Math.ceil(totalMinutes*(1-progress));
      label.textContent=left>0?(zh?"剩余约 "+left+" 分钟":left+" min left"):(zh?"已读完":"Finished");
      const visible=demo||(bounds.bottom>0&&bounds.top<innerHeight);
      track.hidden=!visible;label.hidden=!visible;
    }
    function schedule(){if(!frame)frame=requestAnimationFrame(update);}
    if(scroller)scroller.addEventListener("scroll",schedule,{passive:true});
    window.addEventListener("scroll",schedule,{passive:true});
    window.addEventListener("resize",schedule,{passive:true});
    schedule();
    return ()=>{
      cancelAnimationFrame(frame);
      scroller?.removeEventListener("scroll",schedule);
      window.removeEventListener("scroll",schedule);window.removeEventListener("resize",schedule);
      track.remove();label.remove();viewport?.remove();
    };
  });
}
