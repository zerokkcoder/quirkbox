import type { Draw } from "./runtime.ts";
import { particles } from "./particles.ts";

export function emojiBurst(): Draw {
  const heart=new Path2D("M0 1C-2 -.34 -.6 -1.6 0 -.64C.6 -1.6 2 -.34 0 1");
  let t=0, seed=-1;
  let faces: ReturnType<typeof particles>=[];
  const bursts: {x:number;y:number;age:number}[]=[];
  const draw: Draw=(c,w,h,dt,s)=>{
    if(seed!==s.seed) faces=particles(seed=s.seed);
    const step=dt*s.speed/26;
    t+=step;
    const hosted=c.canvas?.parentElement?.style.position==="fixed";
    const r=Math.min(w/17,h/10,7+s.size*1.15);
    const ink="#472039";
    function dot(x:number,y:number,a:number,b:number,color:string){
      c.fillStyle=color; c.beginPath(); c.ellipse(x,y,a,b,0,0,7); c.fill();
    }
    function face(x:number,y:number,size:number,angle:number,i:number){
      c.save(); c.translate(x,y); c.rotate(angle); c.scale(size,size);
      dot(0,.06,1,1,"#e9802a"); dot(0,0,1,1,s.color);
      dot(-.28,-.71,.29,.078,"#ffffff82");
      c.lineCap="round"; c.strokeStyle=ink; c.lineWidth=.104;
      for(const side of [-1,1]){
        c.save(); c.scale(side,1);
        dot(.61,.17,.21,.12,"#fa615a99");
        if(i%4===0){
          c.translate(.39,-.18); c.scale(.3,.3); c.fillStyle="#ec285e"; c.fill(heart);
        }else if(i%4===1 || (i%4===2 && side<0)){
          c.beginPath(); c.moveTo(.22,-.12); c.quadraticCurveTo(.38,-.49,.57,-.12); c.stroke();
        }else dot(.38,-.18,.11,.17,ink);
        c.restore();
      }
      if(i%4===3) dot(0,.38,.2,.24,ink);
      else {
        c.beginPath(); c.moveTo(-.43,.25); c.quadraticCurveTo(0,.36,.43,.25);
        c.quadraticCurveTo(0,1.09,-.43,.25); c.fillStyle=ink; c.fill();
        dot(0,.58,.17,.07,"#ff7290");
      }
      c.restore();
    }
    c.save(); c.globalAlpha=s.opacity/100;
    for(const burst of bursts) burst.age+=step;
    while(bursts.length && bursts[0].age>=1.62) bursts.shift();
    if(!hosted && !bursts.length){
      const n=Math.min(s.density,10);
      for(let i=0;i<n;i++){
        const a=i*2*Math.PI/n+t*.34;
        face(w*.5+Math.cos(a)*Math.min(w*.37,r*6),h*.5+Math.sin(a)*r*3,r*.77,.25*Math.sin(a*3),i);
      }
      face(w*.5,h*.5,r*1.74,.12*Math.sin(t*2),0);
    }
    for(const burst of bursts){
      const q=Math.min(1,burst.age/1.62);
      const n=Math.ceil(s.density/bursts.length);
      for(let i=0;i<n;i++){
        const f=faces[i], a=i*2.4+f.x*.34;
        const d=Math.min(w,h)*(.28+f.depth*.66)*q*(2-q);
        const x=burst.x*w+Math.cos(a)*d;
        const y=burst.y*h+Math.sin(a)*d*.67+h*q*(q-.41);
        c.globalAlpha=s.opacity/100*Math.min(1,4*(1-q));
        face(x,y,r*(.36+.56*f.depth)*Math.min(1,.32+5*q),Math.sin(a+t*2)*q*2,i);
      }
    }
    c.restore();
  };
  draw.burst=(x,y)=>{
    bursts.push({x,y,age:0});
    if(bursts.length>3) bursts.shift();
  };
  return draw;
}
