import type { Draw } from "./runtime.ts";
import { particles } from "./particles.ts";

export function treasureHunt(): Draw {
  const leaf=new Path2D("M0 0 Q20 -27 43 1 Q24 -7 0 5");
  const needle=new Path2D("M-19 0 L3 -6 L24 0 L3 6 Z");
  const islands=[[-104,36],[0,-69],[104,36]];
  let found=0, seed=-1, t=0, shake=0, pulse=0;
  let w=0,h=0,cx=0,cy=0,r=0;
  let ripples: ReturnType<typeof particles>=[];
  let order:number[]=[];
  const draw: Draw=(c,width,height,dt,s)=>{
    if(seed!==s.seed){
      ripples=particles(seed=s.seed);
      order=[0,1,2].sort((a,b)=>ripples[a].x-ripples[b].x);
      found=0;
    }
    t+=dt*s.speed/25; shake=Math.max(0,shake-dt); pulse=Math.max(0,pulse-dt);
    const small=c.canvas?.parentElement?.style.position==="fixed";
    w=width; h=height;
    r=Math.min(w/354,h/298,(small?.68:1.4)*(.4+s.size/40));
    cx=small?w-179*r:w/2; cy=small?h-121*r:h*.607;
    c.save(); c.globalAlpha=s.opacity/100; c.translate(cx,cy); c.scale(r,r);
    function dot(x:number,y:number,a:number,b:number,color:string){
      c.beginPath(); c.ellipse(x,y,a,b,0,0,7); c.fillStyle=color; c.fill();
    }
    function coin(x:number,y:number){
      dot(x,y+2,11,11,"#b66323"); dot(x,y,11,11,s.color); dot(x,y,8,8,"#f6981f");
      c.fillStyle="#fff3a6"; c.fillRect(x-2,y-6,4,12);
    }
    for(let i=0;i<s.density;i++){
      const p=ripples[i]; dot(p.x*320-160+4*Math.sin(t+p.phase),p.y*197-105,10*p.depth,1.3,"#93ffefab");
    }
    islands.forEach(([x,y],i)=>{
      c.save(); c.translate(x,y);
      dot(0,2,61+Math.sin(t*3+i)*3,30,"#61e2dc9c"); dot(0,0,54,25,"#b9fff4");
      dot(0,0,49,22,"#d7823a"); dot(0,-4,48,21,"#ffdd80"); dot(-8,-9,34,12,"#fff0b0");
      c.save(); c.translate(-6,-5); c.rotate(.17+.04*Math.sin(t*2+i));
      for(let j=0;j<9;j++) dot(-Math.sin(j*.4)*7,-j*6,6-j*.23,5,j%2?"#914629":"#bd6230");
      c.translate(0,-49);
      for(let j=0;j<6;j++){
        c.save(); c.rotate(j%2?.94-j*.4:Math.PI-.83+j*.46);
        c.fillStyle=["#1a7562","#17a66d","#7bcc55"][j%3]; c.fill(leaf); c.restore();
      }
      dot(0,1,5,5,"#75342b"); dot(7,3,5,5,"#96432c"); c.restore();
      if(order.indexOf(i)<found) coin(19,-13+3*Math.sin(t*4));
      else { dot(18,-8,10,10,"#8e442e"); c.fillStyle="#fff3ac"; c.font="bold 15px Georgia"; c.fillText("?",14,-3); }
      c.restore();
    });
    c.save(); c.translate(shake*17*Math.sin(54*shake),12);
    dot(0,0,34,34,"#9f5129"); dot(0,-2,33,33,s.color); dot(0,-2,29,29,"#102843");
    if(found<3){
      const [x,y]=islands[order[found]];
      c.rotate(Math.atan2(y-12,x));
      c.fillStyle="#fff7d3"; c.fill(needle); c.fillStyle="#ff5347";
      c.beginPath(); c.moveTo(2,-6); c.lineTo(26,0); c.lineTo(2,6); c.fill();
      dot(0,0,4,4,s.color);
    } else {
      c.fillStyle="#963e20"; c.beginPath(); c.roundRect(-21,-22,42,38,6); c.fill();
      c.fillStyle=s.color; c.fillRect(-21,-9,42,5); c.fillRect(-4,-5,8,10);
      for(let i=-1;i<=1;i++) coin(i*17,-27-13*(1-Math.abs(i))-pulse*35);
    }
    c.restore();
    for(let i=0;i<3;i++){
      const x=(i-1)*32; dot(x,84,14,14,"#6bd3cf"); dot(x,84,12,12,"#0b4057"); if(i<found) coin(x,83);
    }
    c.restore();
  };
  draw.burst=(x,y)=>{
    if(!r)return;
    const px=(x*w-cx)/r, py=(y*h-cy)/r;
    if(Math.abs(px)>177 || Math.abs(py)>174)return;
    if(found===3){found=0;return;}
    const [a,b]=islands[order[found]];
    if(Math.hypot(px-a,py-b+17)<56){ found++; pulse=.55; }
    else shake=.42;
  };
  return draw;
}
