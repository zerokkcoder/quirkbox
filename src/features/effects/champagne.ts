import type { Draw } from "./runtime.ts";
import { particles } from "./particles.ts";

export function champagne(): Draw {
  const bottle=new Path2D("M-13 -88 H13 L16 -32 Q18 -15 34 1 Q44 14 44 36 V126 Q44 137 31 137 H-31 Q-44 137 -44 126 V36 Q-44 14 -34 1 Q-18 -15 -16 -32Z");
  const label=new Path2D("M-41 47 Q0 59 41 47 V109 Q0 123 -41 109Z");
  let t=0, age=4, seed=-1;
  let drops: ReturnType<typeof particles>=[];
  const draw: Draw=(c,w,h,dt,s)=>{
    if(seed!==s.seed) drops=particles(seed=s.seed);
    const step=dt*s.speed/26;
    age+=step; t+=step;
    const hosted=c.canvas?.parentElement?.style.position==="fixed";
    const k=Math.min(w/319,h/399,hosted ? .32+s.size*.009 : .48+s.size*.027);
    const alpha=s.opacity/100;
    c.save(); c.globalAlpha=alpha;
    c.translate(hosted?85*k+14:w*.45,hosted?h-148*k-10:h*.623); c.scale(k,k);
    c.rotate(.36+.04*Math.sin(t*2)+.23*Math.exp(-age*6));
    const glass=c.createLinearGradient(-44,0,44,0);
    glass.addColorStop(0,"#061f27"); glass.addColorStop(.23,"#217460"); glass.addColorStop(.52,"#09473f"); glass.addColorStop(1,"#021521");
    c.fillStyle=glass; c.fill(bottle);
    c.strokeStyle="#8adebb88"; c.lineWidth=1.5; c.stroke(bottle);
    const foil=c.createLinearGradient(-19,0,19,0);
    foil.addColorStop(0,"#b86c26"); foil.addColorStop(.35,"#fff6bd"); foil.addColorStop(.7,s.color); foil.addColorStop(1,"#ba6329");
    c.fillStyle=foil; c.fillRect(-15,-84,30,56); c.fillRect(-18,-90,36,10);
    c.fillStyle="#fff2cf"; c.fill(label);
    c.fillStyle="#843242"; c.fillRect(-37,86,74,4); c.fillRect(-22,96,44,2);
    c.fillStyle=foil; c.beginPath(); c.ellipse(0,59,17,17,0,0,7); c.fill();
    c.fillStyle="#793034"; c.beginPath(); c.moveTo(0,46); c.lineTo(8,59); c.lineTo(0,72); c.lineTo(-8,59); c.fill();
    c.translate(0,-90);
    if(age<2.1 || age>3){
      const q=age>3?0:age;
      c.save(); c.translate(q*98,-274*q+197*q*q); c.rotate(q*7);
      c.globalAlpha=alpha*Math.min(1,(2.1-q)*2);
      c.fillStyle="#d8934c"; c.fillRect(-10,-17,20,18);
      c.fillStyle="#ffcf82"; c.beginPath(); c.roundRect(-15,-27,30,16,4); c.fill();
      c.restore();
    }
    for(let i=0;i<s.density;i++){
      const f=drops[i], pop=age<2.6;
      const q=pop ? (age-.82*f.y)/(.94+.76*f.depth) : (f.x+t*.19)%1;
      if(q<0 || q>1) continue;
      const x=pop ? (f.x-.5)*Math.sqrt(q)*237+q*q*85 : Math.sin(f.phase+t)*83;
      const y=pop ? -4*q*(1-q)*(65+f.depth*106)+q*q*99 : 195-334*q;
      const r=(pop ? 7 : 4)*f.depth;
      c.globalAlpha=alpha*Math.sin(Math.PI*q)**.55;
      c.fillStyle=i%3 ? s.color : "#fffce5"; c.strokeStyle="#fff5c6"; c.lineWidth=1;
      c.beginPath(); c.ellipse(x,y,r,r,0,0,7);
      if(i%2) c.fill(); else c.stroke();
    }
    c.restore();
  };
  draw.burst=()=>{ age=0; };
  return draw;
}
