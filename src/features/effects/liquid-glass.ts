import type { Draw } from "./runtime.ts";

export function liquidGlass(): Draw {
  let t=0, x=.5, y=.5, u=.5, v=.5, idle=true, ripple=0;
  const draw: Draw=(c,w,h,dt,s)=>{
    const step=dt*s.speed/24;
    t+=step;
    ripple*=Math.exp(-step*3);
    if(idle){
      u=.5+.2*Math.sin(t*.87);
      v=.5+.14*Math.sin(t*1.35);
    }
    const follow=1-Math.exp(-step*9);
    x+=(u-x)*follow; y+=(v-y)*follow;
    const r=Math.min(w*.32,h*.31,28+s.size*4);
    const wobble=.06*Math.sin(t*2)+ripple*.21*Math.sin(15*t);
    const rx=r*(1+wobble), ry=r*(1-wobble);
    if(c.canvas?.style){
      // Chromium can apply backdrop filters to the entire bounding box of an elliptical clip.
      c.canvas.style.maskImage=`radial-gradient(ellipse ${rx}px ${ry}px at ${x*w}px ${y*h}px, #000 99%, transparent 100%)`;
      c.canvas.style.backdropFilter=`blur(${s.density*s.opacity/1600}px) saturate(${1+s.opacity*.006})`;
    }
    c.save();
    c.translate(x*w,y*h); c.scale(rx,ry);
    c.globalAlpha=s.opacity/100;
    const edge=c.createRadialGradient(0,0,0,0,0,1);
    edge.addColorStop(0,s.color+"09"); edge.addColorStop(.72,s.color+"32");
    edge.addColorStop(.88,"#23225354"); edge.addColorStop(.95,s.color+"af");
    edge.addColorStop(.99,"#ffffffdb"); edge.addColorStop(1,s.color+"40");
    c.fillStyle=edge;
    c.beginPath(); c.ellipse(0,0,1,1,0,0,7); c.fill();
    const light=c.createLinearGradient(-.5,-1,.46,1);
    light.addColorStop(0,"#ffffffda"); light.addColorStop(.36,"#ffffff00");
    light.addColorStop(.67,s.color+"0a"); light.addColorStop(1,s.color+"c2");
    c.fillStyle=light; c.fill();
    c.rotate(-.52+.36*Math.sin(t*1.3+s.seed));
    c.lineCap="round";
    for(let i=0;i<3;i++){
      c.strokeStyle=["#ffffffd9","#ffffff87",s.color][i];
      c.lineWidth=[.045,.014,.032][i];
      c.beginPath(); c.ellipse(0,0,.87-i*.06,.87-i*.06,0,3.85+i*.24,5.06-i*.12); c.stroke();
    }
    c.fillStyle="#ffffffc9"; c.beginPath(); c.ellipse(.29,.83,.24,.043,-.32,0,7); c.fill();
    c.restore();
  };
  function aim(a:number,b:number){ idle=false; u=a; v=b; }
  draw.pointer=aim;
  draw.burst=(a,b)=>{ aim(a,b); ripple=1; };
  return draw;
}
