import { siteTool, toolButton, ui } from "./site-tool.ts";

export function socialProof(){
  return siteTool((root,demo,zh,s,paused)=>{
    const events=demo?(zh?["山野水壶收到一条五星评价","周末徒步活动新增一位报名者","露营指南收到一条新留言"]:["Trail flask received a five-star review","A hiker joined the weekend walk","A new comment on the camping guide"]):
      Array.from(root.querySelectorAll("[data-sr-proof]"),el=>el.textContent!.trim()).filter(Boolean);
    if(!events.length)return ()=>{};
    const card=ui("div","box-sizing:border-box;display:flex;align-items:center;gap:12px;padding:16px;background:#f8fbff;color:#162849;border-radius:20px;box-shadow:0 18px 45px #07152855;font:600 15px/1.35 system-ui;"+(demo?"max-width:380px;margin:auto":"position:fixed;bottom:max(16px,env(safe-area-inset-bottom));left:12px;z-index:2147483000;width:min(380px,calc(100% - 24px))"));
    const icon=ui("div","flex:none;width:44px;height:44px;border-radius:50%;background:"+(demo?"var(--accent)":s.color)+";display:grid;place-items:center;font-size:24px","✦");
    icon.setAttribute("aria-hidden","true");
    const body=ui("div","flex:1;min-width:0");
    const text=ui("div","overflow-wrap:anywhere;max-height:30vh;overflow:auto");
    const actions=ui("div","display:flex;align-items:center;gap:6px;color:#435575;font-size:12px;margin-top:6px");
    const index=ui("span","margin-right:auto");
    const toggle=toolButton(zh?"暂停":"Pause","Ⅱ","background:#e9eff9");
    const next=toolButton(zh?"下一条":"Next","→","background:#e9eff9");
    const close=toolButton(zh?"关闭":"Dismiss","×","align-self:flex-start;background:#edf2fa");
    const replay=toolButton(zh?"重新显示":"Show updates",zh?"重新显示":"Show updates","display:block;margin:auto;background:white;padding:9px 16px");
    body.append(ui("div","font-size:12px;letter-spacing:.06em;color:#596681;margin-bottom:5px",demo?(zh?"动态示例":"SAMPLE ACTIVITY"):(zh?"近期动态":"Recent activity")),text);
    actions.append(index,toggle,next);
    if(events.length>1)body.append(actions);
    card.append(icon,body,close);
    let current=0,stopped=!demo&&paused();
    function show(){
      text.textContent=events[current];
      index.textContent=(current+1)+" / "+events.length;
      if(!paused())text.animate([{opacity:.15,translate:"0 6px"},{opacity:1,translate:"0 0"}],230);
    }
    function state(){
      toggle.textContent=stopped?"▶":"Ⅱ";
      toggle.setAttribute("aria-label",stopped?(zh?"播放":"Play"):(zh?"暂停":"Pause"));
      text.setAttribute("aria-live",stopped?"polite":"off");
    }
    function advance(){current=(current+1)%events.length;show();}
    next.onclick=()=>{stopped=true;state();advance();};
    let hover=false;
    card.onpointerenter=e=>{hover=e.pointerType==="mouse";};
    card.onpointerleave=()=>{hover=false;};
    toggle.onclick=()=>{hover=false;stopped=!stopped;state();};
    const timer=events.length>1?window.setInterval(()=>{
      if(!stopped&&(!demo||!paused())&&!document.hidden&&card.isConnected&&!hover)advance();
    },Math.max(4500,150000/s.speed)):undefined;
    close.onclick=()=>{
      card.remove();
      if(demo){root.append(replay);replay.focus();}
      else window.clearInterval(timer);
    };
    replay.onclick=()=>{hover=false;replay.remove();root.append(card);show();close.focus();};
    root.append(card);state();show();
    return ()=>{window.clearInterval(timer);card.remove();replay.remove();};
  });
}
