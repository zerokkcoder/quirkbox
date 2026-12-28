import { siteTool, toolButton, ui } from "./site-tool.ts";

export function testimonialSlider(){
  return siteTool((root,demo,zh,s,paused)=>{
    const target=demo?root:root.querySelector("[data-sr-testimonials]");
    if(!target)return ()=>{};
    const quotes=demo?(zh?
      [["林夏","清晨推开窗，整个山谷都铺满了云。"],["许言","沿着湖边的小路散步，刚好赶上日落。"],["安宁","木屋很安静，夜里能看见银河。"]]:
      [["Mira Lin","We woke up to a valley full of clouds."],["Sam Lee","The lakeside path led us straight into the sunset."],["Ari West","A quiet cabin with the Milky Way overhead."]]):
      Array.from(target.querySelectorAll<HTMLElement>("[data-sr-quote]"),el=>[el.dataset.srQuote!.trim(),el.textContent!.trim()]).filter(q=>q[1]);
    if(!quotes.length)return ()=>{};
    const accent=demo?"var(--accent)":s.color;
    const card=ui("div","box-sizing:border-box;width:100%;max-width:560px;margin:auto;padding:18px 20px;background:#fffcf7;color:#251b37;border-radius:20px;box-shadow:0 16px 42px #14092744;font:600 14px/1.4 system-ui;touch-action:pan-y pinch-zoom");
    card.setAttribute("role","region");
    card.setAttribute("aria-label",zh?"客户评价":"Customer reviews");
    const content=ui("div","overflow-wrap:anywhere");
    const quote=ui("blockquote","margin:0 0 12px;font:600 "+(demo?"clamp(17px,5cqw,23px)":"21px")+"/1.32 Georgia,serif");
    const author=ui("div","display:flex;align-items:center;gap:10px");
    const avatar=ui("span","display:grid;place-items:center;width:34px;height:34px;border-radius:50%;background:"+accent);
    avatar.setAttribute("aria-hidden","true");
    const name=ui("span","min-width:0");
    author.append(avatar,name);content.append(quote,author);card.append(content);
    const controls=ui("div","display:flex;align-items:center;justify-content:center;gap:3px;margin-top:12px;border-top:1px solid #26193818;padding-top:8px");
    const prev=toolButton(zh?"上一条":"Previous","←");
    const next=toolButton(zh?"下一条":"Next","→");
    const toggle=toolButton(zh?"开始轮播":"Play","▶","background:#eee9f6");
    const dots=ui("div","display:flex;overflow:auto;min-width:0");
    const buttons=quotes.map((_,i)=>{
      const dot=toolButton((zh?"评价 ":"Review ")+(i+1),"●","min-width:24px;font-size:12px");
      dot.onclick=()=>{stop();show(i);};
      dots.append(dot);
      return dot;
    });
    let index=0,timer:number|undefined;
    function show(n:number){
      index=(n+quotes.length)%quotes.length;
      const [by,text]=quotes[index];
      quote.textContent="“"+text+"”";
      name.textContent=by;avatar.textContent=Array.from(by)[0]||"“";
      buttons.forEach((b,i)=>{
        b.setAttribute("aria-current",String(i===index));
        b.style.color=i===index?"#39205a":"#c9c1d4";
      });
      if(!paused()&&card.isConnected)content.animate([{opacity:.2,translate:"6px 0"},{opacity:1,translate:"0 0"}],240);
    }
    function stop(){
      window.clearInterval(timer);timer=undefined;
      toggle.textContent="▶";toggle.setAttribute("aria-label",zh?"开始轮播":"Play");
      content.setAttribute("aria-live","polite");
    }
    let hover=false;
    card.onpointerenter=e=>{hover=e.pointerType==="mouse";};
    card.onpointerleave=()=>{hover=false;};
    toggle.onclick=()=>{
      if(timer!==undefined){stop();return;}
      hover=false;toggle.textContent="Ⅱ";toggle.setAttribute("aria-label",zh?"暂停轮播":"Pause");
      content.setAttribute("aria-live","off");
      timer=window.setInterval(()=>{
        if(!document.hidden&&(!demo||!paused())&&!hover)show(index+1);
      },Math.max(4000,125000/s.speed));
    };
    prev.onclick=()=>{stop();show(index-1);};next.onclick=()=>{stop();show(index+1);};
    card.addEventListener("focusin",e=>{if(e.target!==toggle)stop();});
    card.onkeydown=e=>{
      if(e.key==="ArrowLeft"||e.key==="ArrowRight"){
        e.preventDefault();stop();show(index+(e.key==="ArrowRight"?1:-1));
        buttons[index].focus({preventScroll:true});
      }
    };
    let start:number|undefined;
    content.onpointerdown=e=>{if(e.isPrimary){start=e.clientX;content.setPointerCapture(e.pointerId);}};
    content.onpointercancel=()=>{start=undefined;};
    content.onpointerup=e=>{
      if(start!==undefined&&Math.abs(e.clientX-start)>38){stop();show(index+(e.clientX<start?1:-1));}
      start=undefined;
    };
    controls.append(prev,dots,next,toggle);
    if(quotes.length>1)card.append(controls);
    stop();show(0);target.append(card);
    return ()=>{stop();card.remove();};
  });
}
