import type { Draw } from "./runtime.ts";
import { particles } from "./particles.ts";

export function santaSleigh(): Draw {
  const sled=new Path2D("M-129 -18 Q-95 0 -34 -5 L-19 -17 Q-14 21 -52 23 L-105 23 Q-126 18 -129 -18");
  const hat=new Path2D("M-104 -39 C-98 -71 -59 -68 -53 -38 L-89 -39 Q-95 -51 -104 -39");
  const antlers=new Path2D("M88 -28 L80 -43 L68 -49 L64 -58 M80 -43 L79 -57 M91 -28 L92 -45 L87 -56 M92 -45 L100 -53");
  const star=new Path2D("M0 -1 L.22 -.22 L1 0 L.22 .22 L0 1 L-.22 .22 L-1 0 L-.22 -.22Z");
  let t=0, seed=-1, originX=.4, originY=.4;
  let trail: ReturnType<typeof particles>=[];
  const gifts: { x:number; y:number; fromX:number; fromY:number; start:number }[]=[];
  const draw: Draw=(c,w,h,dt,s)=>{
    if(seed!==s.seed) trail=particles(seed=s.seed);
    t+=dt*s.speed/28;
    const k=Math.min(w/320,h/210,.36+s.size/18);
    const span=w+300*k;
    const x=(span*(.5+t/12))%span-150*k;
    const y=h*(.42+.11*Math.sin(t*1.5));
    originX=Math.max(0,Math.min(1,(x-81*k)/w));
    originY=(y-7*k)/h;
    function oval(a:number,b:number,r:number,d:number,color:string) {
      c.beginPath(); c.ellipse(a,b,r,d,0,0,7); c.fillStyle=color; c.fill();
    }
    function glint(a:number,b:number,r:number,color:string) {
      c.save(); c.translate(a,b); c.scale(r,r); c.fillStyle=color; c.fill(star); c.restore();
    }
    function box(color:string) {
      c.fillStyle=color; c.fillRect(-12,-10,24,21);
      c.fillStyle="#ffe68c"; c.fillRect(-2,-10,4,21); c.fillRect(-13,-10,26,4);
      oval(-4,-12,5,3,"#ffcd43"); oval(4,-12,5,3,"#ffcd43");
    }
    c.save();
    c.globalAlpha=s.opacity/100;
    for(let i=0;i<s.density;i++) {
      const f=trail[i], a=(f.x+t*.72)%1;
      const px=x-(108+175*a)*k;
      glint(px< -150*k?px+span:px,y+k*(19+Math.sin(a*6+t)*9+(f.y-.5)*58*a),k*(1-a)*8*f.depth,i%3?"#ffe28c":s.color);
    }
    c.save();
    c.translate(x,y); c.scale(k,k); c.rotate(.065*Math.cos(t*1.5));
    const stride=t*7, bob=4*Math.sin(stride);
    c.strokeStyle="#ffd676"; c.lineWidth=2;
    c.beginPath(); c.moveTo(-54,-14); c.quadraticCurveTo(10,25,84,-10+bob); c.stroke();
    c.save(); c.translate(0,bob);
    c.strokeStyle="#603526"; c.lineWidth=3; c.lineCap="round"; c.stroke(antlers);
    for(const side of [-1,1]) for(const far of [0,1]) {
      c.save(); c.translate(61+side*19+far*6,7);
      c.rotate(side*.4+.72*Math.cos(stride+far*2.5+side*.6));
      c.strokeStyle=far?"#784433":"#c4773e"; c.lineWidth=5;
      c.beginPath(); c.moveTo(0,0); c.lineTo(2,12); c.lineTo(-6,24); c.stroke();
      oval(-6,24,4,3,"#402336"); c.restore();
    }
    oval(33,-6,9,5,"#fff2cc");
    oval(60,0,28,15,"#b76834");
    oval(81,-10,11,19,"#cb8142");
    oval(80,-26,10,5,"#ab552c");
    oval(97,-22,17,13,"#e99d52");
    oval(110,-18,12,7,"#ffdc9d");
    oval(100,-24,3,3,"#251931");
    oval(121,-21,5,4,"#f03248");
    oval(83,-9,11,3,"#268972"); oval(90,-5,3,3,"#ffdc58");
    c.restore();
    c.save(); c.translate(-110,-18); c.rotate(-.24); box("#30ad7c"); c.restore();
    oval(-76,-10,23,25,s.color);
    oval(-72,-28,18,17,"#ffd19d");
    oval(-75,-19,18,15,"#fff9e9"); oval(-60,-23,7,4,"#fb9976");
    oval(-63,-31,2,2,"#291b30");
    c.fillStyle=s.color; c.fill(hat);
    oval(-103,-39,6,6,"white"); oval(-73,-39,21,5,"white");
    c.save(); c.translate(-57,-13); c.rotate(.66+.45*Math.sin(t*5));
    oval(0,-10,6,13,s.color); oval(0,-21,7,4,"white"); oval(0,-27,6,6,"#286558"); c.restore();
    c.fillStyle=s.color; c.fill(sled);
    c.lineWidth=3; c.strokeStyle="#ffd579"; c.stroke(sled);
    c.beginPath(); c.moveTo(-121,31); c.lineTo(-38,31); c.quadraticCurveTo(-7,31,-11,15);
    c.moveTo(-98,23); c.lineTo(-98,31); c.moveTo(-48,23); c.lineTo(-48,31); c.stroke();
    glint(-77,9,10,"#ffef9a");
    c.restore();
    while(gifts.length && t-gifts[0].start>1.3) gifts.shift();
    for(const g of gifts) {
      const age=t-g.start, p=Math.min(1,age/.88);
      const endX=Math.max(15*k,Math.min(w-15*k,g.x*w));
      const endY=Math.max(20*k,Math.min(h-15*k,g.y*h));
      c.save();
      c.translate(g.fromX*w*(1-p)+endX*p,g.fromY*h*(1-p)+endY*p-4*p*(1-p)*Math.min(h*.17,endY*.6));
      c.scale(k,k);
      if(age<.88) {
        c.rotate(p*Math.PI*2); box(s.color);
      } else {
        const a=(age-.88)/.42;
        for(let i=0;i<10;i++) glint(Math.cos(i*Math.PI/5)*46*a,Math.sin(i*Math.PI/5)*46*a,8*(1-a),"#ffdb61");
      }
      c.restore();
    }
    c.restore();
  };
  draw.burst=(x,y)=>{
    if(gifts.length>=8) gifts.shift();
    gifts.push({x,y,fromX:originX,fromY:originY,start:t});
  };
  return draw;
}
