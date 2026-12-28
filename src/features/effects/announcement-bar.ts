import { siteTool, toolButton, ui } from "./site-tool.ts";

export function announcementBar(){
  return siteTool((root,demo,zh,s,paused)=>{
    const messages=demo ? (zh?["山野露营季 · 即刻启程","周末徒步路线已更新","加入我们的星空之夜"]:["Camping season is here","New weekend trails","Join our stargazing night"])
      : Array.from(root.querySelectorAll("[data-sr-announcement]"),el=>el.textContent?.trim()).filter((v):v is string=>!!v);
    if(!messages.length)return ()=>{};
    const bar=ui("div","position:relative;display:flex;align-items:center;justify-content:center;gap:2px;padding:6px;box-sizing:border-box;color:white;background:#102738;font:600 14px/1.4 system-ui;z-index:2147483000");
    bar.setAttribute("role","region");bar.setAttribute("aria-label",zh?"公告":"Announcements");
    if(demo){
      root.style.cssText+=";border-radius:18px;overflow:hidden;box-shadow:0 18px 48px #05152e45";
      const vista=ui("div","position:relative;overflow:hidden;height:clamp(132px,35cqw,204px);background:linear-gradient(180deg,#8fddd7,#ffe4a8)");
      vista.append(ui("div","position:absolute;right:15%;top:12%;width:20%;aspect-ratio:1;border-radius:50%;background:#fff8c4;box-shadow:0 0 0 16px #fff4aa38"));
      for(const [i,col] of ["#59a4a3","#28777e","#0c515b"].entries()){
        vista.append(ui("div","position:absolute;inset:0;background:"+col+";clip-path:polygon(0 "+(25+i*18)+"%,24% "+(8+i*27)+"%,58% "+(62+i*10)+"%,80% "+(36+i*19)+"%,100% "+(12+i*27)+"%,100% 100%,0 100%)"));
      }
      vista.append(ui("div","position:absolute;bottom:14%;left:8%;font:800 clamp(21px,7cqw,38px)/1 system-ui;color:#fffef4;letter-spacing:-.04em",zh?"向山野出发":"Into the wild"));
      root.append(vista);
    }
    const label=ui("span","flex:1;max-width:620px;overflow-wrap:anywhere;text-align:center;font-size:"+(demo?"clamp(11px,3.3cqw,15px)":"14px"));
    const prev=toolButton(zh?"上一条":"Previous","‹","font-size:22px");
    const next=toolButton(zh?"下一条":"Next","›","font-size:22px");
    const toggle=toolButton(zh?"暂停轮播":"Pause rotation","Ⅱ","color:"+(demo?"var(--accent)":s.color));
    const dismiss=toolButton(zh?"关闭公告":"Dismiss","×","font-size:20px");
    const again=toolButton(zh?"重新显示公告":"Show announcements","↻","position:absolute;top:8px;right:8px;background:#fff");
    let current=0, stopped=!demo&&paused(), hover=false, focused=false;
    function show(delta:number){
      current=(current+messages.length+delta)%messages.length;
      label.textContent=messages[current];
      if(!paused()&&delta)label.animate([{opacity:.25,translate:"0 4px"},{opacity:1,translate:"0 0"}],230);
    }
    function icon(){
      toggle.textContent=stopped?"▶":"Ⅱ";
      toggle.setAttribute("aria-label",stopped?(zh?"开始轮播":"Start rotation"):(zh?"暂停轮播":"Pause rotation"));
    }
    prev.onclick=()=>show(-1);next.onclick=()=>show(1);
    toggle.onclick=()=>{stopped=!stopped;focused=false;icon();};
    bar.onpointerenter=e=>{hover=e.pointerType==="mouse";};bar.onpointerleave=()=>{hover=false;};
    bar.addEventListener("focusin",e=>{focused=e.target instanceof Element&&e.target.matches(":focus-visible");});
    bar.addEventListener("focusout",()=>{focused=false;});
    if(messages.length>1)bar.append(prev,label,next,toggle);
    else bar.append(label);
    bar.append(dismiss);root.prepend(bar);show(0);icon();
    const timer=messages.length>1?window.setInterval(()=>{
      if(!stopped&&(!demo||!paused())&&!hover&&!focused&&!document.hidden&&bar.isConnected)show(1);
    },Math.max(4000,125000/s.speed)):undefined;
    dismiss.onclick=()=>{
      bar.remove();
      if(demo){root.append(again);again.focus();}
      else window.clearInterval(timer);
    };
    again.onclick=()=>{again.remove();root.prepend(bar);hover=focused=false;prev.focus();};
    return ()=>{window.clearInterval(timer);bar.remove();again.remove();};
  });
}
