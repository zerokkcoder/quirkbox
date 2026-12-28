import type { Draw } from "./runtime";
import { particles } from "./particles.ts";

export function ghost(): Draw {
  let t=0,x=.5,y=.5,u=.5,v=.5,seed=-1;
  let stars: ReturnType<typeof particles>=[];
  const draw: Draw=(c,w,h,dt,s)=>{
    if(seed!==s.seed) stars=particles(seed=s.seed);
    t+=dt*s.speed/20;
    const step=1-Math.exp(-dt*s.speed/7);
    u+=(x-u)*step;
    v+=(y-v)*step;
    const scale=Math.min(.3+s.size/19,w/190,h/200);
    c.save();
    c.translate(u*w,v*h+Math.sin(t*1.6)*9*scale);
    c.scale(scale,scale);
    c.rotate(Math.sin(t)*.08+(u-x)*.6);
    c.fillStyle=s.color;
    for(const p of stars.slice(0,s.density)){
      const a=(t*.25+p.y)%1;
      c.globalAlpha=(1-a)*s.opacity/100;
      c.fillRect((p.x-.5)*(100+80*a)+(u-x)*140,15+a*78,3*p.depth,3*p.depth);
    }
    c.globalAlpha=s.opacity/100;
    c.beginPath();
    c.moveTo(-43,46);
    c.lineTo(-41,-11);
    c.bezierCurveTo(-41,-72,41,-72,41,-11);
    for(let i=43;i>=-43;i--) c.lineTo(i,44+7*Math.sin(i*.21+t*3));
    c.closePath();
    const silk=c.createLinearGradient(0,-55,0,55);
    silk.addColorStop(0,"#ffffff");
    silk.addColorStop(.55,s.color+"df");
    silk.addColorStop(1,s.color+"60");
    c.fillStyle=silk;
    c.shadowColor=s.color;
    c.shadowBlur=23;
    c.fill();
    c.shadowBlur=0;
    c.strokeStyle="#ffffffbd";
    c.stroke();
    for(const side of [-1,1]) {
      c.fillStyle="#232042";
      c.beginPath();
      c.ellipse(side*16+(x-u)*10,-12,5,8,0,0,7);
      c.fill();
      c.fillStyle="#ff96bbaa";
      c.beginPath();
      c.ellipse(side*24,0,7,3,0,0,7);
      c.fill();
    }
    c.strokeStyle="#232042";
    c.lineWidth=3;
    c.beginPath();
    c.arc(0,-5,6,.25,Math.PI-.25);
    c.stroke();
    c.restore();
  };
  draw.pointer=(a,b)=>{x=a;y=b;};
  return draw;
}
