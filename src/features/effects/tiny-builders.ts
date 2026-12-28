import type { Draw } from "./runtime.ts";

export function tinyBuilders(): Draw {
  let t=0, start=-4, floors=2, limit=5, carrying=false;
  const draw: Draw=(c,w,h,dt,s)=>{
    t+=dt*s.speed/30;
    limit=3+Math.ceil(s.density/40);
    floors=Math.min(floors,limit);
    const age=t-start;
    if(age>=1.26 && carrying) {
      floors=Math.min(limit,floors+1);
      carrying=false;
    }
    const full=floors===limit;
    const k=Math.min(w/335,h/243,.35+s.size/21);
    function ease(a:number,d:number) {
      const p=Math.max(0,Math.min(1,(age-a)/d));
      return p*p*(3-2*p);
    }
    const carriage=-38+105*(ease(0,.66)-ease(1.75,.66));
    const base=-126+(126-21*(carrying?floors:floors-1))*(ease(.66,.6)-ease(1.26,.49));
    const ink="#26334b", yellow="#ffc041";
    function rect(x:number,y:number,width:number,height:number,color:string) {
      c.fillStyle=color; c.fillRect(x,y,width,height);
    }
    function circle(x:number,y:number,r:number,color:string) {
      c.beginPath(); c.ellipse(x,y,r,r,0,0,7); c.fillStyle=color; c.fill();
    }
    function floor(x:number,y:number,j:number) {
      rect(x-43,y-20,86,20,s.color);
      rect(x+32,y-20,11,20,"#41233744");
      rect(x-46,y-21,92,3,ink);
      for(let i=0;i<5;i++) {
        const a=x-39+i*14;
        rect(a,y-16,11,13,ink);
        rect(a+2,y-14,7,9,full || (i+j+s.seed)%4===0?"#fff099":"#98cee3");
      }
    }
    c.save();
    c.globalAlpha=s.opacity/100;
    c.translate(w/2,h-12*k); c.scale(k,k);
    rect(-152,0,304,8,ink);
    rect(-117,-213,6,213,yellow); rect(-93,-213,6,213,yellow);
    c.lineWidth=3; c.strokeStyle="#dd772b";
    c.beginPath(); c.moveTo(-114,0);
    for(let i=1;i<=12;i++) c.lineTo(i%2?-90:-114,-17*i);
    c.stroke();
    c.strokeStyle=ink; c.lineWidth=2;
    c.beginPath(); c.moveTo(-145,-183); c.lineTo(-101,-220); c.lineTo(128,-183); c.stroke();
    rect(-150,-187,289,12,yellow);
    for(let i=-145;i<129;i+=15) rect(i,-184,9,6,"#e4932f");
    rect(-150,-175,28,26,ink);
    rect(-110,-174,35,26,yellow); rect(-105,-171,26,15,ink); rect(-102,-169,19,10,"#a7dcf2");
    circle(-101,-220,4,Math.sin(t*5)>0?"#ff5555":"#fff5c0");
    rect(-123,-8,41,8,ink);
    for(let j=0;j<floors;j++) floor(67,-21*j,j);
    if(full) {
      rect(62,-21*floors-29,3,29,ink);
      c.fillStyle="#ed4652"; c.beginPath(); c.moveTo(65,-21*floors-29);
      c.lineTo(88,-21*floors-23+3*Math.sin(t*5)); c.lineTo(65,-21*floors-16); c.fill();
    }
    rect(carriage-10,-183,20,13,ink);
    const hook=base-34;
    rect(carriage-1,-170,2,Math.max(1,hook+170),ink);
    circle(carriage,hook,5,yellow);
    if(carrying || (age>=2.41 && !full)) {
      c.beginPath(); c.moveTo(carriage-32,base-21); c.lineTo(carriage,hook); c.lineTo(carriage+32,base-21); c.stroke();
      floor(carriage,base,floors);
    }
    for(const side of [-1,1]) {
      c.save(); c.translate(side<0?-56:131,0); c.scale(-side,1);
      rect(-7,-13,5,13,ink); rect(2,-13,5,13,ink);
      rect(-8,-26,16,16,"#ed5d32"); rect(-8,-17,16,3,"#ffef91");
      circle(0,-32,9,"#f4b580");
      circle(-1,-38,10,yellow); rect(-12,-37,26,3,"#e68b20");
      circle(4,-31,1.5,ink);
      rect(-5,-46,3,9,"#ffe084");
      rect(-7,-3,6,3,ink); rect(2,-3,6,3,ink);
      c.translate(6,-22); c.rotate(-.7+.47*Math.sin(t*4+side));
      rect(0,-3,13,6,yellow); circle(13,0,3,"#f4b580");
      c.restore();
    }
    c.restore();
  };
  draw.burst=()=>{
    if(t-start<2.41) return;
    if(floors===limit) floors=0;
    carrying=true;
    start=t;
  };
  return draw;
}
