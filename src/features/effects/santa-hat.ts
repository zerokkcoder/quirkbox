import type { Draw } from "./runtime.ts";
import { particles } from "./particles.ts";

export function santaHat(): Draw {
  const cap=new Path2D("M-90 0 Q-79 -88 -16 -123 Q42 -150 88 -100 Q115 -70 111 -26 L76 -38 L57 -69 Q62 -42 83 0Z");
  const crease=new Path2D("M57 -69 Q51 -96 22 -105 Q48 -99 35 -65 L60 -8 L83 0Z");
  const shine=new Path2D("M-78 -16 Q-69 -90 -10 -111 Q-43 -79 -48 -16Z");
  let t=0, bounce=0, seed=-1, refresh=0;
  let target: Element | null = null;
  let snow: ReturnType<typeof particles>=[];
  const draw: Draw=(c,w,h,dt,s)=>{
    const host=c.canvas?.parentElement;
    const hosted=host?.style.position==="fixed";
    const step=dt*s.speed/24;
    t+=step; bounce*=Math.exp(-step*4);
    if(seed!==s.seed) snow=particles(seed=s.seed);
    let k=Math.min(w/326,h/270,hosted ? .29+s.size*.007 : .57+s.size*.043);
    let x=hosted?w-k*146-12:w/2-12*k, y=hosted?158*k+12:h*.73;
    refresh-=dt;
    if(refresh<=0 || !dt){
      target=(hosted ? document : host)?.querySelector("[data-sr-hat]") ?? null;
      refresh=.25;
    }
    if(target){
      const rect=target.getBoundingClientRect(), area=c.canvas.getBoundingClientRect();
      if(!rect.width || !rect.height || rect.bottom<area.top || rect.top>area.bottom) return;
      k=Math.min(k,rect.width/160);
      x=rect.left-area.left+rect.width*.5; y=rect.top-area.top+6*k;
    }
    c.save(); c.globalAlpha=s.opacity/100;
    c.translate(x,y); c.scale(k,k);
    c.rotate(-.09+.045*Math.sin(2*t)+.42*bounce);
    for(let i=0;i<s.density;i++){
      const f=snow[i], p=(f.y+t*.14*(1+f.depth))%1;
      c.fillStyle="#ffffffcc"; c.beginPath();
      c.ellipse((f.x-.5)*354+8*Math.cos(t+f.phase),p*198-162,3*f.depth,3*f.depth,0,0,7); c.fill();
    }
    const velvet=c.createLinearGradient(-90,0,70,-55);
    velvet.addColorStop(0,"#801332"); velvet.addColorStop(.5,s.color); velvet.addColorStop(1,"#aa1233");
    c.fillStyle=velvet; c.fill(cap); c.fillStyle="#67072a75"; c.fill(crease);
    c.fillStyle="#ffead529"; c.fill(shine);
    c.save(); c.translate(-4,-60); c.rotate(.24); c.strokeStyle="#ffe6b0"; c.lineWidth=3; c.lineCap="round";
    for(let i=0;i<6;i++){
      c.beginPath(); c.moveTo(0,0); c.lineTo(0,-25); c.moveTo(-7,-21);
      c.lineTo(0,-13); c.lineTo(7,-21); c.stroke(); c.rotate(Math.PI/3);
    }
    c.restore();
    const fur=c.createLinearGradient(0,-22,0,20);
    fur.addColorStop(0,"#fffdf0"); fur.addColorStop(.58,"#fff"); fur.addColorStop(1,"#b4cbe8");
    c.fillStyle=fur; c.beginPath(); c.roundRect(-100,-21,191,43,21); c.fill();
    for(let i=0;i<15;i++){
      c.beginPath(); c.ellipse(-84+i*11.3,0,13,21+snow[i].x*4,0,0,7); c.fill();
    }
    c.translate(100+6*Math.sin(3*t)+bounce*15,-25+6*Math.cos(3*t));
    c.fillStyle="#d3e2f8"; c.beginPath(); c.ellipse(0,3,25,25,0,0,7); c.fill();
    c.fillStyle="#fffdf6";
    for(let i=0;i<10;i++){
      c.beginPath(); c.ellipse(Math.cos(i*.628)*12,Math.sin(i*.628)*12-3,13,13,0,0,7); c.fill();
    }
    c.restore();
  };
  draw.burst=()=>{ bounce=1; };
  return draw;
}
