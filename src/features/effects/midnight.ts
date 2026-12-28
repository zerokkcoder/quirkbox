import type { Draw } from "./runtime.ts";

export function midnight(): Draw {
  const hand = new Path2D("M0 -70 L4 -51 L2 13 L-2 13 L-4 -51 Z");
  const star = new Path2D("M0 -9 Q1 -1 7 0 Q1 1 0 9 Q-1 1 -7 0 Q-1 -1 0 -9");
  let t=0, age=5;
  const draw: Draw=(c,w,h,dt,s)=>{
    t+=dt*s.speed/25; age+=dt*s.speed/25;
    const small=c.canvas?.parentElement?.style.position==="fixed";
    const r=Math.min(w/310,h/286,(small?.43:1.32)*(.4+s.size/40));
    const gold=s.color;
    function disk(radius:number,color:string|CanvasGradient){
      c.fillStyle=color; c.beginPath(); c.ellipse(0,0,radius,radius,0,0,7); c.fill();
    }
    c.save(); c.globalAlpha=s.opacity/100;
    c.translate(small?w-124*r:w/2,small?h-124*r:h/2); c.scale(r,r);
    const p=Math.min(1,Math.max(0,(age-.42)/1.7));
    for(let i=0;i<s.density;i++){
      c.save(); c.rotate(i*2.4+s.seed+t*.08);
      c.translate(0,114+24*Math.sin(i*54)**2+Math.sin(t*2+i)*6+p*(1-p)*340);
      const k=(.45+.35*Math.sin(i*7+t*3))*(1+3*p*(1-p));
      c.scale(k,k); c.fillStyle=i%2?gold:"#fffadd"; c.fill(star); c.restore();
    }
    disk(104,"#7b463b"); disk(101,gold); disk(96,"#fff0b5"); disk(94,"#743d39");
    const bg=c.createLinearGradient(0,-90,0,90);
    bg.addColorStop(0,"#362f69"); bg.addColorStop(1,"#090f29"); disk(91,bg);
    for(let i=0;i<60;i++){
      c.save(); c.rotate(i*Math.PI/30); c.fillStyle=i%5?"#fef4da":gold;
      if(i%5) c.fillRect(-.8,-86,1.6,5);
      else c.fillRect(-2,-87,4,13);
      c.restore();
    }
    c.save(); c.translate(0,42); disk(16,gold); c.translate(6,-5); disk(14,"#171936"); c.restore();
    c.fillStyle="#fff6cb"; c.textAlign="center"; c.font="bold 17px Georgia";
    c.fillText("XII",0,-54); c.fillText("III",61,6); c.fillText("IX",-61,6);
    const offset=Math.max(0,1-age/.48)**2+Math.min(1,Math.max(0,age-1.45));
    for(const a of [-.11,-1.27+.11*(Math.floor(t*2)%4)]){
      c.save(); c.rotate(a*offset);
      if(a===-.11)c.scale(1.4,.68);
      c.fillStyle=gold; c.fill(hand); c.restore();
    }
    disk(7,gold); disk(3,"#fff9df");
    c.restore();
  };
  draw.burst=()=>{age=0;};
  return draw;
}
