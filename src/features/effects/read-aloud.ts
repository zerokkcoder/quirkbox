import { siteTool, toolButton, ui } from "./site-tool.ts";

function restoreStyle(node:HTMLElement,value:string|null){
  if(value!==null){node.setAttribute("style",value);return;}
  node.removeAttribute("style");
  const empty=node.getAttributeNode("style");
  if(empty)node.removeAttributeNode(empty);
}

export function readAloud(){
  return siteTool((root,demo,zh,s)=>{
    const target=demo?ui("article",""):root.querySelector<HTMLElement>("[data-sr-read]");
    if(!target)return ()=>{};
    if(demo){
      root.style.cssText+=";box-sizing:border-box;padding:11px 13px;border-radius:20px;background:#fbfaf4;color:#17253b;box-shadow:0 16px 44px #0b172c40";
      target.dataset.srRead="";
      target.style.cssText="font:500 12px/1.4 system-ui";
      const paragraphs=zh?[
        "清晨的湖面很安静，木栈道从松林伸向水边。",
        "风从山脊吹下来。观鸟的人会把脚步放得很轻。"
      ]:[
        "The lake is quiet in the morning. A wooden boardwalk leads to the water.",
        "Wind comes down from the ridge. Birdwatchers keep their steps light."
      ];
      for(const text of paragraphs)target.append(ui("p","margin:0 0 6px;border-radius:6px",text));
      root.append(target);
    }
    function collect(){
      return Array.from(target!.querySelectorAll<HTMLElement>("h2,h3,p,blockquote,li")).filter(node=>{
        if(node.hidden||node.closest("[hidden],[aria-hidden=true]"))return false;
        if(node.matches("li")&&node.querySelector("p,blockquote,li"))return false;
        return !!node.textContent?.replace(/\s+/g," ").trim();
      });
    }
    const blocks=collect();
    if(!blocks.length)return ()=>{};
    const synth=typeof window.speechSynthesis==="undefined"?undefined:window.speechSynthesis;
    const supported=!!synth&&typeof SpeechSynthesisUtterance!=="undefined";
    const accent=demo?"var(--accent)":s.color;
    const player=ui("div","box-sizing:border-box;width:100%;max-width:390px;border-radius:18px;background:#12243c;color:#f3f8ff;padding:9px 11px;box-shadow:0 14px 38px #07152855;font:500 14px/1.35 system-ui;"+(demo?"margin-top:7px":"position:fixed;right:16px;bottom:max(16px,env(safe-area-inset-bottom));width:min(390px,calc(100vw - 24px));z-index:2147483000"));
    player.setAttribute("role","region");
    player.setAttribute("aria-label",zh?"文章朗读":"Read aloud");
    const header=ui("div","display:flex;align-items:center;gap:8px;margin-bottom:6px");
    const dot=ui("span","width:8px;height:8px;border-radius:50%;flex:none;background:"+accent);
    const status=ui("span","min-width:0;overflow-wrap:anywhere;color:#dce7fb;font:500 12px/1.35 system-ui",supported?(zh?"准备朗读":"Ready to read"):(zh?"此浏览器不支持朗读":"Speech is unavailable in this browser"));
    status.setAttribute("role","status");status.setAttribute("aria-live","polite");
    header.append(dot,status);
    const actions=ui("div","display:flex;align-items:center;gap:8px;flex-wrap:wrap");
    const play=toolButton(zh?"朗读文章":"Read aloud",zh?"开始朗读":"Listen","flex:1;padding:7px 11px;background:"+accent+";color:#102138;border-radius:10px;min-width:110px");
    const halt=toolButton(zh?"停止朗读":"Stop reading",zh?"停止":"Stop","padding:7px 11px;background:#ffffff18;color:#f3f8ff;border-radius:10px");
    halt.hidden=true;
    play.disabled=!supported;
    actions.append(play,halt);player.append(header,actions);
    root.append(player);
    let state:"idle"|"speaking"|"paused"|"error"=supported?"idle":"error",generation=0,current:HTMLElement|undefined,active:SpeechSynthesisUtterance|undefined,finished=false,hiddenPause=false;
    const originals=new WeakMap<HTMLElement,string|null>();
    function unmark(){
      if(!current)return;
      current.removeAttribute("data-sr-read-now");
      restoreStyle(current,originals.get(current)??null);originals.delete(current);current=undefined;
    }
    function mark(block:HTMLElement){
      originals.set(block,block.getAttribute("style"));
      block.setAttribute("data-sr-read-now","");
      block.style.outline="2px solid "+accent;block.style.outlineOffset="4px";block.style.borderRadius="6px";
      block.style.background="color-mix(in srgb,"+accent+" 12%,transparent)";
      current=block;
    }
    function controls(){
      const speaking=state==="speaking",paused=state==="paused";
      play.textContent=speaking?(zh?"暂停":"Pause"):paused?(zh?"继续":"Resume"):state==="error"?(zh?"开始朗读":"Listen"):finished?(zh?"再次朗读":"Listen again"):(zh?"开始朗读":"Listen");
      play.setAttribute("aria-label",speaking?(zh?"暂停朗读":"Pause reading"):paused?(zh?"继续朗读":"Resume reading"):(zh?"朗读文章":"Read aloud"));
      halt.hidden=state==="idle"||state==="error";
      dot.style.background=speaking?(demo?"var(--accent)":s.color):state==="paused"?"#ffd27a":"#7890b1";
    }
    function cancelSpeech(){
      if(active){
        const wasPaused=state==="paused";
        active=undefined;synth?.cancel();
        if(wasPaused||synth?.paused)synth?.resume();
      }
    }
    function stop(done=false){
      generation++;cancelSpeech();unmark();
      state="idle";finished=done;hiddenPause=false;
      status.textContent=done?(zh?"朗读完成":"Finished reading"):(zh?"朗读已停止":"Reading stopped");
      controls();
    }
    function fail(){
      generation++;active=undefined;unmark();state="error";hiddenPause=false;
      status.textContent=zh?"朗读暂时不可用，请重试或检查浏览器语音设置。":"Speech is unavailable. Try again or check browser speech settings.";
      controls();
    }
    function speak(position:number){
      if(!synth)return fail();
      if(position>=blocks.length){stop(true);return;}
      unmark();mark(blocks[position]);
      status.textContent=zh?"第 "+(position+1)+" / "+blocks.length+" 段":"Paragraph "+(position+1)+" of "+blocks.length;
      state="speaking";hiddenPause=false;controls();
      const language=document.documentElement.lang||navigator.language||"en";
      const utterance=new SpeechSynthesisUtterance(blocks[position].textContent?.replace(/\s+/g," ").trim()??"");
      utterance.lang=language;utterance.rate=1;
      const voices=synth.getVoices?.()??[],base=language.toLowerCase().split("-")[0];
      utterance.voice=voices.find(voice=>voice.lang.toLowerCase()===language.toLowerCase())??voices.find(voice=>voice.lang.toLowerCase().split("-")[0]===base)??null;
      const run=++generation;active=utterance;
      utterance.onend=()=>{if(run!==generation)return;active=undefined;speak(position+1);};
      utterance.onerror=event=>{if(run!==generation||event.error==="canceled"||event.error==="interrupted")return;fail();};
      try{synth.speak(utterance);}catch{fail();}
    }
    play.onclick=()=>{
      if(state==="speaking"){synth?.pause();state="paused";hiddenPause=false;controls();}
      else if(state==="paused"){hiddenPause=false;synth?.resume();state="speaking";controls();}
      else{stop(false);speak(0);}
    };
    halt.onclick=()=>stop();
    function visibility(){
      if(document.hidden&&state==="speaking"){synth?.pause();state="paused";hiddenPause=true;controls();}
      else if(!document.hidden&&state==="paused"&&hiddenPause){hiddenPause=false;synth?.resume();state="speaking";controls();}
    }
    document.addEventListener("visibilitychange",visibility);
    controls();
    return ()=>{
      generation++;cancelSpeech();unmark();
      document.removeEventListener("visibilitychange",visibility);
      play.onclick=null;halt.onclick=null;player.remove();
    };
  });
}
