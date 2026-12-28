import type { Draw } from "./runtime.ts";

export function prizeWheel(): Draw {
  const wedge=new Path2D("M0 0 L-34.44 -83.15 A90 90 0 0 1 34.44 -83.15 Z");
  const marker=new Path2D("M-16 -115 Q0 -126 16 -115 L0 -84 Z");
  const sector=Math.PI/4;
  let t=0, start=0, end=0, elapsed=4, turn=0;
  const draw: Draw=(c,w,h,dt,s)=>{
    t+=dt*s.speed/25;
    elapsed+=dt*s.speed/25;
    if(elapsed<0){
      start=end;
      turn++;
      const pick=Math.imul(s.seed+turn,2654435761)>>>29;
      end=start+(24+pick)*sector;
      elapsed=dt*s.speed/25;
    }
    const small=c.canvas?.parentElement?.style.position==="fixed";
    const r=Math.min(w/246,h/260,(small?.48:1.39)*(.4+s.size/40));
    const angle=end-(end-start)*Math.max(0,1-elapsed/3.8)**3;
    function disk(radius:number,color:string){
      c.fillStyle=color; c.beginPath(); c.ellipse(0,0,radius,radius,0,0,7); c.fill();
    }
    c.save(); c.globalAlpha=s.opacity/100;
    c.translate(small?w-124*r:w/2,small?h-124*r:h*.52); c.scale(r,r);
    disk(111,"#7d3137"); disk(108,"#ffdb70"); disk(104,"#842544"); disk(92,"#ffdf72");
    for(let i=0;i<s.density;i++){
      c.save(); c.rotate(i*2*Math.PI/s.density);
      c.translate(0,-98); disk(Math.min(4,240/s.density),Math.cos(i*2-t*7)>.1?"#fffbd6":"#ff9541"); c.restore();
    }
    c.textAlign="center"; c.font="900 30px system-ui";
    for(let i=0;i<8;i++){
      c.save(); c.rotate(i*sector+angle);
      c.fillStyle=[s.color,"#ffbf42","#1db7aa","#5c449c"][i%4]; c.fill(wedge);
      c.fillStyle="#2e1339"; c.fillText(String(i+1),0,-49);
      c.fillStyle="#fff9de"; c.fillText(String(i+1),0,-51);
      c.restore();
    }
    disk(24,"#823044"); disk(21,"#ffdd73"); disk(16,"#ff9b25"); disk(10,"#ffdc64");
    c.fillStyle="#602137"; c.fill(marker); c.translate(0,-4); c.fillStyle="#ffe591"; c.fill(marker);
    c.translate(0,-109); disk(5,"#da5731"); c.restore();
  };
  draw.burst=()=>{if(elapsed>=3.8) elapsed=-1;};
  return draw;
}
