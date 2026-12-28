import { siteTool, toolButton, ui } from "./site-tool.ts";

export function pagePreloader(){
  return siteTool((root,demo,zh,s,paused)=>{
    const accent=demo?"var(--accent)":s.color;
    const track=ui("div","pointer-events:none;overflow:hidden;position:"+(demo?"relative;height:6px;border-radius:6px;margin:20px 0":"fixed;top:0;left:0;height:4px;z-index:2147483647")+";width:100%;background:#253355");
    track.setAttribute("aria-hidden","true");
    const gradient="linear-gradient(90deg,transparent,"+accent+",white,"+accent+",transparent)";
    const beam=ui("div","height:100%;width:100%;background:"+gradient);
    track.append(beam);
    const sweep=beam.animate([{transform:"translateX(-100%)"},{transform:"translateX(100%)"}],{duration:1200,iterations:demo?3:Infinity});
    if(demo){
      root.style.cssText+=";padding:25px;border-radius:22px;background:#0e1833;color:#fff;box-shadow:0 18px 46px #05163177";
      const text=ui("div","font:650 21px/1.25 system-ui");
      const replay=toolButton(zh?"重新加载":"Replay",zh?"↻  重播":"↻  Replay","background:#283659;color:white;padding:9px 16px");
      root.append(text,track,replay);
      let timer:number;
      function start(){
        window.clearInterval(timer);
        timer=window.setInterval(sync,80);
        sweep.currentTime=520;
        text.textContent=zh?"正在加载页面…":"Loading page…";
        beam.style.background=gradient;
        sync();
      }
      function sync(){
        if(sweep.playState==="finished")return;
        if(paused()&&sweep.playState==="running")sweep.pause();
        else if(!paused()&&sweep.playState==="paused")sweep.play();
      }
      sweep.onfinish=()=>{
        window.clearInterval(timer);
        beam.style.background=accent;
        text.textContent=zh?"页面已就绪":"Page ready";
      };
      replay.onclick=start;start();
      return ()=>{window.clearInterval(timer);sweep.cancel();};
    }
    if(paused())sweep.cancel();
    root.append(track);
    function remove(){
      window.clearTimeout(timeout);
      window.removeEventListener("load",finish);
      sweep.cancel();track.remove();
    }
    function finish(){
      window.clearTimeout(timeout);
      sweep.cancel();beam.style.background=accent;
      if(!paused())track.animate([{opacity:1},{opacity:0}],{duration:320,fill:"forwards"});
      timeout=window.setTimeout(remove,320);
    }
    let timeout=window.setTimeout(remove,8000);
    if(document.readyState==="complete")finish();
    else window.addEventListener("load",finish,{once:true});
    return remove;
  });
}
