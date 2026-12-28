import type { Draw } from "./runtime.ts";
import { particles } from "./particles.ts";

export function parallax(): Draw {
  let t=0, x=0, y=0, u=0, v=0, tap=-3, seed=-1;
  let lights: ReturnType<typeof particles>=[];
  const pine=new Path2D("M0 -1 L.14 -.59 L.07 -.62 L.21 -.31 L.12 -.34 L.28 0 L.035 -.03 L.035 .12 L-.035 .12 L-.035 -.03 L-.28 0 L-.12 -.34 L-.21 -.31 L-.07 -.62 L-.14 -.59Z");
  const draw: Draw=(c,w,h,dt,s)=>{
    const step=dt*s.speed/27;
    t+=step;
    if(s.seed!==seed) lights=particles(seed=s.seed);
    const follow=1-Math.exp(-step*5);
    x+=(u-x)*follow; y+=(v-y)*follow;
    const opacity=s.opacity/100, scale=.45+s.size/30;
    const dx=Math.min(w*.08,70)*x, dy=Math.min(h*.06,40)*y;
    const phase=Math.min(1,(t-tap)/1.7);
    const scatter=4*phase*(1-phase);
    const moon=Math.min(h*.115,w*.1,18+s.size*1.55);
    c.save();
    c.globalAlpha=opacity;
    c.translate(w*.64-dx*.1,h*.29-dy*.1);
    const glow=c.createRadialGradient(0,0,moon,0,0,moon*2.8);
    glow.addColorStop(0,s.color+"78"); glow.addColorStop(1,s.color+"00");
    c.fillStyle=glow; c.fillRect(-3*moon,-3*moon,6*moon,6*moon);
    c.beginPath(); c.ellipse(0,0,moon,moon,0,0,7); c.fillStyle=s.color; c.fill();
    c.restore();
    const colors=["#786796","#504d80","#343763","#172449","#0b142b"];
    for(let j=0;j<colors.length;j++){
      const depth=(j+1)**2/25;
      c.save();
      c.globalAlpha=opacity;
      c.translate(-depth*dx,-depth*dy);
      c.fillStyle=colors[j];
      const size=Math.min(w*.16,h*.23,125)*scale;
      const spacing=j<2?Math.max(28,w/16):Math.max(8,size*.14);
      c.beginPath(); c.moveTo(-100,h+100);
      for(let a=-100,i=0;a<w+110;a+=spacing,i++){
        const f=lights[(i+j*23)%lights.length];
        const b=h*(.5+.105*j+.076*Math.sin(a*.012+2*j))-(j<2?size*f.x*.58:0);
        c.lineTo(a,b);
        if(j>=2){
          const height=size*(.3+f.y*.87)*depth;
          c.save(); c.translate(a,b+1); c.scale(height,height); c.fill(pine); c.restore();
        }
      }
      c.lineTo(w+110,h+100); c.fill(); c.restore();
    }
    c.save();
    for(let i=0;i<s.density;i++) {
      const f=lights[i], a=f.phase+t*.5;
      const offset=scatter*scale*(30+62*f.depth);
      const px=f.x*w-dx*f.depth+Math.cos(a)*(offset+11);
      const py=(.21+f.y*.78)*h-dy*f.depth+Math.sin(a)*(offset+8);
      const r=(.8+1.8*f.depth)*scale;
      c.globalAlpha=opacity*(.55+.44*Math.sin(a*4));
      c.beginPath(); c.ellipse(px,py,r*3,r*3,0,0,7); c.fillStyle=s.color+"40"; c.fill();
      c.beginPath(); c.ellipse(px,py,r,r,0,0,7); c.fillStyle=s.color; c.fill();
    }
    c.restore();
  };
  function look(a:number,b:number) { u=2*a-1; v=2*b-1; }
  draw.pointer=look;
  draw.burst=(a,b)=>{ look(a,b); tap=t; };
  return draw;
}
