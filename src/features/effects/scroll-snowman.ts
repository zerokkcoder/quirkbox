import type { Draw } from "./runtime.ts";
import { particles } from "./particles.ts";

export function scrollSnowman(): Draw {
  let t=0, jump=1, progress=.5, seed=-1;
  let snow: ReturnType<typeof particles>=[];
  const draw: Draw=(c,w,h,dt,s)=>{
    if(seed!==s.seed) snow=particles(seed=s.seed);
    const step=dt*s.speed/25;
    t+=step; jump=Math.min(1,jump+step*1.35);
    const host=c.canvas?.parentElement;
    const hosted=host?.style.position==="fixed";
    const page=host && document.scrollingElement;
    const extent=page ? page.scrollHeight-page.clientHeight : 0;
    const target=page && extent>0 ? Math.max(0,Math.min(1,page.scrollTop/extent)) : .5+.41*Math.sin(t*.8);
    if(dt || !t) progress+=(target-progress)*(!t ? 1 : 1-Math.exp(-dt*10));
    const r=Math.min(w*.156,h*.18,hosted ? 13+s.size*.49 : 14+s.size*2.2);
    const x=1.68*r+(w-3.36*r)*progress, y=h-1.23*r;
    const ink="#17233e", gold="#ffb738";
    function ball(a:number,b:number,d:number,color:string){
      c.fillStyle=color; c.beginPath(); c.ellipse(a,b,d,d,0,0,7); c.fill();
    }
    c.save(); c.globalAlpha=s.opacity/100;
    c.translate(x,y); c.scale(r,r);
    for(let i=0;i<s.density;i++){
      const p=snow[i];
      const q=(p.y+t*(.18+p.depth*.23))%1;
      ball((p.x-.5)*7+.18*Math.sin(t+p.phase),q*5-4,.043*p.depth,"#ffffffce");
    }
    c.fillStyle="#9addff88"; c.beginPath(); c.ellipse(0,.97,1.38,.15,0,0,7); c.fill();
    const lift=4*jump*(1-jump);
    c.translate(0,-lift*.91); c.rotate(.07*Math.sin(t*3)+.34*(progress-target));
    const shade=c.createLinearGradient(-1,0,1,0);
    shade.addColorStop(0,"#a4c8f5"); shade.addColorStop(.65,"#ffffff"); shade.addColorStop(1,"#d3eeff");
    c.save(); c.rotate(progress*Math.PI*4);
    c.fillStyle=shade; c.beginPath(); c.ellipse(0,0,1,1,0,0,7); c.fill();
    for(let i=-1;i<=1;i++) ball(.12,i*.39,.083,ink);
    c.restore();
    c.strokeStyle="#704030"; c.lineWidth=.076; c.lineCap="round";
    for(const side of [-1,1]){
      c.save(); c.scale(side,1); c.translate(.76,-.22);
      c.rotate(-.23-.64*lift+.12*Math.sin(t*4+side));
      c.beginPath(); c.moveTo(0,0); c.lineTo(.8,-.3); c.moveTo(.45,-.17); c.lineTo(.58,-.44); c.stroke();
      c.restore();
    }
    ball(0,-1.32,.72,"#fbfdff");
    for(const side of [-1,1]){
      ball(side*.24,-1.42,.068,ink); ball(side*.43,-1.23,.104,"#ffabab");
    }
    c.fillStyle="#fd8026"; c.beginPath(); c.moveTo(-.05,-1.37); c.lineTo(.51,-1.24); c.lineTo(-.05,-1.17); c.fill();
    for(let i=-2;i<=2;i++) ball(i*.092,-.99-.026*i*i,.026,ink);
    c.fillStyle=s.color; c.beginPath(); c.roundRect(-.78,-.87,1.56,.32,.15); c.fill();
    c.save(); c.translate(-.46,-.7); c.rotate(.37+.15*Math.sin(4*t)+lift*.8);
    c.fillRect(-.15,0,.32,.99); c.fillStyle=gold; c.fillRect(-.15,.66,.32,.09); c.restore();
    c.translate(0,-1.88); c.rotate(-.16+.13*lift);
    c.fillStyle=ink; c.beginPath(); c.roundRect(-.49,-.8,.98,.85,.1); c.fill();
    c.fillStyle=s.color; c.fillRect(-.49,-.32,.98,.22);
    c.fillStyle=ink; c.beginPath(); c.roundRect(-.83,-.13,1.66,.2,.1); c.fill();
    ball(.32,-.27,.1,gold); c.restore();
  };
  draw.burst=()=>{ jump=0; };
  return draw;
}
