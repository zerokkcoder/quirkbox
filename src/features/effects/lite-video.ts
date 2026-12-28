import { siteTool, toolButton, ui } from "./site-tool.ts";

export function youtubeEmbed(id:string){
  if(/^[\w-]{11}$/.test(id))return "https://www.youtube-nocookie.com/embed/"+id+"?autoplay=1";
}

export function liteVideo(){
  return siteTool((root,demo,zh,s,paused)=>{
    if(!demo){
      const cleanup:(()=>void)[]=[];
      for(const button of root.querySelectorAll<HTMLButtonElement>('button[type="button"][data-sr-youtube]')){
        const src=youtubeEmbed(button.dataset.srYoutube!);
        if(!src)continue;
        const frame=ui("iframe","display:block;width:100%;aspect-ratio:16/9;border:0");
        frame.title=button.getAttribute("aria-label")||button.querySelector("img")?.alt||button.textContent?.trim()||(zh?"视频":"Video");
        frame.allow="autoplay; fullscreen; picture-in-picture";
        frame.referrerPolicy="strict-origin-when-cross-origin";
        const play=()=>{
          frame.src=src;
          button.replaceWith(frame);
          frame.focus({preventScroll:true});
        };
        button.addEventListener("click",play);
        cleanup.push(()=>{button.removeEventListener("click",play);frame.replaceWith(button);});
      }
      return ()=>{for(const remove of cleanup)remove();};
    }
    const scene=ui("div","position:relative;margin:auto;overflow:hidden;width:min(100%,400px);aspect-ratio:16/9;border-radius:19px;background:linear-gradient(#5d91c8,#ffba9d 57%,#ffeab7);box-shadow:0 16px 46px #07193866");
    scene.append(ui("div","position:absolute;top:17%;left:67%;width:19%;aspect-ratio:1;background:#fff6c5;border-radius:50%;box-shadow:0 0 0 13px #ffe28533,0 0 0 26px #ffe28522"));
    for(const [i,color] of ["#a16e89","#495381","#142f51"].entries()){
      scene.append(ui("div","position:absolute;inset:0;background:"+color+";clip-path:polygon(0 "+(38+i*19)+"%,20% "+(64+i*14)+"%,39% "+(35+i*21)+"%,70% "+(69+i*14)+"%,100% "+(43+i*16)+"%,100% 100%,0 100%)"));
    }
    const balloon=ui("div","position:absolute;left:20%;top:24%;width:14%;aspect-ratio:1;border-radius:50% 50% 47% 47%;background:#ff7349;box-shadow:inset -5px -4px 8px #82213655");
    balloon.append(ui("div","position:absolute;inset:0 23%;background:#fff0aa;border-radius:50%"),ui("div","position:absolute;inset:0 39%;background:#eb543e;border-radius:50%"),ui("div","position:absolute;top:102%;left:36%;width:28%;height:20%;background:#703831;border-radius:2px"));
    const toggle=toolButton(zh?"播放":"Play","▶","position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:54px;height:54px;background:#0c1c36dd;border-radius:50%;font-size:22px;color:white;box-shadow:0 0 0 2px #ffffffaa");
    const caption=ui("div","position:absolute;bottom:13px;left:16px;color:white;font:700 14px system-ui;text-shadow:0 1px 6px #112244",zh?"日落飞行 · 00:08":"Sunset flight · 00:08");
    const progress=ui("div","position:absolute;bottom:0;left:0;width:100%;height:4px;background:var(--accent);transform-origin:left;transform:scaleX(0)");
    scene.append(balloon,caption,toggle,progress);root.append(scene);
    let frame=0,elapsed=0,previous=0,manual=false;
    function update(){
      const playing=!!frame;
      toggle.textContent=playing?"Ⅱ":"▶";
      toggle.setAttribute("aria-label",playing?(zh?"暂停":"Pause"):(zh?"播放":"Play"));
      toggle.style.top=playing?"22%":"50%";
      toggle.style.left=playing?"88%":"50%";
      toggle.style.width=toggle.style.height=playing?"36px":"54px";
    }
    function tick(now:number){
      if(previous)elapsed+=Math.min(now-previous,100);
      previous=now;
      const t=Math.min(1,elapsed/8000);
      balloon.style.transform="translate("+t*302+"%,"+(-15*Math.sin(t*8)-t*45)+"%)";
      progress.style.transform="scaleX("+t+")";
      if(!paused())manual=false;
      if(t===1||(!manual&&paused())){frame=0;update();return;}
      frame=requestAnimationFrame(tick);
    }
    toggle.onclick=()=>{
      if(frame){cancelAnimationFrame(frame);frame=0;}
      else{
        if(elapsed>=8000)elapsed=0;
        previous=0;manual=paused();frame=requestAnimationFrame(tick);
      }
      update();
    };
    return ()=>cancelAnimationFrame(frame);
  });
}
