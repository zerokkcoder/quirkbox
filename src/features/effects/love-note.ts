import type { Draw } from "./runtime.ts";
import { particles } from "./particles.ts";

export function loveNote(): Draw {
  const heart=new Path2D("M0 1C-.4 .65 -1 .14 -1 -.32C-1 -.94 -.4 -1.2 0 -.59C.4 -1.2 1 -.94 1 -.32C1 .14 .4 .65 0 1");
  const front=new Path2D("M-110 68L-13 6Q0 -2 13 6L110 68Z");
  let t=0, open=1, target=1, seed=-1;
  let hearts: ReturnType<typeof particles>=[];
  const draw: Draw=(c,w,h,dt,s)=>{
    const host=c.canvas?.parentElement;
    const hosted=host?.style.position==="fixed";
    const text=s.label || host?.dataset.loveNote?.slice(0,16) || "With love";
    if(seed!==s.seed) hearts=particles(seed=s.seed);
    const step=dt*s.speed/22;
    t+=step; open+=(target-open)*(1-Math.exp(-step*8));
    const k=Math.min(w/293,h/267,hosted ? .37+s.size*.009 : .55+s.size*.042);
    c.save(); c.globalAlpha=s.opacity/100;
    c.translate(hosted?w-130*k-10:w/2,hosted?h-88*k-10:h*.62);
    c.scale(k,k); c.rotate(.044*Math.sin(t*2));
    for(let i=0;i<s.density;i++){
      const f=hearts[i], p=(f.y+t*(.11+f.depth*.12))%1;
      const r=(4+10*f.depth)*(.55+.45*open);
      c.save(); c.translate((f.x-.5)*370+13*Math.sin(t+f.phase),92-p*260);
      c.rotate(.36*Math.sin(2*t+f.phase)); c.scale(r,r);
      c.globalAlpha*=Math.sin(Math.PI*p);
      c.fillStyle=i%3 ? s.color : "#fff4d9"; c.fill(heart); c.restore();
    }
    c.fillStyle="#a72e51"; c.fillRect(-110,-49,220,117);
    c.beginPath(); c.moveTo(-110,-49); c.lineTo(0,-49-open*85); c.lineTo(110,-49); c.fill();
    c.save(); c.translate(0,12-65*open);
    c.fillStyle="#fff7e6"; c.beginPath(); c.roundRect(-95,-58,190,112,8); c.fill();
    c.fillStyle="#7e2845"; c.textAlign="center"; c.textBaseline="middle";
    c.font="bold 19px Georgia, serif";
    const chars=Array.from(text);
    if(chars.length>10){
      const split=Math.ceil(chars.length/2);
      c.fillText(chars.slice(0,split).join(""),0,-36,169);
      c.fillText(chars.slice(split).join(""),0,-14,169);
    }else c.fillText(text,0,-29,169);
    c.fillStyle=s.color; c.fillRect(-42,-1,84,2);
    c.restore();
    c.fillStyle="#ffc4bd"; c.beginPath(); c.moveTo(-110,-49); c.lineTo(0,24); c.lineTo(110,-49); c.lineTo(110,68); c.lineTo(-110,68); c.fill();
    c.fillStyle="#ff989f"; c.fill(front);
    c.fillStyle=s.color; c.beginPath(); c.moveTo(-110,-49); c.lineTo(0,30-86*open); c.lineTo(110,-49);
    if(open<.89) c.fill();
    c.translate(0,20); c.scale(20,20); c.fillStyle=s.color; c.fill(heart);
    c.strokeStyle="#ffdf92"; c.lineWidth=.09; c.stroke(heart);
    c.restore();
  };
  draw.burst=()=>{ target=1-target; };
  return draw;
}
