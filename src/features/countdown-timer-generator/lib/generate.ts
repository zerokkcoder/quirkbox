import { deadline, languages, validate, type Timer } from "./timer.ts";

const style = `
:host{all:initial;display:block;container-type:inline-size;font:500 15px/1.4 system-ui,sans-serif;color:var(--fg);text-align:center}
*{box-sizing:border-box}
section{position:relative;isolation:isolate;overflow:hidden;display:flex;flex-direction:column;align-items:center;gap:18px;padding:30px 18px;color:var(--fg);background:var(--bg);border-radius:22px}
section:before{content:"";position:absolute;z-index:-1;inset:0;opacity:.15;background:radial-gradient(ellipse at 5% 0%,var(--accent),transparent 60%),radial-gradient(ellipse at 100% 100%,var(--accent),transparent 53%)}
h2{margin:0;font:700 clamp(17px,4cqw,26px)/1.25 system-ui,sans-serif;overflow-wrap:anywhere;max-width:100%;text-wrap:balance}
.clock{display:flex;justify-content:center;gap:clamp(4px,2cqw,14px);width:100%;max-width:480px}
.unit{flex:1;min-width:0;display:grid;gap:8px}
b{position:relative;display:grid;place-items:center;height:1.6em;min-height:44px;border-radius:12px;font:700 clamp(18px,9cqw,56px)/1.1 system-ui,sans-serif;font-variant-numeric:tabular-nums;letter-spacing:-.04em;color:var(--accent)}
.flip b,.flip i{background:color-mix(in srgb,var(--bg) 91%,var(--fg))}
.flip b{box-shadow:inset 0 1px 0 #ffffff28,0 4px 0 #0002,0 8px 12px #0001}
.flip b:after{content:"";position:absolute;top:50%;width:100%;height:1px;background:#0003}
i{position:absolute;inset:0;display:grid;place-items:center;border-radius:inherit;font:inherit;pointer-events:none}
small{font-size:clamp(10px,2.5cqw,13px);overflow-wrap:anywhere;opacity:.88}
a{color:var(--bg);background:var(--accent);font-weight:700;text-decoration:none;border-radius:50px;padding:10px 20px;overflow-wrap:anywhere;max-width:100%}
a:focus-visible{outline:3px solid var(--fg);outline-offset:3px}
.bar{border-radius:0;padding:12px;gap:10px}
.bar b{font-size:25px;min-height:36px;border-radius:7px}
.bar .clock{max-width:300px;gap:8px}
.bar small{font-size:10px}
.bar h2{font-size:18px}
@container(min-width:580px){.bar{flex-direction:row;justify-content:center;gap:24px}.bar h2,.bar a{max-width:30%}}
@container(max-width:350px){section{padding:18px 10px;gap:14px}b{border-radius:8px}}
`;

