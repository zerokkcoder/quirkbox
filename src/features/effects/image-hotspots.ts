import { siteTool, toolButton, ui } from "./site-tool.ts";

export function imageHotspots(){
  return siteTool((root,demo,zh,s,paused)=>{
    if(demo){
      root.dataset.srImage="";
      root.style.cssText+=";border-radius:20px;box-shadow:0 18px 52px #07163566";
      const picture=ui("img","display:block;width:100%;border-radius:20px;min-height:155px");
      picture.alt=zh?"山谷湖畔的木屋与独木舟":"A cabin and canoe on a mountain lake";
      const art='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 240"><rect width="480" height="240" fill="#ffce8b"/><circle cx="340" cy="61" r="39" fill="#fff4c4"/><path fill="#aa6a77" d="M0 115L105 15 142 55 187 27 330 138 440 44 480 76V180H0"/><path fill="#fff5d1" d="M65 53L105 15 139 52 110 42 100 53 90 42Z"/><path fill="#3a5969" d="M0 61L112 110 230 74 315 115 480 69V157H0"/><path fill="#439295" d="M0 141H480V240H0"/><path fill="#113e48" d="M0 115L144 137 247 161 0 191Z"/><path fill="#dc7042" d="M105 101H191V150H105Z"/><path fill="#6b3438" d="M92 106L130 69H179L206 108Z"/><path fill="#ffed98" d="M119 117H138V136H119ZM157 116H177V150H157Z"/><path fill="#122f39" d="M17 142L51 34 86 148ZM58 145L79 66 105 150ZM385 159L431 16 470 147ZM441 150L475 56 515 157Z"/><path stroke="#8cd0bf" stroke-width="3" d="M235 173h88m12-17h40m-186 58h84m56 5h94M55 202h96"/><path fill="#f28445" d="M270 187Q315 202 383 186L365 205H290Z"/><path stroke="#ffdb84" stroke-width="5" d="M307 177l34 34"/></svg>';
      picture.src="data:image/svg+xml,"+encodeURIComponent(art);
      root.append(picture);
      const captions=zh?["雪峰 · 海拔 3260 米","湖畔木屋 · 两人入住","独木舟 · 日落前归还"]:["Summit · 3,260 m","Lakeside cabin · Sleeps two","Canoe · Return by sunset"];
      ["22,18","32,51","68,81"].forEach((pos,i)=>{
        const desc=ui("span","display:none",captions[i]);desc.dataset.srSpot=pos;root.append(desc);
      });
    }
    const cleanup:(()=>void)[]=[];
    let active:HTMLElement[]=[];
    let close:()=>void=()=>{};
    for(const wrap of demo?[root]:root.querySelectorAll<HTMLElement>("[data-sr-image]")){
      const original=wrap.style.position;
      const relative=getComputedStyle(wrap).position==="static";
      if(relative)wrap.style.position="relative";
      const overlay=ui("div","position:absolute;inset:0;pointer-events:none");
      wrap.append(overlay);
      cleanup.push(()=>{
        overlay.remove();
        if(relative&&wrap.style.position==="relative")wrap.style.position=original;
      });
      for(const el of wrap.querySelectorAll<HTMLElement>("[data-sr-spot]")){
        const coords=el.dataset.srSpot!.split(",");
        const text=el.textContent?.trim();
        if(!text||coords.length!==2||coords.some(v=>!v.trim()||!Number.isFinite(+v)||+v<0||+v>100))continue;
        const [x,y]=coords.map(Number);
        const pin=toolButton(text,"+","position:absolute;pointer-events:auto;transform:translate(-50%,-50%);color:#102337;font-size:21px;background:white;border-radius:50%;box-shadow:0 0 0 5px "+(demo?"var(--accent)":s.color)+" ,0 6px 15px #0c223577");
        pin.style.left="clamp(20px,"+x+"%,100% - 20px)";
        pin.style.top="clamp(20px,"+y+"%,100% - 20px)";
        pin.setAttribute("aria-expanded","false");
        overlay.append(pin);
        let open=false,pinned=false;
        function show(){
          if(open)return;
          close();open=true;
          const card=ui("div","position:absolute;z-index:1;box-sizing:border-box;pointer-events:auto;overflow:auto;width:min(190px,96%);max-height:45%;padding:10px 13px;overflow-wrap:anywhere;border-radius:12px;background:#101e31;color:#fff;box-shadow:0 7px 16px #08132836;font:600 13px/1.35 system-ui",text);
          active=[pin,card];
          card.dataset.srCard="";
          overlay.append(card);
          card.style.left=Math.max(0,Math.min(overlay.clientWidth-card.offsetWidth,pin.offsetLeft-card.offsetWidth/2))+"px";
          const above=pin.offsetTop>overlay.clientHeight/2;
          card.style.top=Math.max(0,Math.min(overlay.clientHeight-card.offsetHeight,pin.offsetTop+(above?-card.offsetHeight-24:24)))+"px";
          pin.setAttribute("aria-expanded","true");pin.textContent="−";
          if(!paused())card.animate([{opacity:0},{opacity:1}],180);
          close=()=>{card.remove();active=[];open=pinned=false;pin.setAttribute("aria-expanded","false");pin.textContent="+";};
        }
        pin.onpointerenter=e=>{if(e.pointerType==="mouse")show();};
        pin.onclick=()=>{if(pinned)close();else{show();pinned=true;}};
        pin.onblur=()=>{if(open&&!pinned)close();};
        const leave=()=>{if(open&&!pinned)close();};
        wrap.addEventListener("pointerleave",leave);
        cleanup.push(()=>wrap.removeEventListener("pointerleave",leave));
      }
    }
    function key(e:KeyboardEvent){if(e.key==="Escape")close();}
    function outside(e:Event){if(!active.some(node=>e.composedPath().includes(node)))close();}
    document.addEventListener("keydown",key);
    document.addEventListener("pointerdown",outside);
    window.addEventListener("resize",closeCard);
    function closeCard(){close();}
    return ()=>{
      document.removeEventListener("keydown",key);document.removeEventListener("pointerdown",outside);
      window.removeEventListener("resize",closeCard);
      for(const remove of cleanup)remove();
    };
  });
}
