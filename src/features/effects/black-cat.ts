import type { Draw } from "./runtime";

export function blackCat(): Draw {
  let t=0, x=.45, y=.36, look=0;
  const draw: Draw = (c,w,h,dt,s) => {
    t+=dt*s.speed/29;
    look+=(x-.5-look)*(1-Math.exp(-dt*9));
    const scale=Math.min(w/275,h/185,.34+s.size/22);
    const fur="#100e20";
    const oval=(a:number,b:number,rx:number,ry:number,color:string) => {
      c.fillStyle=color;
      c.beginPath();
      c.ellipse(a,b,rx,ry,0,0,7);
      c.fill();
    };
    c.save();
    c.globalAlpha=s.opacity/100;
    c.translate(w*.5,h);
    c.scale(scale,scale);
    c.lineCap="round";
    c.strokeStyle=fur;
    c.lineWidth=15;
    c.beginPath();
    c.moveTo(35,7);
    c.bezierCurveTo(119,-1,71,-78,103,-84+16*Math.cos(t));
    c.quadraticCurveTo(121,-92+17*Math.cos(t),115+9*Math.sin(t),-106+15*Math.cos(t));
    c.stroke();
    oval(0,4,56,68,fur);
    c.translate(look*28,-54+3*Math.sin(2*t+s.seed));
    c.rotate(look*.25);
    const blink = Math.min(1,Math.abs(Math.sin(t*.82+s.seed))*14+.035);
    for(const side of [-1,1]) {
      c.save();
      c.scale(side,1);
      c.beginPath();
      c.moveTo(4,-30);
      c.quadraticCurveTo(29,-65,44,-72);
      c.quadraticCurveTo(54,-45,49,-4);
      c.fillStyle=fur;
      c.fill();
      c.beginPath();
      c.moveTo(24,-36);
      c.lineTo(41,-61);
      c.lineTo(44,-17);
      c.fillStyle="#9b536b";
      c.fill();
      c.restore();
    }
    oval(0,0,55,44,fur);
    for(const side of [-1,1]) {
      const eye=side*23;
      oval(eye,-4,14,16*blink,s.color);
      oval(eye+look*13,-4+(y-.5)*9*blink,6,11*blink,fur);
      oval(eye+look*13+2,-4+(y-.5)*9*blink-5*blink,2,2*blink,"#fff");
      c.strokeStyle="#e4d5e6";
      c.lineWidth=.95;
      const n=Math.ceil(s.density/23);
      for(let j=0;j<n;j++) {
        c.beginPath();
        c.moveTo(side*34,13+j*3);
        c.quadraticCurveTo(side*61,7+j*6,side*76,5+j*10);
        c.stroke();
      }
    }
    oval(0,11,5,3,"#ffa8ae");
    c.restore();
  };
  draw.pointer=(a,b)=>{x=a;y=b;};
  return draw;
}
