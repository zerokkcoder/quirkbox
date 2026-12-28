import type { Draw } from "./runtime.ts";
import { particles } from "./particles.ts";

export function snowballFight(): Draw {
  let t=0, age=0, side=0, tx=-1, ty=0, seed=-1;
  let spray: ReturnType<typeof particles>=[];
  const draw: Draw=(c,w,h,dt,s)=>{
    if(seed!==s.seed) spray=particles(seed=s.seed);
    const hosted=c.canvas?.parentElement?.style.position==="fixed";
    const r=Math.min(w*.105,h*.158,hosted ? 12+s.size*.5 : 15+s.size*2);
    const inset=hosted ? r*1.5 : w*.2;
    const base=h-r*1.12;
    const step=dt*s.speed/28;
    t+=step; age+=step;
    if(age>=2.35){
      age%=2.35; side=1-side;
      tx=-1;
    }
    c.save(); c.globalAlpha=s.opacity/100;
    function dot(x:number,y:number,size:number,color:string){
      c.fillStyle=color; c.beginPath(); c.ellipse(x,y,size,size,0,0,7); c.fill();
    }
    for(let i=0;i<2;i++){
      const hit=Math.max(0,age-1);
      const recoil=tx<0 ? hit*Math.exp(-hit*8)*4 : 0;
      c.save(); c.translate(i?w-inset:inset,base);
      c.scale(i?-r:r,r);
      c.rotate(.036*Math.sin(3*t+i)+(i===side ? .11*Math.exp(-age*6):-recoil));
      const scarf=i?"#ffad44":s.color;
      c.fillStyle="#abdbff88"; c.beginPath(); c.ellipse(0,.9,1.35,.18,0,0,7); c.fill();
      dot(0,0,.94,"#c5e6ff"); dot(.065,-.07,.86,"#f9fdff");
      for(let j=0;j<3;j++) dot(.28,-.23+j*.36,.07,"#203351");
      c.strokeStyle="#623349"; c.lineWidth=.084; c.lineCap="round";
      c.beginPath(); c.moveTo(.74,0); c.lineTo(1.27,-.57+(i===side ? .27*Math.sin(6*age)*Math.exp(-age*3):0)); c.stroke();
      dot(.03,-1.3,.68,"#fff");
      c.fillStyle=scarf; c.beginPath(); c.roundRect(-.68,-.88,1.37,.29,.13); c.fill();
      c.save(); c.translate(-.46,-.7); c.rotate(.42+.12*Math.sin(4*t)); c.fillRect(-.13,0,.26,.79); c.restore();
      dot(-.09,-1.34,.059,"#132243"); dot(.42,-1.34,.059,"#132243");
      c.fillStyle="#ff8726"; c.beginPath(); c.moveTo(.2,-1.26); c.lineTo(.79,-1.18); c.lineTo(.2,-1.11); c.fill();
      dot(-.22,-1.15,.083,"#ffb8ad");
      dot(-.03,-1.94,.42,scarf);
      c.fillStyle=scarf; c.beginPath(); c.roundRect(-.74,-1.83,1.5,.26,.12); c.fill();
      c.fillStyle="#ffffff97";
      for(let j=0;j<8;j++) c.fillRect(-.58+j*.17,-1.8,.047,.19);
      dot(-.14,-2.35,.19,"#fff");
      c.restore();
    }
    const endX=tx<0 ? (side ? inset : w-inset) : tx*w;
    const endY=tx<0 ? base-r*1.34 : ty*h;
    const sx=side?w-inset-r:inset+r, sy=base-r*.56;
    if(age<1){
      const arc=Math.min(h*.45,sy*.84,endY*.7+20);
      for(let i=7;i>=0;i--){
        const q=Math.max(0,age-i*.017);
        const x=sx+(endX-sx)*q, y=sy+(endY-sy)*q-4*arc*q*(1-q);
        c.save(); c.translate(x,y);
        dot(0,0,r*(.29-i*.03),i?"#e1f8ff60":"#fff"); c.restore();
      }
    }else if(age<1.8){
      const q=(age-1)/.8;
      c.translate(endX,endY);
      for(let i=0;i<s.density;i++){
        const p=spray[i], d=r*(1+3*p.depth)*q;
        dot(Math.cos(p.phase)*d,Math.sin(p.phase)*d+r*q*q*2,r*(1-q)*.19*p.depth,"#fff");
      }
    }
    c.restore();
  };
  draw.burst=(x,y)=>{ side=x<.5?1:0; tx=x; ty=y; age=0; };
  return draw;
}
