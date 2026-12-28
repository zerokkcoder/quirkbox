import type { Draw, Settings } from "./runtime.ts";

export function ui<K extends keyof HTMLElementTagNameMap>(tag:K,css:string,text=""){
  const node=document.createElement(tag);
  node.style.cssText=css;
  node.textContent=text;
  return node;
}

export function toolButton(label:string,text:string,css=""){
  const button=ui("button","font:600 15px/1.2 system-ui;cursor:pointer;min-width:32px;min-height:32px;border:0;border-radius:12px;background:transparent;color:inherit;padding:5px;"+css,text);
  button.type="button";
  button.setAttribute("aria-label",label);
  return button;
}

type Setup=(root:HTMLElement, demo:boolean, zh:boolean, settings:Settings, paused:()=>boolean)=>()=>void;

export function siteTool(setup:Setup):Draw {
  let time=0,pulse=0,stage:HTMLElement|undefined;
  const draw:Draw=(c,w,h,dt,s)=>{
    time+=dt*s.speed/25;
    pulse*=Math.exp(-dt*4);
    if(stage && stage.style.getPropertyValue("--accent")!==s.color)stage.style.setProperty("--accent",s.color);
    c.save(); c.translate(w/2,h/2);
    c.fillStyle=s.color; c.globalAlpha=s.opacity/100*.5;
    for(let i=0;i<s.density;i++){
      const a=i*2.4+s.seed+time*.16;
      const r=.37+.25*Math.sin(i*57)+pulse*.14;
      const size=(.7+.8*Math.sin(i+time)**2)*s.size/10;
      c.fillRect(Math.cos(a)*w*r,Math.sin(a)*h*r,size,size);
    }
    c.restore();
  };
  draw.burst=()=>{pulse=1;};
  const chinese=()=>document.documentElement.lang.toLowerCase().startsWith("zh");
  draw.demo=(host,s,paused)=>{
    const frame=ui("div","position:absolute;inset:0;display:grid;place-items:center;container-type:inline-size");
    host.append(frame);
    const shadow=frame.attachShadow({mode:"open"});
    stage=ui("section","position:relative;width:min(92%,480px);box-sizing:border-box;isolation:isolate;color:#18263c;font:500 14px/1.4 system-ui;text-align:left;--accent:"+s.color);
    shadow.append(stage);
    const cleanup=setup(stage,true,chinese(),s,paused);
    return ()=>{cleanup();frame.remove();stage=undefined;};
  };
  draw.install=(_,s,reduced)=>setup(document.body,false,chinese(),s,()=>reduced);
  return draw;
}
