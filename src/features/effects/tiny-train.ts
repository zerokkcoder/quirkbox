import type { Draw } from "./runtime.ts";

export function tinyTrain(): Draw {
  let t=0, travel=0, boost=0, steam=0;
  const draw: Draw=(c,w,h,dt,s)=>{
    const step=dt*s.speed/28;
    t+=step;
    const decay=Math.exp(-step*1.5);
    travel+=step*54+boost*80*(1-decay);
    boost*=decay;
    steam+=(boost-steam)*(1-Math.exp(-step*9));
    const k=Math.min(w/320,h/180,.36+s.size/19);
    const cars=Math.min(Math.ceil(s.density/25),Math.max(1,Math.floor(w/(85*k))-1));
    const pitch=96, span=w/k+pitch*cars+140;
    const x=(travel+span/2)%span-68;
    const ink="#223047";
    function rect(a:number,b:number,width:number,height:number,color:string) {
      c.fillStyle=color; c.fillRect(a,b,width,height);
    }
    function circle(a:number,b:number,r:number,color:string) {
      c.beginPath(); c.ellipse(a,b,r,r,0,0,7); c.fillStyle=color; c.fill();
    }
    function wheel(a:number,r:number) {
      c.save(); c.translate(a,-r); c.rotate(travel/r);
      circle(0,0,r,ink); circle(0,0,r-3,"#cb6948");
      for(let i=0;i<4;i++) {
        c.rotate(Math.PI/4);
        rect(-1,-r+3,2,2*r-6,"#ffca75");
      }
      circle(0,0,3,ink); c.restore();
    }
    c.save();
    c.globalAlpha=s.opacity/100;
    c.translate(0,h-10*k); c.scale(k,k);
    for(let a=0;a<w/k;a+=18) rect(a,2,12,7,"#75443c");
    rect(0,0,w/k,4,ink); rect(0,0,w/k,1,"#ded4bf");
    c.translate(x,0);
    for(let i=1;i<=cars;i++){
      const a=-i*pitch;
      rect(a+34,-19,27,5,ink);
      rect(a-42,-55,84,41,s.color);
      rect(a-42,-28,84,5,"#ffbf50");
      rect(a-45,-59,90,7,ink);
      for(let j=0;j<4;j++) {
        rect(a-37+j*20,-48,14,16,ink);
        rect(a-35+j*20,-46,10,12,(s.seed+j+i)%3?"#ffeba9":"#9cc7d4");
      }
      wheel(a-26,10); wheel(a+26,10);
    }
    for(let i=0;i<12;i++) {
      const p=(t*.65+i/12)%1;
      const r=(4+12*p)*(1+steam*.45);
      c.globalAlpha=s.opacity/100*(1-p)*.87;
      circle(29-p*(97+steam*45)+Math.sin(i+s.seed)*5,-62-64*p+4*Math.sin(i*3+t),r,"#fff9eb");
    }
    c.globalAlpha=s.opacity/100;
    rect(-47,-68,41,46,s.color); rect(-52,-73,51,7,ink);
    rect(-40,-61,24,19,ink); rect(-37,-58,18,13,"#ffde93");
    rect(-29,-60,3,17,ink);
    rect(-8,-47,56,29,ink);
    rect(21,-60,14,15,ink); rect(18,-64,20,6,s.color);
    rect(3,-47,5,25,"#ffc957"); rect(38,-47,5,25,"#ffc957");
    rect(-50,-24,105,8,s.color); rect(-50,-24,105,2,"#ffe5a3");
    circle(49,-37,6,"#ffad3f"); circle(50,-37,4,"#fff7c5");
    wheel(39,10); wheel(-30,16); wheel(5,16);
    c.translate(7*Math.cos(travel/16),7*Math.sin(travel/16));
    rect(-30,-18,35,4,"#ccdae4");
    circle(-30,-16,3,"white"); circle(5,-16,3,"white");
    c.restore();
  };
  draw.burst=()=>{ boost=1; };
  return draw;
}
