import type { Draw } from "./runtime.ts";
import { particles } from "./particles.ts";

export function cupidsArrow(): Draw {
  const heart=new Path2D("M0 1C-.24 .74 -1 .28 -1 -.36C-1 -.96 -.36 -1.24 0 -.68C.36 -1.24 1 -.96 1 -.36C1 .28 .24 .74 0 1");
  const feather=new Path2D("M0 0L-18 -16H-45L-29 0L-45 16H-18Z");
  let t=0, age=.72, x=.78, y=.42, seed=-1, started=false;
  let sparks: ReturnType<typeof particles>=[];
  const draw: Draw=(c,w,h,dt,s)=>{
    const hosted=c.canvas?.parentElement?.style.position==="fixed";
    if(hosted && !started) return;
    if(seed!==s.seed) sparks=particles(seed=s.seed);
    const step=dt*s.speed/28;
    t+=step; age+=step;
    if(age>=2.65){
      if(hosted) return;
      age%=2.65;
      x=x>.5 ? .22 : .78;
      y=.5+.16*Math.sin(t*2);
    }
    const k=Math.min(w/430,h/245,hosted ? .32+s.size*.013 : .48+s.size*.04);
    const dir=x>.5?1:-1;
    const dx=(x-.5+dir*.64)*w, dy=(y-.82)*h;
    const lift=Math.min(h*.29,y*h*.58);
    const q=Math.min(1,age/1.18);
    const burst=Math.max(0,(age-1.18)/1.47);
    const px=x*w-dx*(1-q), py=y*h-dy*(1-q)-4*lift*q*(1-q);
    const alpha=s.opacity/100;
    const colors=[s.color,"#fff3aa","#fff","#ff98bf"];
    c.save(); c.translate(px,py);
    c.globalAlpha=alpha*(1-burst);
    c.rotate(Math.atan2(dy-4*lift*(1-2*q),dx));
    c.scale(k,k);
    const shine=c.createLinearGradient(-210,0,0,0);
    shine.addColorStop(0,s.color+"00"); shine.addColorStop(.68,s.color); shine.addColorStop(1,"#fff9bb");
    c.lineCap="round";
    for(let i=-1;i<=1;i++){
      c.strokeStyle=shine; c.lineWidth=i===0?6:2;
      c.beginPath(); c.moveTo(-102,0); c.quadraticCurveTo(-180,i*16+9*Math.sin(6*t),-238,i*21); c.stroke();
    }
    c.fillStyle="#fff6d3"; c.fillRect(-146,-3,148,6);
    c.fillStyle="#ffc064"; c.fillRect(-146,0,148,3);
    c.save(); c.translate(-105,0); c.fillStyle=s.color; c.fill(feather);
    c.translate(-16,0); c.fillStyle="#ffe3bc"; c.fill(feather); c.restore();
    c.rotate(-Math.PI/2); c.scale(22,22);
    c.strokeStyle="#ffecab"; c.lineWidth=.2; c.stroke(heart);
    c.fillStyle=s.color; c.fill(heart);
    c.fillStyle="#ffffffcc"; c.beginPath(); c.ellipse(-.54,-.5,.21,.09,-.64,0,7); c.fill();
    c.restore();
    for(let i=0;i<s.density;i++){
      const f=sparks[i], p=q===1 ? burst : (f.x+t*.89)%1;
      const a=q===1 ? q : Math.max(0,q-.054-p*.42);
      const radius=(q===1 ? 12+(1-(1-p)**3)*132 : p*53)*k*f.depth;
      const size=k*(q===1 ? 13 : 7)*f.depth*(1-p);
      c.save();
      c.globalAlpha=alpha*(1-p);
      c.translate(x*w-dx*(1-a)+Math.cos(f.phase)*radius,y*h-dy*(1-a)-4*lift*a*(1-a)+Math.sin(f.phase)*radius-39*k*burst);
      c.rotate(.46*Math.sin(t*3+f.phase)); c.scale(size,size);
      c.fillStyle=colors[i%4]; c.fill(heart);
      c.restore();
    }
  };
  draw.burst=(u,v)=>{ x=u; y=v; age=0; started=true; };
  return draw;
}
