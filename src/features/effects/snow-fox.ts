import type { Draw } from "./runtime.ts";
import { particles } from "./particles.ts";

export function snowFox(): Draw {
  const tail = new Path2D("M0 2 Q-26 18 -58 4 C-87 -8 -72 -42 -96 -50 C-44 -58 -35 -18 -4 -20Z");
  const tip = new Path2D("M-96 -50 Q-62 -56 -45 -36 L-58 -37 L-50 -24 L-66 -28 L-70 -10 Q-78 -44 -96 -50");
  const ear = new Path2D("M-11 1 Q-17 -21 -12 -35 Q4 -29 16 -3Z");
  const head = new Path2D("M-33 -2 Q-28 -35 4 -30 Q26 -26 32 -7 L51 3 Q29 32 2 27 L-39 13 L-31 9 L-42 4Z");
  let t=0, start=.5, target=.5, jump=-2, face=1, seed=-1;
  let snow: ReturnType<typeof particles> = [];
  const draw: Draw = (c,w,h,dt,s) => {
    if (seed!==s.seed) snow=particles(seed=s.seed);
    t+=dt*s.speed/30;
    const age=t-jump, p=Math.min(1,age/.64), lift=4*p*(1-p);
    const k=Math.min(w/341,h/214,.4+s.size/17);
    const x=w/2+(start+(target-start)*p-.5)*(w-263*k);
    function oval(a:number,b:number,r:number,d:number,color:string) {
      c.fillStyle=color; c.beginPath(); c.ellipse(a,b,r,d,0,0,7); c.fill();
    }
    c.save();
    c.globalAlpha=s.opacity/100;
    for(let i=0;i<s.density;i++) {
      const f=snow[i], r=f.depth*3;
      oval(f.x*w+9*Math.sin(t+f.phase),(f.y*h+t*42*f.depth)%h,r,r,"#ffffffae");
    }
    c.translate(x,h-19*k);
    c.scale(face*k,k);
    oval(-7,4,93,11,"#d9f5ff");
    oval(-7,3,63-22*lift,5,"#92bbd7");
    c.save();
    c.translate(0,-68*lift);
    c.rotate(-.25*lift*(1-2*p));
    c.save();
    c.translate(-32,-33); c.rotate(.18*Math.sin(t*2)+lift*.23);
    c.fillStyle="#d0e4f5"; c.fill(tail);
    c.fillStyle="#ffffff"; c.fill(tip);
    c.restore();
    for (const side of [-1,1]) {
      for (const far of [1,0]) {
        c.save();
        c.translate(28*side-far*12,-31);
        c.rotate(-side*lift*(1.15-.45*far));
        oval(0,13,8,18,far?"#aec6e3":"#f4fbff");
        oval(3,29,9,4,far?"#637fa6":"#31456c");
        c.restore();
      }
    }
    oval(0,-41,49,27+1.3*Math.sin(t*3),"#f8fcff");
    oval(34,-47,21,27,"#deedf9");
    c.fillStyle=s.color;
    c.beginPath(); c.moveTo(28,-56); c.quadraticCurveTo(-6,-47,-34,-65+6*Math.sin(t*4));
    c.lineTo(-26,-54); c.lineTo(-41,-49); c.quadraticCurveTo(-9,-36,32,-44); c.fill();
    oval(35,-54,26,10,s.color);
    c.translate(39,-76+2*Math.cos(t*2));
    c.rotate(-.06+.08*Math.sin(t*1.6));
    for(const side of [1,-1]) {
      c.save(); c.translate(side*15,-17); c.rotate(side*.37+.14*Math.sin(t*5+s.seed+side));
      c.fillStyle=side===1?"#ccddf1":"white"; c.fill(ear);
      c.scale(.58,.75); c.fillStyle="#f4aeb4"; c.fill(ear); c.restore();
    }
    c.fillStyle="#ffffff"; c.fill(head);
    oval(12,-4,5,6*Math.min(1,.06+18*Math.abs(Math.cos(t*.96))),"#162840");
    oval(11,-6,1.5,1.5,"white");
    oval(50,3,5,4,"#172942");
    oval(5,6,6,2.5,"#ffd8d9");
    c.restore();
    const spray=age-.64;
    if(spray>=0 && spray<.5) {
      c.globalAlpha*=1-2*spray;
      for(let i=0;i<Math.ceil(s.density/2);i++) {
        const f=snow[i];
        oval((f.x-.5)*(70+350*spray),-spray*(240*f.y-370*spray),4*f.depth,4*f.depth,"white");
      }
    }
    c.restore();
  };
  draw.burst = a => {
    if(t-jump<.64) return;
    face=a<target?-1:1; start=target; target=a; jump=t;
  };
  return draw;
}
