import type { Draw } from "./runtime.ts";

export function loveBirds(): Draw {
  const heart = new Path2D("M0 10 C-24 -6 -6 -15 0 -5 C6 -15 24 -6 0 10");
  const wing = new Path2D("M-9 -18 Q-41 -17 -61 21 Q-43 22 -34 17 Q-37 26 -20 19 C8 18 16 -13 -9 -18");
  const branch = new Path2D("M-180 48 Q0 76 180 42 Q34 87 -180 48");
  let time = 0, age = 3;
  const draw: Draw = (c,w,h,dt,s) => {
    const step = dt*s.speed/25;
    time += step;
    age += step;
    const kiss = Math.sin(Math.PI*Math.min(1,age/1.6))**2;
    const small = c.canvas?.parentElement?.style.position === "fixed";
    const r = Math.min(w/390,h/275,(small?.34:1.23)*(.4+s.size/40));
    const oval = (x:number,y:number,a:number,b:number,color:string) => {
      c.fillStyle=color; c.beginPath(); c.ellipse(x,y,a,b,0,0,7); c.fill();
    };
    c.save();
    c.globalAlpha=s.opacity/100;
    c.translate(small?w-198*r:w/2,small?h-96*r:h*.55);
    c.scale(r,r);
    c.rotate(.023*Math.sin(time*2));
    c.fillStyle="#663249"; c.fill(branch);
    for(const side of [-1,1]){
      c.save(); c.scale(side,1);
      for(let i=0;i<4;i++){
        c.save(); c.translate(-164+i*10,50+i);
        c.rotate(i*1.74+.1*Math.sin(time*3));
        oval(0,-13,8,20,i%2?"#77cc99":"#308b81"); c.restore();
      }
      for(let i=0;i<5;i++){
        c.save(); c.translate(-135,44); c.rotate(i*1.257);
        oval(0,-10,7,10,"#ffe0d6"); c.restore();
      }
      oval(-135,44,6,6,"#ffb53e");
      const color = side>0?s.color:"#43b9c8";
      c.translate(-79+19*kiss,0);
      for(const x of [-10,10]) oval(x,53,6,10,"#ffb34e");
      c.rotate(.2*kiss+.046*Math.sin(time*3+side));
      c.save(); c.rotate(-.63);
      for(let i=0;i<3;i++) oval(-78,4+i*9,41,8,i===1?"#ffdc92":color);
      c.restore();
      oval(0,0,53,56,color); oval(15,20,36,33,"#fff3d9");
      oval(12,-27,42,39,color);
      oval(2,-66,7,12,color); oval(-9,-63,7,10,color);
      c.fillStyle="#ffc149"; c.beginPath(); c.moveTo(50,-32); c.lineTo(66,-25); c.lineTo(50,-18); c.fill();
      oval(18,-12,11,6,"#ff99a1");
      const blink = kiss>.75 || Math.cos(time*2+side)>.997;
      oval(29,-32,6,blink?1.5:8,"#39233a");
      if(!blink) oval(31,-35,2,2,"white");
      c.translate(-13,4); c.rotate(.18*Math.sin(time*4)+kiss*.67);
      c.fillStyle=color; c.fill(wing); c.fillStyle="#4414463b"; c.fill(wing);
      for(let i=0;i<3;i++) oval(-35+i*11,6-i*4,5,2,"#ffffff80");
      c.restore();
    }
    for(let i=0;i<s.density;i++){
      const p = age<2 ? Math.min(1,age*(.5+.02*(i%9))) : (time*.23+i*.618)%1;
      c.save();
      c.translate(Math.sin(i*23+s.seed+p)*160*p,-31-100*p);
      const k = Math.sin(Math.PI*p)*(.34+i%3*.23);
      c.scale(k,k); c.fillStyle=i%2?"#ff6281":"#ffe0ac"; c.fill(heart); c.restore();
    }
    c.restore();
  };
  draw.burst=()=>{age=0;};
  return draw;
}
