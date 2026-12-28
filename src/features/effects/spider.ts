import type { Draw } from "./runtime.ts";

export function spider(): Draw {
  let t=0, u=.5, v=.6, swing=0, velocity=0, drop=0, fall=0;
  const draw: Draw=(c,w,h,dt,s)=>{
    const step=dt*s.speed/30;
    const k=Math.min(w/270,h/238,.33+s.size/19);
    // Substep the damped springs so low frame rates and high speed stay stable.
    for(let left=step;left>0;left-=1/90) {
      const d=Math.min(left,1/90);
      velocity-=(swing*23+velocity*2.4)*d;
      swing+=velocity*d;
      fall-=(drop*12+fall*3.4)*d;
      drop+=fall*d;
    }
    t+=step;
    c.save();
    c.globalAlpha=s.opacity/100;
    const rings=Math.ceil(s.density/13)+1;
    const radius=Math.min(w*.32,h*.53,174*k);
    c.strokeStyle="#e2e6ff99"; c.lineWidth=1.2;
    for(const side of [-1,1]) {
      c.save();
      if(side===-1) { c.translate(w,0); c.scale(-1,1); }
      c.beginPath();
      for(let i=0;i<=6;i++) {
        const a=i*Math.PI/12, b=(i-.5)*Math.PI/12;
        c.moveTo(0,0); c.lineTo(radius*Math.cos(a),radius*Math.sin(a));
        if(i===0) continue;
        for(let j=1;j<=rings;j++) {
          const r=radius*j/rings;
          c.moveTo(r*Math.cos(a),r*Math.sin(a));
          c.quadraticCurveTo(.9*r*Math.cos(b),.9*r*Math.sin(b),r*Math.cos(a-Math.PI/12),r*Math.sin(a-Math.PI/12));
        }
      }
      c.stroke(); c.restore();
    }
    const length=h*(.44+.043*Math.sin(t*1.8)+.25*drop);
    const angle=(.13*Math.sin(t*1.4)+.64*swing)*Math.min(1,(w/2-70*k)/(.65*h));
    const x=w/2+length*Math.sin(angle), y=length*Math.cos(angle);
    c.strokeStyle="#fff6ea"; c.lineWidth=2;
    c.beginPath(); c.moveTo(w/2,0); c.lineTo(x,y); c.stroke();
    function oval(a:number,b:number,r:number,d:number,color:string) {
      c.beginPath(); c.ellipse(a,b,r,d,0,0,7); c.fillStyle=color; c.fill();
    }
    c.translate(x,y); c.rotate(-angle); c.scale(k,k);
    const blink=Math.min(1,.05+Math.abs(Math.cos(t*.89))*14);
    const ink="#211732";
    c.lineCap="round"; c.lineJoin="round";
    for(const side of [-1,1]) {
      c.save(); c.scale(side,1);
      for(let i=0;i<4;i++) {
        const phase=t*3+i*1.6+s.seed+side;
        const a=45+9*Math.sin(i*1.1), b=-37+20*i+4*Math.sin(phase);
        c.beginPath(); c.moveTo(19,-16+9*i); c.lineTo(a,b);
        c.lineTo(a+16+5*Math.cos(phase),b+9*i+3);
        c.strokeStyle=ink; c.lineWidth=6; c.stroke();
        oval(a,b,3,3,s.color);
      }
      c.restore();
    }
    oval(0,-15,34,33,ink);
    oval(0,-24,26,20,s.color);
    oval(0,-18,24,18,"#39254e");
    for(let i=-1;i<=1;i++) oval(i*10,-28+5*Math.abs(i),3,3,s.color);
    oval(0,12,37,30,ink);
    for(const side of [-1,1]) {
      const a=side*15, dx=u*w-x-a*k, dy=v*h-y;
      const len=Math.max(32,Math.hypot(dx,dy));
      oval(a,10,14,16*blink,"#fff8e7");
      if(blink>.25) {
        const px=a+dx/len*5, py=10+dy/len*5*blink;
        oval(px,py,8,9*blink,"#100f23"); oval(px-2,py-3*blink,3,3*blink,"white");
      }
      oval(side*23,28,5,2.5,s.color);
      oval(side*7,39,3,6,"#fff8e7");
    }
    c.restore();
  };
  function look(a:number,b:number) { u=a; v=b; }
  draw.pointer=look;
  draw.burst=(a,b)=>{
    look(a,b);
    velocity=(a<.5?-1:1)*4*Math.max(0,1-Math.abs(swing));
    fall=4.5*Math.max(0,1-drop);
  };
  return draw;
}
