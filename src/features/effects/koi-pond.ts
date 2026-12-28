import type { Draw } from "./runtime";

export function koiPond(): Draw {
  let t = 0, x = .5, y = .5, ripple = 10;
  const draw: Draw = (c,w,h,dt,s) => {
    t += dt*s.speed/34;
    ripple += dt;
    const pull = Math.min(1,ripple*1.5)*Math.exp(-ripple*.64);
    const oval = (a:number,b:number,rx:number,ry:number,color:string,angle=0) => {
      c.beginPath();
      c.ellipse(a,b,rx,ry,angle,0,Math.PI*2);
      c.fillStyle=color;
      c.fill();
    };
    c.save();
    const count = Math.ceil(s.density/13);
    for (let i=0;i<count;i++) {
      const phase = i*2*Math.PI/count+s.seed*.13;
      const a = phase+t*(.24+i*.018);
      const u = .5+.35*Math.cos(a), v = .5+.32*Math.sin(a*2-phase*.65);
      const dx = -.35*Math.sin(a), dy = .64*Math.cos(a*2-phase*.65);
      const beat = t*5+phase;
      const scale = Math.min(s.size/21+.15,w/300,h/175)*(.87+.13*Math.cos(phase));
      c.save();
      c.translate(w*(u+(x-u)*pull),h*(v+(y-v)*pull));
      c.rotate(Math.atan2(h*(dy+pull*4*(y-v)),w*(dx+pull*4*(x-u))));
      c.scale(scale,scale);
      c.globalAlpha = s.opacity/100;
      oval(-7,10,52,14,"#00182140");
      const tail = Math.sin(beat)*14;
      for (const side of [-1,1]) {
        oval(7,side*15,16,6,"#fff2dbac",side*(-.67+.25*Math.sin(beat)));
        oval(-26,side*8,10,4,"#fff4dcab",-side*.65);
        oval(-50,tail+side*5,17,5,"#ffeed2ce",-tail*.035-side*.42);
      }
      const skin = c.createLinearGradient(0,-14,0,14);
      skin.addColorStop(0,"#b9c9be");
      skin.addColorStop(.42,"#fffef2");
      skin.addColorStop(1,"#dfbf98");
      c.beginPath();
      c.moveTo(-46,tail);
      c.bezierCurveTo(-16,-8,-13,-16,17,-13);
      c.bezierCurveTo(43,-11,43,11,17,13);
      c.bezierCurveTo(-12,16,-16,8,-46,tail);
      c.fillStyle=skin;
      c.fill();
      c.save();
      c.clip();
      const ink = i%3===1 ? "#ffab21" : s.color;
      oval(20,-3,10,11,ink);
      oval(9,7,8,7,ink);
      oval(-9,-6,12,8,ink,.42);
      oval(-22,4,7,6,i%2 ? "#323443" : ink);
      oval(0,-3,14,2,"#ffffff66");
      c.restore();
      for(const side of [-1,1]) {
        oval(26,side*10,2.6,2.2,"#272431");
        oval(27,side*10,.9,.9,"white");
      }
      c.restore();
    }
    if (ripple<2) {
      c.strokeStyle="#d9ffff";
      c.globalAlpha=(1-ripple/2)*s.opacity/150;
      for (const radius of [ripple*80,ripple*65]) {
        c.beginPath();
        c.ellipse(x*w,y*h,radius,radius*.75,0,0,7);
        c.stroke();
      }
    }
    c.restore();
  };
  draw.burst = (a,b) => { x=a; y=b; ripple=0; };
  return draw;
}
