import type { Draw } from "./runtime.ts";
import { particles } from "./particles.ts";

export function easterBunny(): Draw {
  const shell=new Path2D("M-63 -67 L-43 -51 L-26 -69 L-4 -51 L17 -67 L40 -48 L63 -66 C66 22 -66 22 -63 -67");
  const crown=new Path2D("M-36 -4 L-20 4 L-4 -6 L11 5 L24 -5 L36 3 Q6 -40 -36 -4");
  let t=0, tap=-3, seed=-1, lean=0;
  let confetti: ReturnType<typeof particles>=[];
  const draw: Draw=(c,w,h,dt,s)=>{
    if(seed!==s.seed) confetti=particles(seed=s.seed);
    t+=dt*s.speed/28;
    const age=t-tap, k=Math.min(w/265,h/248,.4+s.size/17);
    const p=Math.min(1,age/.92), lift=4*p*(1-p);
    const bounce=Math.sin(Math.min(Math.PI,Math.max(0,age-.92)*9));
    function oval(a:number,b:number,r:number,d:number,color:string) {
      c.beginPath(); c.ellipse(a,b,r,d,0,0,7); c.fillStyle=color; c.fill();
    }
    c.save();
    c.globalAlpha=s.opacity/100;
    c.translate(w/2,h-12*k); c.scale(k,k);
    oval(0,0,83,10,"#33433547");
    if(age<1.4) {
      c.save();
      c.globalAlpha*=Math.min(1,(1.4-age)*2);
      for(let i=0;i<s.density;i++) {
        const f=confetti[i];
        c.save();
        c.translate((f.x-.5)*(95+174*age),-67-(165+202*f.y)*age+250*age*age);
        c.rotate(f.phase+age*6);
        c.fillStyle=[s.color,"#ffe458","#4dd4c0","#fff4e5"][i%4];
        c.fillRect(-2,-5,4,10*Math.cos(f.phase+age*9));
        c.restore();
      }
      c.restore();
    }
    oval(0,-56,61,15,"#893967");
    c.save();
    c.translate(lean*lift*31,-79-53*lift+5*bounce+2*Math.sin(t*3));
    c.rotate(lean*lift*.24);
    oval(0,33,29,32,"#f5e0d6");
    for(const side of [-1,1]) {
      c.save(); c.translate(side*23,30); c.rotate(-side*(.22+lift*.75));
      oval(0,0,10,18,"#fff9ee"); c.restore();
    }
    for(const side of [-1,1]) {
      c.save();
      c.translate(side*19,-18);
      c.rotate(side*(.24+.16*Math.sin(t*3+side)+lift*.24));
      oval(0,-28,13,37,"#fff9ee"); oval(0,-29,7,28,s.color);
      c.restore();
    }
    oval(0,0,43,35,"#fff9ee");
    const blink=Math.min(1,.04+14*Math.abs(Math.cos(t*1.2)));
    for(const side of [-1,1]) {
      oval(side*18,-2,4,6*blink,"#472840");
      oval(side*18+1,-2-2*blink,1.4,1.4*blink,"white");
      oval(side*29,8,7,4,"#ffbfbe");
    }
    c.lineWidth=1.8; c.strokeStyle="#754156";
    c.beginPath(); c.moveTo(-8,10); c.quadraticCurveTo(-4,14,0,8); c.quadraticCurveTo(4,14,8,10); c.stroke();
    oval(0,5,4,3,"#db7383");
    c.save(); c.translate(0,-32-28*lift); c.rotate(.08+lift*.38);
    c.fillStyle=s.color; c.fill(crown);
    oval(-8,-10,4,4,"#fff8c2"); oval(7,-8,3,3,"#fff8c2"); c.restore();
    c.restore();
    c.fillStyle=s.color; c.fill(shell);
    c.lineWidth=6; c.strokeStyle="#ffef9d"; c.beginPath();
    c.moveTo(-60,-41); c.quadraticCurveTo(0,-22,60,-41); c.stroke();
    for(let i=-2;i<=2;i++) oval(i*18,-16-2*i*i,4,4,"#fff7e4");
    for(const side of [-1,1]) oval(lean*lift*23+side*26,-51-49*lift,10,11,"#fff9ee");
    c.restore();
  };
  draw.burst=a=>{ if(t-tap>=1.28) { lean=2*a-1; tap=t; } };
  return draw;
}
