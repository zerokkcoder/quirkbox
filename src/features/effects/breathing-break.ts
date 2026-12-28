import { siteTool, toolButton, ui } from "./site-tool.ts";

export function breathingPhase(seconds:number){
  const t=seconds%12;
  if(t<4)return {phase:0,left:Math.ceil(4-t),fill:(1-Math.cos(Math.PI*t/4))/2};
  if(t<6)return {phase:1,left:Math.ceil(6-t),fill:1};
  return {phase:2,left:Math.ceil(12-t),fill:(1+Math.cos(Math.PI*(t-6)/6))/2};
}

export function breathingBreak(){
  return siteTool((root,demo,zh,s,paused)=>{
    const triggers=root.querySelectorAll<HTMLButtonElement>('button[type="button"][data-sr-breathe]');
    if(!demo&&!triggers.length)return ()=>{};
    const accent=demo?"var(--accent)":s.color;
    const panel=ui(demo?"div":"dialog","box-sizing:border-box;position:"+(demo?"relative":"fixed")+";padding:10px 20px 16px;border:0;border-radius:24px;color:#edffff;background:radial-gradient(ellipse at 50% 25%,#175767,#0a1b33 80%);margin:auto;width:min(100%,370px);text-align:center;box-shadow:0 18px 52px #07142666;font:600 16px system-ui");
    panel.setAttribute("aria-label",zh?"呼吸放松":"Breathing break");
    const dial=ui("div","height:158px;position:relative;display:grid;place-items:center");
    const ring=ui("div","position:absolute;width:126px;height:126px;border-radius:50%;border:1px solid "+accent+";box-shadow:0 0 0 8px #7eeed820,0 0 0 16px #7eeed812,inset 0 0 32px #81f2df30");
    const label=ui("div","z-index:1;pointer-events:none");
    const phase=ui("div","font-size:17px");
    phase.setAttribute("role","status");
    const number=ui("div","font:600 28px/1.2 system-ui;color:"+accent);
    label.append(phase,number);dial.append(ring,label);
    const toggle=toolButton("","","background:"+accent+";color:#0a2b37;padding:8px 22px;border-radius:22px");
    panel.append(dial,toggle);
    if(panel instanceof HTMLDialogElement){
      const close=toolButton(zh?"关闭":"Close","×","position:absolute;top:10px;right:10px;z-index:2;background:#ffffff18");
      close.onclick=()=>panel.close();
      panel.append(close);
    }
    root.append(panel);
    let elapsed=0,previous=0,frame=0;
    const names=zh?["吸气","停留","呼气"]:["Inhale","Hold","Exhale"];
    function paint(){
      const state=breathingPhase(elapsed);
      if(phase.textContent!==names[state.phase])phase.textContent=names[state.phase];
      if(number.textContent!==String(state.left))number.textContent=String(state.left);
      ring.style.transform="scale("+(paused()?1:.74+.26*state.fill)+")";
    }
    function tick(now:number){
      if(previous)elapsed+=(now-previous)/1000;
      previous=now;
      paint();frame=requestAnimationFrame(tick);
    }
    function play(on:boolean){
      cancelAnimationFrame(frame);
      previous=0;
      frame=on?requestAnimationFrame(tick):0;
      toggle.textContent=on?(zh?"暂停":"Pause"):elapsed?(zh?"继续":"Resume"):(zh?"开始":"Start");
      toggle.setAttribute("aria-label",toggle.textContent);
      paint();
    }
    toggle.onclick=()=>play(!frame);
    function open(){
      if(panel instanceof HTMLDialogElement&&!panel.open){
        elapsed=0;panel.showModal();play(true);
      }
    }
    function stop(){play(false);}
    function visibility(){if(document.hidden)stop();}
    panel.addEventListener("close",stop);
    document.addEventListener("visibilitychange",visibility);
    for(const trigger of triggers)trigger.addEventListener("click",open);
    play(false);
    return ()=>{
      cancelAnimationFrame(frame);
      document.removeEventListener("visibilitychange",visibility);
      for(const trigger of triggers)trigger.removeEventListener("click",open);
      if(panel instanceof HTMLDialogElement)panel.close();
      panel.remove();
    };
  });
}
