import { siteTool, toolButton, ui } from "./site-tool.ts";

type Saved={value:string,priority:string};

function save(node:HTMLElement,property:string):Saved{
  return {value:node.style.getPropertyValue(property),priority:node.style.getPropertyPriority(property)};
}

function restore(node:HTMLElement,property:string,saved:Saved){
  if(saved.value)node.style.setProperty(property,saved.value,saved.priority);
  else node.style.removeProperty(property);
}

function dropEmptyStyle(node:HTMLElement){
  if(node.getAttribute("style")!=="")return;
  const attribute=node.getAttributeNode("style");if(attribute)node.removeAttributeNode(attribute);
}

export function lightFilter(original=""){
  return ("invert(1) hue-rotate(180deg)"+(original.trim()?" "+original.trim():"")).trim();
}

export function lightSwitch(){
  return siteTool((root,demo,zh,s,paused)=>{
    const accent=demo?"var(--accent)":s.color;
    const config=demo?undefined:root.querySelector<HTMLElement>("[data-sr-light-switch]");
    const side=config?.getAttribute("data-sr-light-switch")==="left"?"left":"right";
    const requested=Number(config?.getAttribute("data-sr-light-length"));
    const length=Number.isFinite(requested)?Math.min(220,Math.max(64,requested)):Math.max(82,Math.min(180,Math.round(58+s.size*2)));
    function makeSwitch(position:string){
      const offLabel=zh?"关灯，切换深色模式":"Turn lights off, switch to dark mode";
      const button=toolButton(offLabel,"",position+"top:0;width:44px;height:"+length+"px;padding:0;background:transparent;overflow:visible;z-index:2147483003;border-radius:14px");
      button.dataset.srLightSwitchButton="";
      const cord=ui("span","position:absolute;left:50%;top:0;width:3px;height:"+(length-19)+"px;transform:translateX(-50%);border-radius:2px;background:linear-gradient(#c9b99d,"+accent+");box-shadow:0 1px 3px #0003");
      const knob=ui("span","position:absolute;left:50%;bottom:0;width:28px;height:34px;box-sizing:border-box;transform:translateX(-50%);border-radius:8px 8px 14px 14px;background:"+accent+";border:3px solid #ffffffd9;box-shadow:0 7px 18px #0006");
      knob.setAttribute("aria-hidden","true");cord.setAttribute("aria-hidden","true");
      button.append(cord,knob);
      return {button,knob,offLabel};
    }
    if(demo){
      root.style.cssText+=";position:relative;box-sizing:border-box;min-height:192px;overflow:hidden;padding:20px 108px 18px 18px;border-radius:20px;background:#fff6df;color:#1e2e43;box-shadow:0 18px 46px #07152855";
      const title=ui("h3","margin:0 0 7px;font:700 21px/1.18 Georgia,serif",zh?"夜间阅读":"Late-night reading");
      const copy=ui("p","margin:0;color:#536479;font:500 12px/1.48 system-ui",zh?"拉一下灯绳，页面进入深色模式。照片保持原来的颜色，下次回来也会记住。":"Pull the cord and the page turns dark. Photos keep their colours, and the next visit remembers.");
      const badge=ui("span","display:inline-block;margin-top:11px;padding:5px 8px;border-radius:999px;background:#f0dfb9;color:#684c24;font:700 10.5px/1.2 system-ui",zh?"智能深色模式":"Smart dark mode");
      const photo=ui("img","position:absolute;right:20px;top:66px;width:76px;height:93px;object-fit:cover;border-radius:12px;background:#31556b;box-shadow:0 8px 22px #07152855");
      photo.alt=zh?"保持原色的山湖照片":"Mountain lake photo kept in its original colours";
      const art='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 200"><rect width="160" height="200" fill="#ffd095"/><circle cx="117" cy="49" r="22" fill="#fff0b7"/><path fill="#6e5272" d="M0 107L42 49 69 77 101 42 160 112V140H0"/><path fill="#266b76" d="M0 125C45 107 104 148 160 120V200H0"/><path fill="#173f4b" d="M20 152L39 83 58 152ZM112 160L131 66 151 159Z"/></svg>';
      photo.src="data:image/svg+xml,"+encodeURIComponent(art);
      const {button,knob,offLabel}=makeSwitch("position:absolute;right:18px;");
      root.append(title,copy,badge,photo,button);
      let dark=false;
      function paint(){
        root.style.background=dark?"#101b2d":"#fff6df";root.style.color=dark?"#edf4ff":"#1e2e43";
        copy.style.color=dark?"#b9c9dc":"#536479";
        badge.style.background=dark?"#223b56":"#f0dfb9";badge.style.color=dark?"#bce6ff":"#684c24";
        button.setAttribute("aria-pressed",String(dark));
        const label=dark?(zh?"开灯，切换浅色模式":"Turn lights on, switch to light mode"):offLabel;
        button.setAttribute("aria-label",label);
      }
      button.onclick=()=>{
        dark=!dark;paint();
        if(!paused())knob.animate([{transform:"translateX(-50%) translateY(0)"},{transform:"translateX(-50%) translateY(11px)"},{transform:"translateX(-50%) translateY(0)"}],{duration:210,easing:"ease-out"});
      };
      paint();
      return ()=>{button.onclick=null;};
    }
    const storageKey="starrudder-light-switch";
    let dark=false;try{dark=localStorage.getItem(storageKey)==="dark";}catch{}
    const {button,knob,offLabel}=makeSwitch("position:fixed;"+side+":22px;");
    document.documentElement.append(button);
    const bodyFilter=save(root,"filter");
    const modified=new Map<HTMLElement,Saved>();
    const flashes:HTMLElement[]=[];
    function applyLight(){
      if(modified.size)return;
      const media=root.querySelectorAll<HTMLElement>("img,video,canvas,iframe,picture");
      for(const node of Array.from(media)){
        if(node.tagName==="IMG"&&node.closest("picture"))continue;
        modified.set(node,save(node,"filter"));
      }
      for(const node of root.querySelectorAll<HTMLElement>("div,section,header,footer,figure,span")){
        if(node.childElementCount||node.textContent?.trim()||modified.has(node))continue;
        if(getComputedStyle(node).backgroundImage.includes("url("))modified.set(node,save(node,"filter"));
      }
      root.style.setProperty("filter",lightFilter(bodyFilter.value),"important");
      for(const [node,saved] of modified)node.style.setProperty("filter",lightFilter(saved.value),"important");
    }
    function clearLight(){
      restore(root,"filter",bodyFilter);dropEmptyStyle(root);
      for(const [node,saved] of modified){restore(node,"filter",saved);dropEmptyStyle(node);}
      modified.clear();
    }
    function paint(){
      button.setAttribute("aria-pressed",String(dark));
      button.setAttribute("aria-label",dark?(zh?"开灯，切换浅色模式":"Turn lights on, switch to light mode"):offLabel);
    }
    function flash(on:boolean){
      if(paused())return;
      for(const old of flashes.splice(0))old.remove();
      const layer=ui("div","position:fixed;inset:0;pointer-events:none;z-index:2147483001;background:"+(on?"#000":"#fff"));
      const frames=on?[{opacity:0},{opacity:.34},{opacity:.08},{opacity:.24},{opacity:0}]:[{opacity:0},{opacity:.32},{opacity:.05},{opacity:.28},{opacity:0}];
      document.documentElement.append(layer);flashes.push(layer);
      layer.animate(frames,{duration:on?240:340,easing:"ease-out"}).finished.then(()=>layer.remove(),()=>layer.remove());
    }
    function toggle(){
      dark=!dark;
      if(dark)applyLight();else clearLight();
      try{localStorage.setItem(storageKey,dark?"dark":"light");}catch{}
      paint();
      if(!paused()){
        knob.animate([{transform:"translateX(-50%) translateY(0)"},{transform:"translateX(-50%) translateY(11px)"},{transform:"translateX(-50%) translateY(0)"}],{duration:210,easing:"ease-out"});
        flash(dark);
      }
    }
    button.onclick=toggle;paint();
    if(dark)applyLight();
    return ()=>{
      button.onclick=null;clearLight();
      for(const layer of flashes)layer.remove();
      button.remove();
    };
  });
}
