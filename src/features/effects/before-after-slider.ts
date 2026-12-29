import { siteTool, ui } from "./site-tool.ts";

export function sliderPosition(value:string|number|undefined,fallback=50){
  const number=Number(value);
  if(!Number.isFinite(number))return fallback;
  return Math.min(100,Math.max(0,number));
}

function restoreStyle(node:HTMLElement,value:string|null){
  if(value!==null){node.setAttribute("style",value);return;}
  node.removeAttribute("style");
  const empty=node.getAttributeNode("style");if(empty)node.removeAttributeNode(empty);
}

export function beforeAfterSlider(){
  return siteTool((root,demo,zh,s)=>{
    const accent=demo?"var(--accent)":s.color;
    let target:HTMLElement|undefined;
    if(demo){
      root.style.cssText+=";box-sizing:border-box;padding:11px;border-radius:20px;background:#182a3f;box-shadow:0 18px 46px #07152866";
      target=ui("div","");target.dataset.srBeforeAfter="2 / 1";target.dataset.srPosition="48";
      const before='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 240"><rect width="480" height="240" fill="#b8c4cd"/><path fill="#94a4b0" d="M0 146L91 64 153 121 224 58 342 160 420 84 480 115V240H0"/><path fill="#667e8e" d="M0 163C147 141 322 189 480 156V240H0"/><path fill="#455e6e" d="M83 134H183V187H83Z"/><path fill="#6e7d87" d="M67 139L128 92H184L216 139Z"/><path fill="#d8dde1" d="M101 152H123V172H101Z"/><path fill="#cbd4da" d="M20 186L52 73 86 187ZM391 184L428 38 468 186Z"/></svg>';
      const after='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 240"><rect width="480" height="240" fill="#ffd08d"/><circle cx="372" cy="54" r="31" fill="#fff1bd"/><path fill="#6c547d" d="M0 141L93 57 151 104 226 46 346 151 420 76 480 111V240H0"/><path fill="#286f79" d="M0 158C158 135 321 188 480 149V240H0"/><path fill="#18515e" d="M0 179C143 154 313 213 480 173V240H0"/><path fill="#f4e2b8" d="M83 132H184V187H83Z"/><path fill="#b94f54" d="M66 139L127 88H184L216 139Z"/><path fill="#ffd76c" d="M101 151H122V171H101ZM154 151H176V178H154Z"/><path fill="#143b44" d="M19 187L52 70 86 187ZM390 185L428 34 469 187Z"/></svg>';
      target.dataset.srBefore="data:image/svg+xml,"+encodeURIComponent(before);
      target.dataset.srAfter="data:image/svg+xml,"+encodeURIComponent(after);
      root.append(target);
    }
    const targets=demo?[target!]:Array.from(root.querySelectorAll<HTMLElement>("[data-sr-before-after]"));
    const cleanups:(()=>void)[]=[];
    for(const box of targets){
      const beforeSource=box.querySelector<HTMLImageElement>("img[data-sr-before]");
      const afterSource=box.querySelector<HTMLImageElement>("img[data-sr-after]");
      let beforeSrc=beforeSource?.currentSrc||beforeSource?.src||box.dataset.srBefore||"";
      let afterSrc=afterSource?.currentSrc||afterSource?.src||box.dataset.srAfter||"";
      try{if(beforeSrc)beforeSrc=new URL(beforeSrc,location.href).href;if(afterSrc)afterSrc=new URL(afterSrc,location.href).href;}catch{continue;}
      if(!beforeSrc||!afterSrc)continue;
      const beforeAlt=beforeSource?.alt||box.dataset.srBeforeAlt||(zh?"修改前":"Before");
      const afterAlt=afterSource?.alt||box.dataset.srAfterAlt||(zh?"修改后":"After");
      const originalStyle=box.getAttribute("style");
      const hasImages=!!beforeSource||!!afterSource;
      if(getComputedStyle(box).position==="static")box.style.position="relative";
      box.style.overflow="hidden";
      if(!hasImages){
        const ratio=box.dataset.srBeforeAfter||"";
        box.style.aspectRatio=/^\d+(?:\.\d+)?\s*\/\s*\d+(?:\.\d+)?$/.test(ratio)?ratio:"16 / 9";
      }
      const viewport=ui("div","position:absolute;inset:0;z-index:2;overflow:hidden;border-radius:inherit;background:#102033");
      const before=ui("img","position:absolute;inset:0;display:block;width:100%;height:100%;object-fit:cover;pointer-events:none");
      before.alt="";before.draggable=false;before.src=beforeSrc;
      const afterLayer=ui("div","position:absolute;inset:0;pointer-events:none");
      const after=ui("img","position:absolute;inset:0;display:block;width:100%;height:100%;object-fit:cover;pointer-events:none");
      after.alt="";after.draggable=false;after.src=afterSrc;afterLayer.append(after);
      const beforeTag=ui("span","position:absolute;left:10px;top:10px;z-index:2;padding:4px 8px;border-radius:999px;background:#0d192acc;color:#fff;font:700 10.5px/1.2 system-ui",zh?"修改前":"Before");
      const afterTag=ui("span","position:absolute;right:10px;top:10px;z-index:2;padding:4px 8px;border-radius:999px;background:#0d192acc;color:#fff;font:700 10.5px/1.2 system-ui",zh?"修改后":"After");
      const divider=ui("div","position:absolute;z-index:3;top:0;bottom:0;width:2px;margin-left:-1px;background:#fff;box-shadow:0 0 12px #0008;pointer-events:none");
      const grip=ui("span","position:absolute;left:50%;top:50%;display:grid;place-items:center;width:38px;height:38px;border-radius:50%;transform:translate(-50%,-50%);background:"+accent+";color:#102138;box-shadow:0 5px 18px #07152866;font:800 17px/1 system-ui","↔");
      divider.append(grip);
      const range=ui("input","position:absolute;inset:0;z-index:4;display:block;width:100%;height:100%;margin:0;opacity:0;cursor:ew-resize;touch-action:pan-y");
      range.type="range";range.min="0";range.max="100";range.step="1";
      range.value=String(sliderPosition(box.dataset.srPosition));
      range.setAttribute("aria-label",zh?"拖动比较"+beforeAlt+"与"+afterAlt:"Drag to compare "+beforeAlt+" and "+afterAlt);
      const readout=zh?"修改前":"Before";
      function update(){
        const value=Number(range.value),left=value.toFixed(2)+"%";
        afterLayer.style.clipPath="inset(0 0 0 "+left+")";
        divider.style.left=left;
        beforeTag.hidden=value<=2;afterTag.hidden=value>=98;
        range.setAttribute("aria-valuetext",value+"% "+readout+", "+(100-value)+"% "+(zh?"修改后":"After"));
      }
      range.addEventListener("input",update);
      const focus=()=>{grip.style.boxShadow="0 0 0 4px #fff8,0 5px 18px #07152866";};
      const blur=()=>{grip.style.boxShadow="0 5px 18px #07152866";};
      range.addEventListener("focus",focus);range.addEventListener("blur",blur);
      viewport.append(before,afterLayer,beforeTag,afterTag,divider,range);box.append(viewport);update();
      cleanups.push(()=>{
        range.removeEventListener("input",update);range.removeEventListener("focus",focus);range.removeEventListener("blur",blur);
        viewport.remove();restoreStyle(box,originalStyle);
      });
    }
    return ()=>{for(const cleanup of cleanups)cleanup();};
  });
}
