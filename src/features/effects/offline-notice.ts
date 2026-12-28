import { siteTool, toolButton, ui } from "./site-tool.ts";

export function offlineNotice(){
  return siteTool((root,demo,zh,s,paused)=>{
    const card=ui("div","display:flex;align-items:center;gap:12px;box-sizing:border-box;border-radius:16px;background:#211c32;color:white;font:600 15px/1.35 system-ui;padding:14px 16px;box-shadow:0 12px 32px #100a2544;"+(demo?"max-width:380px;margin:auto":"position:fixed;bottom:max(14px,env(safe-area-inset-bottom));left:50%;transform:translateX(-50%);width:min(390px,96%);z-index:2147483000"));
    const icon=ui("span","flex:none;width:38px;height:38px;display:grid;place-items:center;border-radius:50%;color:#261833;font:bold 23px system-ui");
    icon.setAttribute("aria-hidden","true");
    const status=ui("div","flex:1");
    status.setAttribute("role","status");
    const close=toolButton(zh?"关闭":"Dismiss","×","background:#ffffff1a;font-size:18px");
    card.append(icon,status,close);
    const toggle=toolButton("","","display:block;margin:18px auto 0;padding:10px 18px;background:white;color:#241734;box-shadow:0 5px 16px #26163222");
    if(demo)root.append(toggle);
    let offline=false,timer:number|undefined;
    function hide(){
      window.clearTimeout(timer);card.remove();
    }
    function display(disconnected:boolean){
      window.clearTimeout(timer);
      offline=disconnected;
      if(!card.isConnected)root.prepend(card);
      icon.style.background=offline?(demo?"var(--accent)":s.color):"#8aefbd";
      icon.textContent=offline?"!":"✓";
      const heading=offline?(zh?"网络已断开":"You’re offline"):(zh?"网络已恢复":"Back online");
      status.replaceChildren(ui("strong","font-size:17px",heading));
      if(offline)status.append(ui("div","font-size:13px;color:#d5d1e4;margin-top:3px",zh?"重新联网后再试":"Try again when connected"));
      if(demo){
        toggle.textContent=offline?(zh?"模拟恢复网络":"Simulate reconnect"):(zh?"模拟断网":"Simulate offline");
        toggle.setAttribute("aria-label",toggle.textContent);
      }else if(!offline)timer=window.setTimeout(hide,3000);
      if(!paused())card.animate([{opacity:.2,translate:"0 8px"},{opacity:1,translate:"0 0"}],210);
    }
    close.onclick=()=>{hide();if(demo)toggle.focus({preventScroll:true});};
    toggle.onclick=()=>display(!offline);
    const disconnect=()=>display(true);
    const reconnect=()=>{if(offline)display(false);};
    if(demo)disconnect();
    else{
      window.addEventListener("offline",disconnect);
      window.addEventListener("online",reconnect);
      if(!navigator.onLine)disconnect();
    }
    return ()=>{
      window.removeEventListener("offline",disconnect);
      window.removeEventListener("online",reconnect);
      hide();toggle.remove();
    };
  });
}