export function generate(timer: Timer, preview: "live" | "test" | null = null) {
  if (validate(timer)) throw Error("Invalid countdown");
  const { mode, date, zone, minutes, campaign, heading, message, lang, layout, mount, flip, colors, effect, url, button } = timer;
  const config = {
    heading, message, lang, layout, flip, colors, effect, url, button,
    labels: languages[lang].slice(1), preview,
    mount: !preview && layout === "inline" ? mount : "",
    ...(mode === "personal" ? { minutes, campaign } :
      zone === "local" ? { local: date } : { utc: deadline(date, zone) }),
  };
  const json = JSON.stringify(config).replaceAll("<", "\\u003c");
  return `<script>
(function(c){
  "use strict";
  const script = document.currentScript;
  const now = Date.now();
  let end = c.local ? new Date(c.local).getTime() : c.utc;
  if (c.minutes) {
    let start = now;
    if (!c.preview) {
      try {
        const key = "countdown:v1:" + c.campaign;
        const first = Number(localStorage.getItem(key));
        if (Number.isSafeInteger(first) && first > 0 && first <= now) start = first;
        else localStorage.setItem(key, String(start));
      } catch {}
    }
    end = start + c.minutes * 60000;
  }
  if (c.preview === "test") end = now + 5000;
  function mount(){
    const host = document.createElement("div");
    host.lang = c.lang;
    const bar = c.layout === "top" || c.layout === "bottom";
    if (c.layout === "inline") {
      const target = c.mount && document.getElementById(c.mount);
      if (target) target.append(host);
      else if (script && document.body.contains(script)) script.before(host);
      else document.body.append(host);
    } else {
      document.body.append(host);
      Object.assign(host.style, {position:"fixed",zIndex:"2147483000",
        maxHeight:"95dvh", overflow:"auto", width:bar?"100%":"min(380px, 100% - 24px)"});
      if (bar) {host.style.left="0";host.style[c.layout]="0";}
      else {host.style.bottom="12px";host.style[c.layout]="12px";}
    }
    for (const [key,value] of Object.entries(c.colors)) host.style.setProperty("--"+key,value);
    const root = host.attachShadow({mode:"open"});
    function add(parent,tag,text=""){
      const node=document.createElement(tag);
      node.textContent=text;
      parent.append(node);
      return node;
    }
    add(root,"style",${JSON.stringify(style)});
    const panel=add(root,"section");
    panel.className=(bar?"bar ":"")+(c.flip?"flip":"plain");
    const title=add(panel,"h2",c.heading);
    title.setAttribute("role","status");
    const clock=add(panel,"div");
    clock.className="clock";
    clock.setAttribute("role","timer");
    const cells=c.labels.map(label=>{
      const unit=add(clock,"div");
      unit.className="unit";
      const digit=add(unit,"b");
      add(unit,"small",label);
      return digit;
    });
    if(c.url){
      const link=add(panel,"a",c.button);
      if(!c.preview) link.href=c.url;
    }
    const motion=()=>!!panel.animate && !matchMedia("(prefers-reduced-motion: reduce)").matches;
    function celebrate(){
      if(!motion() || c.effect==="none") return;
      const burst=c.effect==="fireworks";
      for(let j=0;j<54;j++){
        const dot=add(panel,"span");
        const angle=j*2.4, reach=32+Math.random()*84;
        Object.assign(dot.style,{position:"absolute",pointerEvents:"none",width:"5px",
          height:burst?"5px":"10px",borderRadius:burst?"50%":"1px",
          background:[c.colors.accent,"#f57497","#ffcf60","#64baff"][j%4],
          top:burst?"50%":"-12px",left:(burst?(j%2?20:80):Math.random()*100)+"%"});
        const x=burst?Math.cos(angle)*reach:Math.random()*70-35;
        const y=burst?Math.sin(angle)*reach:panel.offsetHeight+30;
        const anim=dot.animate([{transform:"translate(0,0)",opacity:1},
          {transform:"translate("+x+"px,"+y+"px) rotate(360deg)",opacity:0}],
          {duration:burst?980:1600,delay:Math.random()*430,easing:burst?"ease-out":"ease-in"});
        anim.onfinish=()=>dot.remove();
      }
    }
    let timeout, started=false;
    function stop(){
      clearTimeout(timeout);
      document.removeEventListener("visibilitychange",tick);
      window.removeEventListener("pageshow",tick);
    }
    function tick(){
      clearTimeout(timeout);
      if(!host.isConnected){stop();return;}
      const ms=end-Date.now();
      if(!(ms>0)){
        stop();
        if(c.effect==="hide"){host.remove();return;}
        clock.remove();
        title.textContent=c.message;
        if(started) celebrate();
        return;
      }
      const s=Math.ceil(ms/1000);
      [Math.floor(s/86400),Math.floor(s/3600)%24,Math.floor(s/60)%60,s%60].forEach((n,k)=>{
        const cell=cells[k],value=String(n).padStart(2,"0");
        const old=cell.firstChild?.nodeValue;
        if(old===value) return;
        cell.textContent=value;
        if(k===0 && value.length>2) cell.style.fontSize="min("+ (16/value.length) +"cqw,24px)";
        else cell.style.fontSize="";
        if(c.flip && old && motion() && !document.hidden){
          const flap=add(cell,"i",old);
          flap.setAttribute("aria-hidden","true");
          flap.style.clipPath="inset(0 0 50% 0)";
          const anim=flap.animate([{transform:"perspective(240px) rotateX(0deg)"},
            {transform:"perspective(240px) rotateX(-90deg)"}],{duration:340,easing:"ease-in"});
          anim.onfinish=()=>flap.remove();
        }
      });
      started=true;
      timeout=setTimeout(tick,(ms-1)%1000+1);
    }
    document.addEventListener("visibilitychange",tick);
    window.addEventListener("pageshow",tick);
    tick();
  }
  if(document.readyState==="loading") document.addEventListener("DOMContentLoaded",mount,{once:true});
  else mount();
})(${json});
</script>`;
}

export function documentHtml(timer: Timer, preview: "live" | "test" | null = null) {
  const code = generate(timer, preview);
  const target = !preview && timer.layout === "inline" && timer.mount ? `<div id="${timer.mount}"></div>` : "";
  return `<!doctype html><html lang="${timer.lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Countdown</title>
<style>body{margin:0;min-height:100dvh;display:grid;align-content:center;background:${preview ? "transparent" : "#edf1f7"}}main{width:min(760px,100% - 24px);margin:auto}</style></head>
<body><main>${target}${code}</main></body></html>`;
}
