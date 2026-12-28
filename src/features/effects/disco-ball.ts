import type { Draw } from "./runtime.ts";
import { particles } from "./particles.ts";

export function discoBall(): Draw {
  let t=0, energy=0, seed=-1;
  let lights: ReturnType<typeof particles>=[];
  const star=new Path2D("M-1 0Q0 0 0 -1Q0 0 1 0Q0 0 0 1Q0 0 -1 0");
  const draw: Draw=(c,w,h,dt,s)=>{
    if(seed!==s.seed) lights=particles(seed=s.seed);
    const step=dt*s.speed/23;
    energy*=Math.exp(-step*2);
    t+=step*(1+energy*2.5);
    const hosted=c.canvas?.parentElement?.style.position==="fixed";
    const r=Math.min(w*.27,h*.31,hosted ? 18+s.size : 30+s.size*3.9);
    const y=hosted?r+26:h*.45;
    const alpha=s.opacity/100;
    c.save(); c.translate(w/2,y);
    c.strokeStyle="#b3c8ee"; c.lineWidth=2; c.globalAlpha=alpha;
    c.beginPath(); c.moveTo(0,-y); c.lineTo(0,-r*.9); c.stroke();
    c.fillStyle="#c9d2fc"; c.fillRect(-.13*r,-1.05*r,.26*r,.12*r);
    const colors=[s.color,"#ff83dc","#e4f8ff","#9486ff"];
    for(let i=0;i<s.density;i++){
      const f=lights[i], a=f.phase+t*.57;
      const x=Math.sin(a)*w*.66, z=(f.y-.5)*h;
      const size=(2+f.depth*r*.09)*(1+energy);
      c.globalAlpha=alpha*(.24+.32*f.depth)*(.6+.4*Math.cos(t*2+f.phase));
      c.fillStyle=colors[i%4]; c.beginPath();
      c.ellipse(x,z+h*.13,size,size*.5,a*.2,0,7); c.fill();
    }
    c.scale(r,r); c.rotate(.19+.08*Math.sin(t));
    c.globalAlpha=alpha;
    c.fillStyle="#101237"; c.beginPath(); c.ellipse(0,0,1,1,0,0,7); c.fill();
    const pitch=Math.PI/16;
    const phase=(t*.63)%pitch;
    for(let j=-8;j<8;j++){
      const a=(j+.045)*pitch, b=(j+.955)*pitch;
      const top=Math.sin(a), bottom=Math.sin(b);
      for(let i=-9;i<8;i++){
        const left=Math.max(-Math.PI/2,(i+.05)*pitch+phase);
        const right=Math.min(Math.PI/2,(i+.95)*pitch+phase);
        if(right<=left) continue;
        const lon=(left+right)/2;
        const shine=Math.max(0,Math.cos(4*lon+1.6)*Math.cos((a+b)*1.7+.8));
        const p=lights[((i+9)*13+j+8)%lights.length];
        c.globalAlpha=alpha*(.32+.42*p.depth+.26*shine);
        c.fillStyle=shine>.72?"#fff":colors[Math.floor(p.y*4)];
        c.beginPath(); c.moveTo(Math.sin(left)*Math.cos(a),top);
        c.lineTo(Math.sin(right)*Math.cos(a),top); c.lineTo(Math.sin(right)*Math.cos(b),bottom);
        c.lineTo(Math.sin(left)*Math.cos(b),bottom); c.fill();
      }
    }
    c.globalAlpha=alpha;
    const rim=c.createRadialGradient(0,0,.57,0,0,1);
    rim.addColorStop(0,"#0d043000"); rim.addColorStop(.82,"#130b3c88"); rim.addColorStop(1,s.color+"b0");
    c.fillStyle=rim; c.beginPath(); c.ellipse(0,0,1,1,0,0,7); c.fill();
    for(let i=0;i<4;i++){
      const a=i*1.57+t*.23, d=.52+i*.13;
      const size=(.14+.09*Math.sin(t*2+i*4))*(1+energy);
      c.save(); c.translate(Math.cos(a)*d,Math.sin(a)*d); c.scale(size,size);
      c.fillStyle="#fff"; c.fill(star); c.restore();
    }
    c.restore();
  };
  draw.burst=()=>{ energy=1; };
  return draw;
}
