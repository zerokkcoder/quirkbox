import type { Draw } from "./runtime.ts";
import { particles } from "./particles.ts";

export function lionDance(): Draw {
  let t=0, age=2, seed=-1;
  let sparks: ReturnType<typeof particles>=[];
  const horn=new Path2D("M-10 -66 Q-15 -88 0 -97 Q15 -88 10 -66 Z");
  const brow=new Path2D("M5 -19 Q9 -55 41 -48 Q67 -48 78 -21 Q54 -41 29 -28 Q17 -22 5 -19");
  const draw: Draw=(c,w,h,dt,s)=>{
    if(seed!==s.seed) sparks=particles(seed=s.seed);
    const step=dt*s.speed/25;
    t+=step; age+=step;
    const hosted=c.canvas?.parentElement?.style.position==="fixed";
    const k=Math.min(w/250,h/288,hosted ? .32+s.size*.011 : .56+s.size*.04);
    const q=Math.min(1,age/.78), leap=4*q*(1-q);
    const beat=Math.sin(t*5);
    const gold="#ffcd57", fur="#fff3cf", ink="#311126";
    function oval(x:number,y:number,rx:number,ry:number,color:string){
      c.fillStyle=color; c.beginPath(); c.ellipse(x,y,rx,ry,0,0,7); c.fill();
    }
    c.save();
    c.globalAlpha=s.opacity/100;
    c.translate(hosted?w-108*k-14:w/2,hosted?h-115*k-12:h*.56);
    c.scale(k,k);
    oval(0,105,85-26*leap,8,"#23092255");
    c.save(); c.translate(7*Math.sin(3*t),-47*leap-4*beat);
    c.rotate(.09*Math.sin(4*t)+leap*.13);
    oval(0,51,48,45,s.color);
    for(const side of [-1,1]){
      c.save(); c.scale(side,1);
      oval(36,91+beat*side*4,20,12,gold);
      oval(36,87+beat*side*4,19,10,s.color);
      c.save(); c.translate(67,-44); c.rotate(.58+.24*beat);
      oval(0,0,20,33,fur); oval(0,0,14,27,s.color); oval(0,3,7,17,gold); c.restore();
      c.restore();
    }
    oval(0,2,84,67,fur); oval(0,-3,78,65,s.color);
    c.fillStyle=gold; c.fill(horn);
    for(let i=-3;i<=3;i++) oval(i*13,-58+Math.abs(i)*3,10,11,fur);
    oval(0,-51,19,19,gold); oval(0,-51,14,14,ink); oval(0,-51,10,10,"#42d7bf"); oval(-3,-55,4,4,fur);
    const jaw=42+5*beat+leap*6;
    oval(0,jaw-7,49,20,ink);
    oval(0,jaw+1,24,7,"#b52c47");
    for(let i=-4;i<=4;i++){
      const x=i*8, length=30-Math.abs(i)*3;
      c.strokeStyle=fur; c.lineWidth=6; c.lineCap="round";
      c.beginPath(); c.moveTo(x,jaw+12);
      c.quadraticCurveTo(x,jaw+25,x+6*Math.sin(t*6+i*.4),jaw+length+9); c.stroke();
    }
    oval(0,jaw+9,49,10,gold); oval(0,jaw+6,45,8,s.color);
    for(const side of [-1,1]){
      c.save(); c.scale(side,1);
      for(let i=0;i<5;i++) oval(62+i*4,38-i*10,11,9,fur);
      oval(37,-2,35,35,ink); oval(37,-2,32,32,gold);
      oval(37,-2,29,29,fur); oval(37,-2,25,25,ink);
      oval(37,-2,21,21,"#30bbad"); oval(35+side*beat*3,0,17,18,ink);
      oval(30,-8,7,7,"#fff"); oval(42,6,3,3,fur);
      c.save(); c.translate(0,-4*beat); c.fillStyle=fur; c.fill(brow); c.restore();
      oval(56,33,12,11,s.color); oval(56,33,7,6,gold);
      c.fillStyle=fur; c.fillRect(3,30,14,10);
      oval(22,23,28,12,fur); oval(14,17,14,9,gold); oval(14,17,8,5,ink);
      c.restore();
    }
    oval(0,7,10,8,s.color);
    c.restore();
    for(let i=0;i<s.density;i++){
      const f=sparks[i], p=age<1 ? age : (f.y+t*.23)%1;
      const d=age<1 ? 36+p*201*f.depth : 110+f.x*98;
      const x=Math.cos(f.phase)*d, y=age<1 ? Math.sin(f.phase)*d+120*p*p-35 : 284*p-142;
      if(age>=1 && Math.abs(x)<94 && Math.abs(y)<95) continue;
      c.globalAlpha=s.opacity/100*Math.sin(p*Math.PI);
      c.save(); c.translate(x,y); c.rotate(t*3+f.phase);
      c.fillStyle=i%3 ? gold : s.color; c.fillRect(-2,-4*f.depth,4,9*f.depth); c.restore();
    }
    c.restore();
  };
  draw.burst=()=>{ age=0; };
  return draw;
}
