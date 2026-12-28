import type { Draw } from "./runtime.ts";

export function pageTransitions(): Draw {
  let t=0, age=2, night=false;
  const draw: Draw=(c,w,h,dt,s)=>{
    const step=dt*s.speed/25;
    t+=step; age+=step;
    if(age>4){age=0;night=!night;}
    const r=Math.min(w/364,h/235,.55+s.size*.044);
    c.save(); c.globalAlpha=s.opacity/100;
    c.translate(w/2,h/2); c.scale(r,r);
    c.beginPath(); c.roundRect(-160,-96,320,192,22);
    c.strokeStyle="#fff9df"; c.lineWidth=7; c.stroke(); c.clip();
    const dark=age<.52?!night:night;
    const sky=c.createLinearGradient(0,-96,0,60);
    sky.addColorStop(0,dark?"#101344":"#ff8269");
    sky.addColorStop(1,dark?"#6e54bf":"#ffd28f");
    c.fillStyle=sky; c.fillRect(-161,-97,322,194);
    for(let i=0;i<s.density;i++){
      c.fillStyle="#fff3cbcc";
      c.fillRect((i*47+s.seed)%315-158,-94+i*27%100,1.6+Math.sin(t+i),2);
    }
    c.beginPath(); c.ellipse(55,-37,32,32,0,0,7); c.fillStyle="#fff9cd"; c.fill();
    if(dark){
      c.beginPath();c.ellipse(44,-46,29,29,0,0,7); c.fillStyle="#2b256a"; c.fill();
    }
    for(let i=0;i<4;i++){
      c.fillStyle=dark?["#6155b0","#443487","#212659","#100f36"][i]:["#f69063","#ca5069","#853d72","#332855"][i];
      c.beginPath(); c.moveTo(-162,97);
      for(let x=-162;x<=162;x+=3)c.lineTo(x,2+i*24+19*Math.sin(x*.023+i*1.9+t*.2)+7*Math.sin(x*.047+i));
      c.lineTo(162,97); c.fill();
    }
    for(let i=0;i<8;i++){
      const p=age-i*.02;
      const top=-97+i*24;
      if(p>0 && p<.9){
        const enter=Math.min(1,p/.36), exit=Math.max(0,(p-.54)/.36);
        c.fillStyle=i%2?s.color:"#defbff"; c.fillRect(-161+322*exit,top,322*(enter-exit),26);
      }
    }
    c.fillStyle=s.color; c.fillRect(-125,79,250*Math.min(1,age/4),4);
    c.restore();
  };
  draw.burst=()=>{age=0;night=!night;};
  draw.install=(layer,s,reduced)=>{
    if(reduced)return ()=>{};
    const duration=Math.max(270,Math.min(850,11500/s.speed));
    function play(){
      layer.replaceChildren();
      const count=4+Math.floor(s.density/8);
      for(let i=0;i<count;i++){
        const bar=document.createElement("div");
        bar.style.cssText="position:absolute;left:0;width:100%;transform:scaleX(0);transform-origin:right";
        bar.style.top=i*100/count+"%";
        bar.style.height="calc("+100/count+"% + 1px)";
        bar.style.background=i%2?s.color:"#defbff";
        bar.style.opacity=String(.76*s.opacity/100);
        layer.append(bar);
        const sweep=bar.animate([{transform:"scaleX(1)"},{transform:"scaleX(0)"}],
          {duration,delay:i*duration*.28/count,easing:"cubic-bezier(.65,0,.35,1)",fill:"backwards"});
        sweep.onfinish=()=>bar.remove();
      }
    }
    function restore(event:PageTransitionEvent){if(event.persisted)play();}
    play();
    window.addEventListener("pageshow",restore);
    window.addEventListener("hashchange",play);
    window.addEventListener("sr:transition",play);
    return ()=>{
      window.removeEventListener("pageshow",restore);
      window.removeEventListener("hashchange",play);
      window.removeEventListener("sr:transition",play);
    };
  };
  return draw;
}
