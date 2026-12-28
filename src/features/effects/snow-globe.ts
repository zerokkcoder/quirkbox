import type { Draw } from "./runtime.ts";
import { particles } from "./particles.ts";

export function snowGlobe(): Draw {
  const pine=new Path2D("M0 -1L.28 -.44L.16 -.46L.37 -.08L.2 -.12L.48 .34L-.48 .34L-.2 -.12L-.37 -.08L-.16 -.46L-.28 -.44Z");
  const roof=new Path2D("M-.46 .05L-.13 -.31L.26 .05L.23 .1L-.13 -.2L-.44 .11Z");
  let t=0, gust=0, spin=0, seed=-1;
  let flakes: ReturnType<typeof particles>=[];
  const draw: Draw=(c,w,h,dt,s)=>{
    if(seed!==s.seed) flakes=particles(seed=s.seed);
    const step=dt*s.speed/24;
    t+=step;
    const decay=Math.exp(-step*1.9);
    spin+=gust*(1-decay)*5;
    gust*=decay;
    const hosted=c.canvas?.parentElement?.style.position==="fixed";
    const r=Math.min(w*.41,h*.39,hosted ? 34+s.size : 40+s.size*4.3);
    c.save();
    c.globalAlpha=s.opacity/100;
    c.translate(hosted?w-r-16:w/2,hosted?h-1.3*r-14:h*.44);
    c.scale(r,r); c.rotate(gust*.12*Math.sin(t*24));
    const sky=c.createLinearGradient(0,-1,0,.66);
    sky.addColorStop(0,"#101942"); sky.addColorStop(.63,s.color); sky.addColorStop(1,"#ffd9b6");
    c.beginPath(); c.ellipse(0,0,1,1,0,0,7); c.fillStyle=sky; c.fill();
    c.save(); c.clip();
    c.fillStyle="#fff6cf"; c.beginPath(); c.ellipse(.32,-.5,.17,.17,0,0,7); c.fill();
    for(let i=0;i<12;i++){
      const p=flakes[i], size=.16+p.y*.28;
      c.save(); c.translate(-1+i*.18,.21+p.x*.22); c.scale(size,size);
      c.fillStyle=i%2?"#24527a":"#19365d"; c.fill(pine); c.restore();
    }
    c.fillStyle="#c0e6ff"; c.beginPath(); c.ellipse(0,.8,1.3,.49,-.06,0,7); c.fill();
    c.fillStyle="#863c3c"; c.fillRect(-.37,0,.51,.39); c.fillRect(.03,-.32,.09,.3);
    c.fillStyle="#bd553a"; c.beginPath(); c.moveTo(-.37,.03); c.lineTo(-.13,-.24); c.lineTo(.14,.03); c.fill();
    c.fillStyle="#fff"; c.fill(roof); c.fillRect(.02,-.34,.12,.035);
    c.fillStyle="#542d41"; c.fillRect(-.32,.14,.13,.25);
    c.fillStyle="#ffe287";
    for(let i=0;i<4;i++) c.fillRect(-.11+i%2*.093,.11+Math.floor(i/2)*.093,.072,.072);
    c.save(); c.translate(.46,.27); c.scale(.56,.56);
    c.fillStyle="#103e51"; c.fill(pine);
    c.fillStyle="#d2f8ff"; c.scale(.73,.74); c.translate(0,-.32); c.fill(pine); c.restore();
    c.fillStyle="#f5fcff"; c.beginPath(); c.ellipse(0,.91,1.23,.48,.13,0,7); c.fill();
    for(let i=0;i<s.density;i++){
      const p=flakes[i], a=p.phase+t*.84+spin;
      const y=((p.y+t*(.06+p.depth*.13))%1)*2-1;
      const x=p.x*2-1+.08*Math.sin(a);
      const k=gust*(1+p.depth);
      const size=.007+p.depth*.014;
      c.beginPath(); c.ellipse(x*Math.cos(k)-y*Math.sin(k),y*Math.cos(k)+x*Math.sin(k)-gust*.18*Math.sin(a),size,size,0,0,7); c.fill();
    }
    c.restore();
    const glass=c.createRadialGradient(0,0,.64,0,0,1);
    glass.addColorStop(0,"#ffffff00"); glass.addColorStop(.78,"#9deeff25"); glass.addColorStop(1,"#ffffffcc");
    c.fillStyle=glass; c.beginPath(); c.ellipse(0,0,1,1,0,0,7); c.fill();
    c.strokeStyle="#ffffffcf"; c.lineWidth=.042; c.lineCap="round";
    c.beginPath(); c.ellipse(0,0,.89,.89,0,3.61,4.26); c.stroke();
    const wood=c.createLinearGradient(-.78,0,.78,0);
    wood.addColorStop(0,"#562038"); wood.addColorStop(.34,"#bb6240"); wood.addColorStop(1,"#492339");
    c.fillStyle=wood; c.beginPath(); c.roundRect(-.75,.78,1.5,.41,.09); c.fill();
    c.fillStyle="#ffc576"; c.fillRect(-.73,.84,1.46,.034); c.fillRect(-.75,1.09,1.5,.04);
    for(let i=-1;i<=1;i++){ c.save(); c.translate(i*.21,.98); c.rotate(.785); c.fillRect(-.04,-.04,.08,.08); c.restore(); }
    c.restore();
  };
  draw.burst=()=>{ gust=1; };
  return draw;
}
