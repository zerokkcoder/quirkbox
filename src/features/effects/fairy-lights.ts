import type { Draw } from "./runtime";

export function fairyLights(): Draw {
  let t = 0, x = -1, y = -1, lit = 0;
  const draw: Draw = (c,w,h,dt,s) => {
    t += dt*s.speed/20;
    lit *= Math.exp(-dt*2);
    const loops = Math.max(1,Math.round(w/390));
    const bulbs = Math.max(3,Math.round(s.density/7));
    const r = Math.min(2+s.size*.53,w/loops/bulbs*.35,h*.07);
    const drop = (u: number) => Math.sin(Math.PI*u)*Math.min(h*.23,w/loops*.23);
    const palette = [s.color,"#ff476e","#74efff","#ffe587","#7dffac"];
    c.save();
    for (let j=0;j<loops;j++) {
      c.globalAlpha = s.opacity/100;
      c.strokeStyle = "#16212c";
      c.lineWidth = 3;
      c.beginPath();
      for(let k=0;k<=60;k++) c.lineTo(w*(j+k/60)/loops,drop(k/60));
      c.stroke();
      for(let i=0;i<bulbs;i++) {
        const u = (i+.5)/bulbs, a = w*(j+u)/loops, b = drop(u);
        const phase = i+j*bulbs+s.seed;
        const color = palette[phase%palette.length];
        const near = lit*Math.exp(-Math.hypot(x*w-a,y*h-b-2*r)/(6*r));
        c.save();
        c.translate(a,b);
        c.rotate(.14*Math.sin(t+phase*.4)+near*.42);
        c.fillStyle = "#243641";
        c.fillRect(-r*.55,-2,r*1.1,r*1.2);
        c.translate(0,r*2);
        c.globalAlpha *= Math.min(1,.68+.26*Math.sin(phase+t*1.6)+near);
        const halo = c.createRadialGradient(0,0,0,0,0,6*r);
        halo.addColorStop(0,color);
        halo.addColorStop(.25,color+"80");
        halo.addColorStop(1,color+"00");
        c.fillStyle = halo;
        c.fillRect(-6*r,-6*r,12*r,12*r);
        const bulb = c.createRadialGradient(-r*.25,-r*.3,0,0,0,r*1.35);
        bulb.addColorStop(0,"#ffffff");
        bulb.addColorStop(.55,color);
        bulb.addColorStop(1,"#ffffff");
        c.fillStyle = bulb;
        c.beginPath();
        c.ellipse(0,0,r,r*1.35,0,0,7);
        c.fill();
        c.restore();
      }
    }
    c.restore();
  };
  draw.pointer = (a,b) => { x=a; y=b; lit=1; };
  return draw;
}
