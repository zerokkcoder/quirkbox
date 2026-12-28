import { siteTool, toolButton, ui } from "./site-tool.ts";

export function exitPopup(){
  return siteTool((root,demo,zh,s,paused)=>{
    const key="starrudder.exit.v1";
    if(!demo)try{if(sessionStorage.getItem(key))return ()=>{};}catch{}
    const content=demo?ui("div",""):root.querySelector<HTMLElement>("[data-sr-exit][hidden]");
    if(!content)return ()=>{};
    const accent=demo?"var(--accent)":s.color;
    const panel=ui(demo?"div":"dialog","box-sizing:border-box;border:0;border-radius:22px;background:#302337;color:#fff6eb;margin:auto;text-align:center;font:500 15px/1.4 system-ui;padding:18px 22px 22px;box-shadow:0 18px 46px #17091f55;overflow-wrap:anywhere;"+(demo?"max-width:380px":"width:min(390px,92vw);max-height:85dvh;overflow:auto"));
    panel.setAttribute("aria-label",zh?"离开前提示":"Before you leave");
    const close=toolButton(zh?"关闭":"Close","×","display:block;margin-left:auto;background:#ffffff1a;font-size:18px");
    const again=toolButton(zh?"模拟离开":"Simulate exit",zh?"模拟离开":"Simulate exit","display:block;margin:auto;background:white;padding:12px 18px");
    const marker=document.createComment("sr-exit");
    panel.append(close);
    if(demo){
      const code=ui("div","display:inline-block;letter-spacing:.16em;border:1px dashed "+accent+";border-radius:12px;margin-top:14px;padding:8px 18px;font:700 17px monospace;color:"+accent,"TRAIL10");
      content.append(ui("strong","display:block;font:700 26px Georgia,serif",zh?"出发前的小礼物":"Before you go"),
        ui("div","margin-top:6px;color:#f6ded8",zh?"示例优惠 · 下次购物享九折":"Sample offer · 10% off your next trip"),code);
    }
    const events=new AbortController();
    const remove=()=>{
      if(panel instanceof HTMLDialogElement)panel.close();
      if(marker.parentNode){content.hidden=true;marker.replaceWith(content);}
      panel.remove();
    };
    function dismiss(){
      remove();
      if(demo){root.append(again);again.focus({preventScroll:true});}
    }
    const show=()=>{
      if(!demo&&(!content.isConnected||document.hidden||document.querySelector("dialog[open]")))return;
      events.abort();
      if(!demo){
        content.before(marker);content.hidden=false;
        try{sessionStorage.setItem(key,"1");}catch{}
      }
      panel.append(content);root.append(panel);
      if(panel instanceof HTMLDialogElement)panel.showModal();
      if(!paused())panel.animate([{opacity:0,translate:"0 14px"},{opacity:1,translate:"0 0"}],230);
    };
    close.onclick=dismiss;
    panel.addEventListener("cancel",e=>{e.preventDefault();dismiss();});
    again.onclick=()=>{again.remove();show();close.focus({preventScroll:true});};
    if(demo)show();
    else{
      const options={signal:events.signal,passive:true};
      document.documentElement.addEventListener("pointerleave",e=>{
        if(e.pointerType==="mouse"&&e.clientY<=0&&!e.relatedTarget)show();
      },options);
      let y=0,start=0;
      document.addEventListener("touchstart",e=>{
        y=e.touches[0].clientY;start=e.timeStamp;
      },options);
      document.addEventListener("touchmove",e=>{
        if(e.touches.length===1&&scrollY>120&&e.timeStamp-start<450&&e.touches[0].clientY-y>90)show();
      },options);
    }
    return ()=>{events.abort();remove();again.remove();};
  });
}
