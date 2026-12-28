import type { Draw } from "./runtime";

export function fluidCursor(): Draw {
  const trail=Array.from({length:48},(_,i)=>({x:.84-i*.014,y:.5+.22*Math.sin(i*.16)}));
  let t=0,x=.84,y=.5,hold=0;
  const draw: Draw=(c,w,h,dt,s)=>{
    t+=dt*s.speed/27;
    hold-=dt;
    if(hold<0){
      x=.5+.34*Math.cos(t*.94);
      y=.5+.26*Math.sin(t*1.8);
    }
    const alpha=1-Math.exp(-dt*(16+s.speed*.6));
    const colors=[s.color,"#996bff","#ff71d3",s.color,"#fff"];
    c.save();
    c.lineCap="round";
    c.globalCompositeOperation="lighter";
    for(let i=trail.length-1;i>=0;i--){
      const p=trail[i];
      const target=trail[i-1] ?? {x,y};
      p.x+=(target.x-p.x)*alpha;
      p.y+=(target.y-p.y)*alpha;
    }
    const count=Math.ceil(s.density/4);
    for(let j=0;j<count;j++){
      const phase=j*2.4+s.seed;
      c.strokeStyle=colors[j%5];
      c.beginPath();
      for(let i=0;i<trail.length;i++){
        const a=i/trail.length;
        const p=trail[i];
        const radius=Math.sin(a*Math.PI)*s.size*(.5+j/count);
        const theta=phase+3*t+8*a;
        c.lineTo(w*p.x+radius*Math.cos(theta),h*p.y+radius*Math.sin(theta*1.3));
      }
      c.lineWidth=j%4===0 ? s.size*.62 : 1.2;
      c.globalAlpha=s.opacity/100*(j%4===0 ? .094 : .46);
      c.stroke();
    }
    c.restore();
  };
  draw.pointer=(a,b)=>{x=a;y=b;hold=1.6;};
  return draw;
}
