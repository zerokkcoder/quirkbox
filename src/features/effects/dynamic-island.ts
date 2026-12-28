import type { Draw } from "./runtime.ts";

export function dynamicIsland(): Draw {
  let t=0, progress=.48, target=.48, hold=0;
  const draw: Draw=(c,w,h,dt,s)=>{
    const step=dt*s.speed/25;
    t+=step; hold-=step;
    if(hold<=0)target=.51+.44*Math.sin(t*.91);
    progress+=(target-progress)*(1-Math.exp(-step*9));
    const r=Math.min(w/374,h/205,.5+s.size*.05);
    const half=133+progress*27;
    c.save(); c.globalAlpha=s.opacity/100;
    c.translate(w/2,h/2); c.scale(r,r);
    for(let i=0;i<s.density;i++){
      const x=((i*61+s.seed)%320)-160;
      const length=25+58*(.5+.5*Math.sin(t*3+x*.04))*Math.cos(x*.009);
      c.fillStyle=i%2?s.color+"a0":"#ffffff58";
      c.beginPath(); c.roundRect(x,-length,4,length*2,2); c.fill();
    }
    const fill=c.createLinearGradient(0,-45,0,45);
    fill.addColorStop(0,"#2b243d");fill.addColorStop(.28,"#0d0916");fill.addColorStop(1,"#020107");
    c.fillStyle=fill; c.beginPath(); c.roundRect(-half,-45,half*2,90,45); c.fill();
    c.strokeStyle="#ffffff56"; c.lineWidth=1.6; c.stroke();
    c.fillStyle=s.color;
    for(let i=0;i<5;i++){
      const a=5+15*Math.sin(i*.8+t*4)**2;
      c.beginPath(); c.roundRect(-half+29+i*6,-a,4,2*a,2); c.fill();
    }
    c.fillStyle="#ffffff"; c.font="bold 25px system-ui";
    c.fillText(Math.round(progress*100)+"%",half-91,9);
    const length=2*half-181;
    c.beginPath(); c.roundRect(-half+72,-5,length,10,5); c.fillStyle="#373343"; c.fill();
    c.beginPath(); c.roundRect(-half+72,-5,length*progress,10,5); c.fillStyle=s.color; c.fill();
    c.restore();
  };
  draw.burst=x=>{target=x;hold=2;};
  draw.install=(layer,s,reduced)=>{
    const pill=document.createElement("div");
    pill.style.cssText="position:absolute;top:max(12px,env(safe-area-inset-top));left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:12px;box-sizing:border-box;width:76px;max-width:90vw;padding:12px 16px;background:#090812f5;border-radius:30px;box-shadow:0 3px 16px #1711214a;color:white;font:600 14px/18px system-ui;font-variant-numeric:tabular-nums";
    pill.style.opacity=String(s.opacity/100);
    if(!reduced)pill.style.transition="width "+Math.min(600,6500/s.speed)+"ms ease-out";
    const bar=document.createElement("div"), value=document.createElement("span");
    bar.style.cssText="display:none;flex:1;height:6px;border-radius:6px";
    pill.append(bar,value); layer.append(pill);
    let timer=0;
    function collapse(){pill.style.width="76px";bar.style.display="none";}
    function update(){
      const max=document.documentElement.scrollHeight-innerHeight;
      pill.style.display=max>0?"flex":"none";
      const percent=max>0?Math.round(100*Math.min(1,Math.max(0,scrollY/max))):0;
      value.textContent=percent+"%";
      bar.style.background="linear-gradient(to right,"+s.color+" "+percent+"%,#433f54 "+percent+"%)";
    }
    function scroll(){
      update();
      pill.style.width=152+s.size*3+"px"; bar.style.display="block";
      window.clearTimeout(timer);timer=window.setTimeout(collapse,1250);
    }
    update();
    window.addEventListener("scroll",scroll,{passive:true});
    window.addEventListener("resize",update);
    return ()=>{
      window.removeEventListener("scroll",scroll);
      window.removeEventListener("resize",update);
      window.clearTimeout(timer);
    };
  };
  return draw;
}
