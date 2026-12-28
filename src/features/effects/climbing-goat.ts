import type { Draw } from "./runtime.ts";
import { particles } from "./particles.ts";

export function climbingGoat(): Draw {
  const cliff=new Path2D("M-66 0 L-58 -6 L46 -6 L66 0 L70 30 L61 53 L74 142 L-68 142 L-55 85 L-71 48Z");
  const rock=new Path2D("M-66 0 L-31 8 L-41 41 L-26 68 L-41 130 L-73 142 L-55 85 L-71 48Z M23 7 L59 1 L45 57 L50 84 L15 137 L35 51Z");
  const turf=new Path2D("M-67 0 Q-57 -8 -24 -6 L44 -6 Q71 -4 68 7 Q49 6 36 14 L23 7 Q3 3 -12 10 Q-29 18 -44 9 L-67 12Z");
  const horn=new Path2D("M-5 3 C-14 -15 -37 -18 -38 5 C-46 -29 -5 -35 6 -2Z");
  let t=0, start=1, level=1, face=1, jump=-4, seed=-1;
  let grass: ReturnType<typeof particles>=[];
  const draw: Draw=(c,w,h,dt,s)=>{
    if(seed!==s.seed) grass=particles(seed=s.seed);
    t+=dt*s.speed/30;
    const age=t-jump, p=Math.min(1,Math.max(0,(age-.09)/.58));
    const k=Math.min(w/422,h/274,.46+s.size/18);
    const lift=4*p*(1-p);
    function oval(a:number,b:number,r:number,d:number,color:string) {
      c.fillStyle=color; c.beginPath(); c.ellipse(a,b,r,d,0,0,7); c.fill();
    }
    c.save();
    c.globalAlpha=s.opacity/100;
    c.translate(w/2,h-29*k);
    c.scale(k,k);
    for(let i=0;i<3;i++) {
      c.save();
      c.translate(134*(i-1),-i*46);
      c.fillStyle="#845858"; c.fill(cliff);
      c.fillStyle="#543b50"; c.fill(rock);
      c.fillStyle=s.color; c.fill(turf);
      c.strokeStyle="#daee86"; c.lineWidth=2;
      c.beginPath();
      for(let j=i;j<s.density;j+=3) {
        const f=grass[j], x=(f.x-.5)*115;
        c.moveTo(x,-3); c.lineTo(x+3*Math.sin(t*2+f.phase),-6-f.y*8);
      }
      c.stroke(); c.restore();
    }
    const pos=start+(level-start)*p;
    c.translate((pos-1)*134,-46*pos-6-52*lift);
    c.scale(face,1);
    const bend=age<.09 ? age/.09 : Math.max(0,1-p*6);
    c.rotate(-.22*lift*(1-2*p));
    for(const side of [-1,1]) {
      for(const rear of [1,0]) {
        c.save(); c.translate(side*21-rear*9,-30);
        c.rotate(side*(lift*.87+bend*.53)+rear*.16);
        oval(0,12,5,16,rear?"#9c694d":"#e4a463");
        oval(1,28,6,4,"#36293a");
        c.restore();
      }
    }
    c.translate(0,bend*8+1.2*Math.sin(t*3));
    c.save(); c.translate(-33,-45); c.rotate(-.75+.16*Math.sin(t*6));
    oval(-6,-11,6,13,"#fff5dd"); c.restore();
    oval(-4,-39,36,22,"#fff5dd");
    oval(22,-49,16,25,"#fff5dd");
    c.translate(31,-65);
    c.rotate(.09*Math.sin(t*2)+bend*.3);
    c.save(); c.translate(3,-12); c.rotate(.31);
    c.fillStyle="#52354a"; c.fill(horn); c.restore();
    oval(1,0,19,20,"#db9765");
    c.save(); c.translate(-6,-7); c.fillStyle="#3c2c3e"; c.fill(horn); c.restore();
    oval(-16,-2,11,5,"#c68257");
    oval(-16,-2,7,2,"#ffbba0");
    oval(13,17,5,13,"#ba7751");
    oval(17,8,14,10,"#fff2d4");
    oval(27,5,5,3,"#36293a");
    oval(6,-4,4,5,"#36293a"); oval(7,-6,1.4,1.4,"white");
    c.restore();
    const dust=age-.67;
    if(dust>=0 && dust<.36) {
      c.save(); c.globalAlpha=s.opacity/100*(1-dust/.36);
      c.translate(w/2+(level-1)*134*k,h-(35+level*46)*k);
      c.scale(k,k);
      for(let i=0;i<14;i++) {
        const f=grass[i];
        oval((f.x-.5)*(50+220*dust),-dust*90*f.y,4*f.depth,4*f.depth,"#ffe1ac");
      }
      c.restore();
    }
  };
  draw.burst=a=>{
    if(t-jump<.67) return;
    face=a<.5?-1:1;
    if(level+face<0 || level+face>2) return;
    start=level;
    level+=face;
    jump=t;
  };
  return draw;
}
