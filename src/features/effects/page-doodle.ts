import type { Draw } from "./runtime.ts";

export function pageDoodle(demo=true): Draw {
  let t=0, idle=demo, drawing=false;
  const ink: {x:number; y:number; time:number; start:boolean}[]=[];
  function mark(x:number,y:number,start:boolean){
    idle=false;
    ink.push({x,y,time:t,start});
    if(ink.length>720) ink.shift();
  }
  const draw: Draw=(c,w,h,dt,s)=>{
    t+=dt*s.speed/25;
    const life=1+s.density/15;
    while(ink.length && t-ink[0].time>=life) ink.shift();
    c.save();
    c.lineCap="round"; c.lineJoin="round";
    const pen=1+s.size*.45;
    if(idle){
      c.translate(w*.5,h*.46);
      const unit=Math.min(w*.021,h*.018);
      const phase=(t+3)%5;
      const end=Math.min(1,phase/3);
      for(let j=0;j<3;j++){
        c.strokeStyle=[s.color+"42",s.color,"#fff5dc"][j];
        c.globalAlpha=s.opacity/100*Math.min(1,(5-phase)*2);
        c.lineWidth=pen*[2.15,1,.22][j];
        c.beginPath();
        for(let i=0;i<=160*end;i++){
          const a=i*Math.PI/80;
          const x=16*Math.sin(a)**3, y=-13*Math.cos(a)+5*Math.cos(2*a)+2*Math.cos(3*a)+Math.cos(4*a);
          c.lineTo(unit*x,unit*(y+.15*Math.sin(11*a+s.seed))-j*pen*.13);
        }
        c.stroke();
      }
      for(let i=0;i<12;i++){
        const a=i*Math.PI/6;
        const d=unit*(21+2*Math.sin(t*3+i+s.seed));
        const k=unit*(i%3===0?3:1.5);
        c.save(); c.translate(d*Math.cos(a),d*Math.sin(a)); c.rotate(a);
        c.lineWidth=pen*.48; c.strokeStyle=i%2?s.color:"#ffda73";
        c.beginPath(); c.moveTo(0,0); c.lineTo(k,0); c.stroke(); c.restore();
      }
    } else {
      c.strokeStyle=s.color;
      for(let i=0;i<ink.length;i++){
        const p=ink[i], prev=i && !p.start ? ink[i-1] : p;
        const fade=Math.min(1,(life-t+p.time)*1.5);
        c.globalAlpha=s.opacity/100*fade;
        c.lineWidth=pen*fade;
        c.beginPath(); c.moveTo(prev.x*w,prev.y*h); c.lineTo(p.x*w,p.y*h); c.stroke();
        if(p.start && t-p.time<.4){
          c.save(); c.translate(p.x*w,p.y*h);
          const r=pen*(.7+4*(t-p.time));
          c.globalAlpha*=1-(t-p.time)/.4;
          c.lineWidth=pen*.18;
          c.beginPath(); c.ellipse(0,0,r,r,0,0,7); c.stroke(); c.restore();
        }
      }
    }
    c.restore();
  };
  draw.burst=(x,y)=>{ drawing=true; mark(x,y,true); };
  draw.pointer=(x,y,pressed)=>{
    if(pressed && drawing) mark(x,y,false);
    else drawing=false;
  };
  return draw;
}
