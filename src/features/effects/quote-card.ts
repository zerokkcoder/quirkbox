import { siteTool, toolButton, ui } from "./site-tool.ts";

export function quoteCard(){
  return siteTool((root,demo,zh,s)=>{
    const target=demo?root:root.querySelector<HTMLElement>("[data-sr-quote-card]");
    if(!target)return ()=>{};
    const credit=demo?"StarRudder · Field notes":[document.title,location.hostname].filter(Boolean).join(" · ");
    const sample=zh?"山风吹过松林，湖面收下了最后一束光。":"The lake holds the last light of the day.";
    const accent=demo?"var(--accent)":s.color;
    if(demo){
      root.style.cssText+=";box-sizing:border-box;padding:14px 20px;border-radius:18px;color:#fff8ee;background:radial-gradient(circle at 95% 10%,#af565e,transparent 48%),#372039;box-shadow:0 16px 44px #33102955";
      root.append(ui("div","height:26px;font:700 48px/1 Georgia;color:"+accent,"“"),
        ui("blockquote","margin:0 0 8px;font:600 clamp(18px,5.6cqw,26px)/1.25 Georgia,serif;user-select:text",sample),
        ui("small","color:"+accent,credit));
    }
    const bar=ui("div","display:flex;align-items:center;gap:10px;margin-top:10px;flex-wrap:wrap;"+(demo?"":"position:fixed;bottom:max(16px,env(safe-area-inset-bottom));left:50%;transform:translateX(-50%);width:max-content;max-width:94vw;background:#372039;color:white;border-radius:16px;padding:10px;z-index:2147483000"));
    const button=toolButton(zh?"保存引用图片":"Save quote as PNG",zh?"保存 PNG":"Save PNG","padding:9px 14px;background:"+accent+";color:#27152e");
    const status=ui("span","font:500 13px system-ui");
    status.setAttribute("role","status");
    bar.append(button,status);
    let quote=demo?sample:"";
    const source=demo?root.querySelector("blockquote")!:target;
    function update(){
      const scope=root.getRootNode() as ShadowRoot&{getSelection?:()=>Selection|null};
      const selection=scope.getSelection?.()??window.getSelection();
      const inside=selection&&source.contains(selection.anchorNode)&&source.contains(selection.focusNode);
      const text=inside?selection.toString().replace(/\s+/g," ").trim():"";
      if(!text&&bar.matches(":focus-within"))return;
      quote=text||(demo?sample:"");
      const length=Array.from(quote).length;
      button.disabled=length>160;
      status.textContent=length>160?(zh?"请选取 160 字以内":"Select up to 160 characters"):demo&&!text?(zh?"可选取部分文字":"Select a passage"):length+" / 160";
      if(quote){if(!bar.isConnected)root.append(bar);}else bar.remove();
    }
    function dismiss(){if(!demo){quote="";bar.remove();}}
    function escape(e:KeyboardEvent){if(e.key==="Escape")dismiss();}
    if(!demo){
      const close=toolButton(zh?"关闭":"Dismiss","×");
      close.onclick=dismiss;bar.append(close);
    }
    button.onpointerdown=e=>{if(e.pointerType==="mouse")e.preventDefault();};
    button.onclick=()=>{
      if(!quote||button.disabled)return;
      const canvas=ui("canvas","");
      canvas.width=1200;canvas.height=900;
      const c=canvas.getContext("2d");
      if(!c)return;
      c.fillStyle="#372039";c.fillRect(0,0,1200,900);
      const glow=c.createRadialGradient(1100,50,0,1100,50,700);
      glow.addColorStop(0,"#af565e");glow.addColorStop(1,"#af565e00");
      c.fillStyle=glow;c.fillRect(0,0,1200,900);
      c.fillStyle=demo?getComputedStyle(button).backgroundColor:s.color;
      c.font="bold 160px Georgia";c.fillText("“",85,186);
      c.font="500 32px system-ui";c.fillText(credit,90,819,1020);
      let size=78,lines:string[]=[];
      do{
        c.font="600 "+size+"px Georgia,serif";
        lines=[];
        let line="";
        for(const token of quote.match(/[a-zA-Z0-9'’\-]+|\S\s*|\s+/gu)??[]){
          if(c.measureText(line+token).width>1020){
            if(line.trim())lines.push(line.trimEnd());
            line="";
            for(const ch of token.trimStart()){
              if(line&&c.measureText(line+ch).width>1020){lines.push(line);line="";}
              line+=ch;
            }
          }else line+=token;
        }
        if(line.trim())lines.push(line.trimEnd());
        if(lines.length*size*1.35<=570||size<=32)break;
        size-=2;
      }while(true);
      c.fillStyle="#fff8ee";c.textBaseline="middle";
      lines.forEach((line,i)=>c.fillText(line,90,455+(i-(lines.length-1)/2)*size*1.35,1020));
      const link=ui("a","");
      link.download="quote.png";link.href=canvas.toDataURL("image/png");link.click();
    };
    document.addEventListener("selectionchange",update);
    document.addEventListener("keydown",escape);
    if(demo)update();
    return ()=>{
      document.removeEventListener("selectionchange",update);
      document.removeEventListener("keydown",escape);
      bar.remove();
    };
  });
}
