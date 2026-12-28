import { particles } from "./particles.ts";
import type { Draw } from "./runtime.ts";

export function customCursor(demo=true): Draw {
  let x=.5,y=.5,t=0, tap=-1, idle=true, seed=-1;
  let visible=0;
  let sparks: ReturnType<typeof particles>=[];
  const draw: Draw=(c,w,h,dt,s)=>{
    if(!demo){
      visible=Math.max(0,visible-dt);
      if(!visible) return;
    }
    t+=dt*s.speed/30;
    if(seed!==s.seed) sparks=particles(seed=s.seed);
    const phase=Math.min(1,(t-tap)*1.5);
    const r=Math.min(w*.14,h*.16,14+s.size*1.55);
    const alpha=s.opacity/100*(demo ? 1 : Math.min(1,visible*3));
    c.save();
    c.translate(idle?w*(.46+.22*Math.sin(t)):x*w,idle?h*(.43+.16*Math.sin(2*t)):y*h);
    c.scale(r,r);
    const aura=c.createRadialGradient(0,0,.15,0,0,2.5);
    aura.addColorStop(0,s.color+"6b"); aura.addColorStop(1,s.color+"00");
    c.globalAlpha=alpha; c.fillStyle=aura; c.fillRect(-2.5,-2.5,5,5);
    for(let i=0;i<s.density;i++){
      const f=sparks[i], a=f.phase+t*(.45+f.y*.72);
      const d=.69+f.x*1.45+Math.sin(phase*Math.PI)*1.3;
      const size=.13*f.depth*(.74+.26*Math.sin(3*t+i));
      c.save(); c.translate(d*Math.cos(a),d*Math.sin(a)*.76);
      c.scale(size,size);
      c.fillStyle=i%3?s.color:"#fff";
      c.beginPath(); c.moveTo(0,-1);
      c.quadraticCurveTo(0,0,.8,0); c.quadraticCurveTo(0,0,0,1);
      c.quadraticCurveTo(0,0,-.8,0); c.quadraticCurveTo(0,0,0,-1); c.fill();
      c.restore();
    }
    c.lineJoin="round";
    c.strokeStyle="#fff"; c.lineWidth=.032;
    c.globalAlpha=alpha*(1-phase);
    c.beginPath(); c.ellipse(0,0,.3+phase*2,.3+phase*2,0,0,7); c.stroke();
    c.globalAlpha=alpha;
    c.rotate(-.19+.08*Math.sin(t*2));
    const k=1-.28*Math.sin(phase*Math.PI);
    c.scale(k,k);
    const jewel=c.createLinearGradient(0,0,.3,1);
    jewel.addColorStop(0,"#ffffff"); jewel.addColorStop(.5,s.color); jewel.addColorStop(1,"#5744cf");
    c.fillStyle=jewel;
    c.beginPath(); c.moveTo(0,0); c.lineTo(.92,.78); c.lineTo(.46,.79);
    c.lineTo(.16,1.15); c.lineTo(0,0); c.fill(); c.stroke();
    c.fillStyle="#392d9380"; c.beginPath(); c.moveTo(0,0); c.lineTo(.46,.79); c.lineTo(.16,1.15); c.fill();
    c.restore();
  };
  function move(a:number,b:number){ idle=false; visible=2; x=a; y=b; }
  draw.pointer=move;
  draw.burst=(a,b)=>{ move(a,b); tap=t; };
  return draw;
}
