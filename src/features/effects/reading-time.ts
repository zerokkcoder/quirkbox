import { siteTool, ui } from "./site-tool.ts";

export function readingMinutes(text:string, speed=200){
  const cjk=/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/gu;
  const rest=text.replace(cjk," ");
  const characters=text.match(cjk)?.length??0;
  const words=rest.match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu)?.length??0;
  return Math.ceil((characters/2+words)/speed);
}

export function readingTime(){
  return siteTool((root,demo,zh,s)=>{
    const badges:HTMLElement[]=[];
    for(const article of demo?[root]:root.querySelectorAll<HTMLElement>("[data-sr-reading]")){
      const text=demo?"":article.innerText;
      if(!demo&&(!article.getClientRects().length||!readingMinutes(text)))continue;
      const badge=ui("div","display:inline-flex;align-items:center;gap:7px;border-radius:18px;padding:6px 12px;font:650 14px/1.35 system-ui;background:"+(demo?"var(--accent)":s.color)+";color:#241d1a");
      const label=ui("span","");
      badge.append(ui("span","font-size:18px;line-height:1","◷"),label);
      function show(speed:number){
        const mins=demo?Math.ceil(1050/speed):readingMinutes(text,speed);
        label.textContent=zh?"约 "+mins+" 分钟读完":mins+" min read";
      }
      show(200);badges.push(badge);
      if(!demo){article.prepend(badge);continue;}
      article.style.cssText+=";background:#fff9e9;padding:18px 22px;border-radius:16px;box-shadow:0 16px 46px #23101d55;color:#32231a";
      const title=ui("div","font:700 clamp(21px,6cqw,31px)/1.2 Georgia,serif;margin:10px 0",zh?"穿过风的山谷":"Through the valley");
      const speed=ui("input","display:block;width:100%;accent-color:#9f4a24;cursor:pointer;margin:10px 0 0");
      speed.type="range";speed.min="100";speed.max="400";speed.step="25";speed.value="200";
      speed.setAttribute("aria-label",zh?"阅读速度":"Reading speed");
      const info=ui("div","border-top:1px solid #daceb5;padding-top:12px;font-size:13px");
      function update(){
        const n=speed.valueAsNumber;
        info.textContent=zh?"2,100 字 · 每分钟 "+n*2+" 字":"1,050 words · "+n+" words/min";
        show(n);
      }
      speed.oninput=update;update();article.append(badge,title,info,speed);
    }
    return ()=>{for(const badge of badges)badge.remove();};
  });
}
