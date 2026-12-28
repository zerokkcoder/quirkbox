import { siteTool, toolButton, ui } from "./site-tool.ts";

export function lightbox(){
  return siteTool((root,demo,zh,s,paused)=>{
    const accent=demo?"var(--accent)":s.color;
    if(demo){
      root.style.cssText+=";display:grid;grid-template-columns:1.5fr 1fr;gap:7px;background:#112438;padding:9px;border-radius:19px;box-shadow:0 15px 48px #08142766";
      const captions=zh?["日落山谷","海上明月","云间雪峰"]:["Sunset valley","Moonlit sea","Snow peaks"];
      const scenes=[
        '<path fill="#d26750" d="M0 92L72 64 145 135 240 68V240H0"/><path fill="#753857" d="M0 72L94 141 240 98V240H0"/><path fill="#ffb95c" d="M104 138Q215 155 91 168T162 240H72Q-4 182 90 164T104 138"/><path fill="#2a2546" d="M0 204L28 65 61 203ZM42 194L64 115 84 192ZM185 182L210 73 234 180Z"/>',
        '<path fill="#184665" d="M0 103H240V240H0"/><path stroke="#6edddb" stroke-width="5" d="M117 113h62m-86 13h48m-33 14h79m-60 17h25m-54 22h71"/><path fill="#12263e" d="M0 68L96 126 0 152ZM240 132L160 175 240 192Z"/>',
        '<path fill="#38677b" d="M0 164L94 33 150 110 185 67 240 142V240H0"/><path fill="#fffaf2" d="M46 100L94 33 130 83 108 76 96 91 76 81ZM159 99L185 67 209 100 184 90Z"/><path fill="#164454" d="M0 112Q132 213 240 126V240H0"/>'
      ];
      scenes.forEach((art,i)=>{
        const button=toolButton(captions[i],"","display:block;position:relative;padding:0;overflow:hidden;cursor:zoom-in;"+(i?"":"grid-row:span 2"));
        button.dataset.srLightbox="";
        const img=ui("img","display:block;width:100%;height:"+ (i?"clamp(73px,15cqw,94px)":"100%")+";object-fit:cover;"+(i?"":"position:absolute;inset:0"));
        img.alt=captions[i];
        img.src="data:image/svg+xml,"+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240"><rect width="240" height="240" fill="'+["#ffae74","#286795","#9fdcd9"][i]+'"/><circle fill="#fff4c6" cx="148" cy="75" r="32"/>'+art+'</svg>');
        button.append(img);root.append(button);
      });
      root.firstElementChild!.append(ui("span","position:absolute;bottom:10px;left:10px;border-radius:50%;width:32px;line-height:32px;background:"+accent+";color:#142435;font-size:19px","⤢"));
    }
    const buttons=Array.from(root.querySelectorAll<HTMLButtonElement>('button[type="button"][data-sr-lightbox]')).filter(b=>b.querySelector("img"));
    if(!buttons.length)return ()=>{};
    const box=ui("dialog","border:0;border-radius:18px;padding:10px;background:#0c1728;color:white;max-width:92vw;max-height:90dvh;box-sizing:border-box;font:600 14px system-ui");
    box.setAttribute("aria-label",zh?"图片浏览":"Image gallery");
    const image=ui("img","display:block;max-width:84vw;max-height:70dvh;object-fit:contain;border-radius:12px;margin:auto;touch-action:pan-y pinch-zoom");
    const row=ui("div","display:flex;align-items:center;gap:6px;margin-top:8px");
    const caption=ui("span","flex:1;text-align:center;overflow-wrap:anywhere");
    caption.setAttribute("aria-live","polite");
    const prev=toolButton(zh?"上一张":"Previous","←");
    const next=toolButton(zh?"下一张":"Next","→");
    const close=toolButton(zh?"关闭":"Close","×","color:#172234;background:"+accent);
    row.append(prev,caption,next,close);box.append(image,row);root.append(box);
    prev.hidden=next.hidden=buttons.length===1;
    let at=0;
    function show(index:number){
      at=(index+buttons.length)%buttons.length;
      const source=buttons[at].querySelector("img")!;
      image.src=source.currentSrc||source.src;image.alt=source.alt;
      caption.textContent=(at+1)+" / "+buttons.length+"  "+source.alt;
      if(!paused())image.animate([{opacity:.5},{opacity:1}],180);
    }
    const open=(e:MouseEvent)=>{
      const button=e.currentTarget as HTMLButtonElement;
      button.focus({preventScroll:true});
      show(buttons.indexOf(button));box.showModal();close.focus();
    };
    for(const button of buttons)button.addEventListener("click",open);
    close.onclick=()=>box.close();
    prev.onclick=()=>show(at-1);next.onclick=()=>show(at+1);
    box.onkeydown=e=>{
      if(e.key==="ArrowRight"||e.key==="ArrowLeft"){e.preventDefault();show(at+(e.key==="ArrowRight"?1:-1));}
    };
    let start=0;
    image.draggable=false;
    image.onpointerdown=e=>{start=e.clientX;image.setPointerCapture(e.pointerId);};
    image.onpointerup=e=>{if(Math.abs(e.clientX-start)>40)show(at+(e.clientX<start?1:-1));};
    return ()=>{
      for(const button of buttons)button.removeEventListener("click",open);
      box.close();box.remove();
    };
  });
}
