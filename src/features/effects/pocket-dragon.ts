import type { Draw } from "./runtime.ts";
import { particles } from "./particles.ts";

export function pocketDragon(): Draw {
  const wing=new Path2D("M0 0 Q-15 -66 -86 -63 Q-64 -40 -73 -21 Q-43 -29 -39 -4 Q-22 -12 -8 14Z");
  const ribs=new Path2D("M-73 -21 Q-41 -48 -4 0 M-39 -4 Q-27 -27 -4 0 M-86 -63 Q-27 -64 0 0");
  const horn=new Path2D("M-10 1 Q-8 -11 -19 -28 Q3 -23 9 -2Z");
  const tail=new Path2D("M-8 14 C-43 41 -83 42 -91 5 Q-94 -9 -79 -16 Q-88 10 -65 15 Q-46 21 -19 -9Z");
  const fin=new Path2D("M-80 -8 L-97 -22 L-79 -36 L-70 -20Z");
  const flame=new Path2D("M0 0 Q21 -19 53 -14 L43 -22 Q75 -23 102 -2 Q84 -5 68 7 L79 12 Q39 24 0 0");
  let x=.5,y=.5,u=.5,v=.5,face=1,t=0,fire=-2,seed=-1;
  let sparks: ReturnType<typeof particles>=[];
  const draw: Draw=(c,w,h,dt,s)=>{
    if(seed!==s.seed) sparks=particles(seed=s.seed);
    const step=dt*s.speed/28;
    t+=step;
    const age=t-fire, burn=Math.sin(Math.min(1,age/.85)*Math.PI);
    if (Math.abs(u-x)>.04 && age>.85) face=u<x?-1:1;
    x+=(u-x)*(1-Math.exp(-step*5));
    y+=(v-y)*(1-Math.exp(-step*5));
    const k=Math.min(w/318,h/211,.32+s.size/17);
    const flap=Math.sin(t*8+s.seed);
    function oval(a:number,b:number,r:number,d:number,color:string) {
      c.fillStyle=color; c.beginPath(); c.ellipse(a,b,r,d,0,0,7); c.fill();
    }
    c.save();
    c.globalAlpha=s.opacity/100;
    c.translate((115+40*burn)*k+x*(w-(230+80*burn)*k),116*k+y*(h-188*k)+6*k*Math.sin(t*3));
    c.scale(face*k,k);
    c.translate(-19*burn,0);
    c.save();
    c.rotate(.2*Math.sin(t*3));
    c.fillStyle=s.color; c.fill(tail);
    c.fillStyle="#ffb94d"; c.fill(fin);
    c.restore();
    for(const side of [1,-1]) {
      c.save(); c.translate(-9,0); c.scale(-side,.89+.24*flap);
      c.rotate(.19*flap);
      c.fillStyle="#155263"; c.fill(wing);
      c.scale(.97,.95); c.fillStyle="#ff9f54"; c.fill(wing);
      c.strokeStyle="#ffe193"; c.lineWidth=2; c.stroke(ribs); c.restore();
    }
    oval(0,8,33,37,s.color);
    oval(8,16,21,26,"#ffe6a3");
    for(const side of [-1,1]) {
      oval(side*21,37+3*flap,12,8,s.color);
      oval(side*24,38+3*flap,5,3,"#155263");
      c.save(); c.translate(18+side*19,-51); c.fillStyle="#ffe39a"; c.fill(horn); c.restore();
    }
    oval(17,-30,40,33,s.color);
    oval(43,-19,25,16,s.color);
    oval(42,-10,21,7,"#ffe6a3");
    oval(56,-23,3,2,"#145861");
    oval(18,-32,13,15,"#fff5cc");
    oval(21,-32,9,12,"#112744");
    oval(24,-37,3,3,"white");
    for(let i=0;i<3;i++) oval(-9+i*5,-28+4*(i%2),2,2,"#fff7ae");
    if(age<.85) {
      c.translate(59,-13);
      c.scale(burn*(.93+.07*Math.sin(t*45)),burn);
      c.fillStyle="#ff6528"; c.fill(flame);
      c.save(); c.scale(.8,.55); c.fillStyle="#ffdc55"; c.fill(flame);
      c.scale(.68,.62); c.fillStyle="#fffbe0"; c.fill(flame); c.restore();
      for(let i=0;i<s.density;i++) {
        const f=sparks[i], a=(f.x+age*2)%1;
        oval(14+a*97,(f.y-.5)*a*74-a*a*11,3*f.depth,f.depth*2,i%2?"#ffd750":"#ff9140");
      }
    }
    c.restore();
  };
  draw.pointer=(a,b)=>{ u=a; v=b; };
  draw.burst=(a,b)=>{ face=a<x?-1:1; u=a; v=b; fire=t; };
  return draw;
}
