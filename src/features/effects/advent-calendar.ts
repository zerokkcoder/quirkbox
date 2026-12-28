import type { Draw } from "./runtime.ts";
import { particles } from "./particles.ts";

export function daysToChristmas(now: Date) {
  const month=now.getMonth(), day=now.getDate(), year=now.getFullYear();
  const target=year+Number(month===11 && day>25);
  return (Date.UTC(target,11,25)-Date.UTC(year,month,day))/86400000;
}

export function adventCalendar(): Draw {
  const star=new Path2D("M0 -13L4 -4L13 -4L6 3L8 12L0 7L-8 12L-6 3L-13 -4L-4 -4Z");
  const opened=new Set<number>();
  let t=0, age=2, active=-1, seed=-1, days=daysToChristmas(new Date()), checked=Date.now();
  let dust: ReturnType<typeof particles>=[];
  let left=0, top=0, cell=0, width=0, height=0;
  const draw: Draw=(c,w,h,dt,s)=>{
    if(seed!==s.seed) dust=particles(seed=s.seed);
    const step=dt*s.speed/24;
    t+=step; age+=step;
    if(dt && Date.now()-checked>=30000){ checked=Date.now(); days=daysToChristmas(new Date(checked)); }
    const hosted=c.canvas?.parentElement?.style.position==="fixed";
    width=w; height=h;
    cell=Math.min(w/7.25,h/6.35,hosted ? 27 : 25+s.size*1.67);
    left=hosted?w-6.5*cell:w/2-3*cell;
    top=hosted?h-4.55*cell:h/2-1.43*cell;
    c.save(); c.globalAlpha=s.opacity/100;
    c.translate(left,top); c.scale(cell/50,cell/50);
    c.fillStyle="#103e38"; c.strokeStyle="#ffd987"; c.lineWidth=2;
    c.beginPath(); c.roundRect(-12,-66,324,278,15); c.fill(); c.stroke();
    c.textAlign="center"; c.textBaseline="middle";
    c.font="bold 23px Georgia, serif"; c.fillStyle="#ffedb3";
    const zh=c.canvas?.ownerDocument?.documentElement.lang.startsWith("zh");
    const title=zh ? (days ? "距圣诞节 "+days+" 天" : "圣诞快乐") : (days ? days+(days===1 ? " DAY" : " DAYS") : "MERRY CHRISTMAS");
    c.fillText(title,150,-32,243);
    for(let i=0;i<2;i++){
      c.save(); c.translate(16+i*268,-34); c.rotate(t*.55); c.fill(star); c.restore();
    }
    for(let i=0;i<24;i++){
      c.save(); c.translate(i%6*50+25,Math.floor(i/6)*50+25);
      const open=opened.has(i), today=i===24-days;
      c.fillStyle=open?"#072923":[s.color,"#217765","#b57a3c"][(i+Math.floor(i/6))%3];
      c.beginPath(); c.roundRect(-22,-22,44,44,6); c.fill();
      if(today){ c.lineWidth=2+Math.sin(t*3); c.stroke(); }
      if(open){
        c.fillStyle="#ffe399";
        if(i===active) c.rotate(.4*Math.sin(age*9)*Math.exp(-age*3));
        if(i%2) c.fill(star);
        else {
          c.fillStyle=s.color; c.fillRect(-13,-7,26,20);
          c.fillStyle="#ffdf79"; c.fillRect(-15,-10,30,5); c.fillRect(-2,-12,4,25);
          c.beginPath(); c.ellipse(-5,-13,6,3,.4,0,7); c.ellipse(5,-13,6,3,-.4,0,7); c.fill();
        }
      }else{
        c.fillStyle="#fff9de"; c.font="bold 21px Georgia, serif"; c.fillText(String(i+1),0,1);
      }
      c.restore();
    }
    for(let i=0;i<s.density;i++){
      const p=dust[i], q=(p.y+t*.19)%1;
      c.fillStyle="#fff9d5"; c.globalAlpha=s.opacity/100*Math.sin(q*Math.PI);
      const r=p.depth*2.4;
      c.fillRect(-10+p.x*320,-66+q*275,r,r);
    }
    c.restore();
  };
  draw.burst=(x,y)=>{
    const col=Math.floor((x*width-left)/cell), row=Math.floor((y*height-top)/cell);
    if(!cell || col<0 || col>=6 || row<0 || row>=4) return;
    active=row*6+col;
    if(opened.has(active)) opened.delete(active);
    else opened.add(active);
    age=0;
  };
  return draw;
}
