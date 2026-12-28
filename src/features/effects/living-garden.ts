import { particles } from "./particles.ts";
import type { Draw } from "./runtime.ts";

export function livingGarden(): Draw {
  const leaf=new Path2D("M0 0 Q1 -22 31 -22 Q25 0 0 0");
  let t=0, seed=-1, next=0;
  let plants: ReturnType<typeof particles>=[];
  const sprouts: { x:number; y:number; start:number; index:number }[]=[];
  const draw: Draw=(c,w,h,dt,s)=>{
    if(seed!==s.seed) plants=particles(seed=s.seed);
    t+=dt*s.speed/27;
    const k=Math.min(h/190,w/260,.35+s.size/23);
    const count=Math.min(Math.ceil(s.density/3),Math.ceil(w/26));
    const colors=[s.color,"#ffbf36","#fff1df","#b697fa",s.color];
    function oval(a:number,b:number,r:number,d:number,color:string) {
      c.beginPath(); c.ellipse(a,b,r,d,0,0,7); c.fillStyle=color; c.fill();
    }
    function flower(a:number,height:number,i:number,age:number) {
      const f=plants[i], growth=Math.min(1,age/.75);
      const length=height*(1-(1-growth)**3);
      const sway=Math.sin(1.6*t+a*.008+f.phase*.4)*length*.084;
      const stem=i%2?"#21654c":"#3b8950";
      c.save();
      c.translate(a,h+2); c.scale(k,k);
      c.beginPath(); c.moveTo(0,0); c.quadraticCurveTo(0,-length*.5,sway,-length);
      c.lineWidth=3; c.strokeStyle=stem; c.stroke();
      for(let j=1;j<=2;j++){
        const q=j*.3, size=Math.min(1,length/78)*growth;
        c.save(); c.translate(sway*q*q,-length*q);
        c.scale((j===1?-1:1)*size,size);
        c.fillStyle=j===1?stem:"#7eb945"; c.fill(leaf); c.restore();
      }
      c.translate(sway,-length);
      const bloom=Math.max(0,Math.min(1,(age-.38)/.52));
      const r=(.65+.45*f.depth)*(bloom+.22*Math.sin(bloom*Math.PI));
      c.scale(r,r); c.rotate(.22*Math.sin(t+f.phase));
      for(let j=0;j<7;j++) {
        c.rotate(Math.PI*2/7);
        oval(0,-11,6,11,colors[i%colors.length]);
        oval(0,-8,2,6,"#ffffff5a");
      }
      oval(0,0,8,8,"#ce652f"); oval(0,-1,7,7,"#ffdd54");
      oval(-2,-3,2,2,"#fff6b3");
      c.restore();
    }
    for(let i=0;i<count;i++) {
      const f=plants[i];
      flower(w*(i+.18+.64*f.x)/count,40+f.y*101,i,1);
    }
    for(const p of sprouts) {
      const base=Math.max(25*k,Math.min(w-25*k,p.x*w));
      flower(base,Math.max(48,Math.min(h/k-28,(1-p.y)*h/k)),p.index,t-p.start);
    }
    for(let i=0;i<2;i++) {
      const phase=t*(.55+i*.12)+i*Math.PI+s.seed;
      c.save();
      c.translate(w*(.5+.35*Math.sin(phase)),h*.36+Math.min(36*k,h*.16)*Math.cos(phase*3));
      c.scale(k,k); c.rotate(.36*Math.cos(phase*2));
      for(const side of [-1,1]) {
        c.save(); c.scale(side*(.2+.8*Math.abs(Math.cos(phase*19))),1);
        oval(9,-4,9,10,"#362542"); oval(7,6,7,6,"#362542");
        oval(9,-4,6,7,i?"#ffab32":"#53e2ed"); oval(7,6,4,4,i?"#ff7348":"#579aff");
        oval(11,-7,2,2,"white"); c.restore();
      }
      oval(0,0,2,8,"#21192f"); c.restore();
    }
  };
  draw.burst=(x,y)=>{
    if(sprouts.length>=12) sprouts.shift();
    sprouts.push({x,y,start:t,index:60+next++%12});
  };
  return draw;
}
