import type { Draw } from "./runtime.ts";
import { particles } from "./particles.ts";

export function moonExplorer(): Draw {
  let t=0, jump=-3, seed=-1;
  let dust: ReturnType<typeof particles>=[];
  const draw: Draw=(c,w,h,dt,s)=>{
    if(seed!==s.seed) dust=particles(seed=s.seed);
    t+=dt*s.speed/30;
    const k=Math.min(w/260,h/223,.36+s.size/18);
    const travel=t*57, age=t-jump;
    const p=Math.min(1,age/1.32), lift=4*p*(1-p);
    const ink="#192039";
    function ground(x:number) {
      const a=x+travel+s.seed;
      return 9*Math.sin(a*.018)+3*Math.sin(a*.049)+1.5*Math.cos(a*.089);
    }
    function oval(x:number,y:number,r:number,d:number,color:string) {
      c.fillStyle=color; c.beginPath(); c.ellipse(x,y,r,d,0,0,7); c.fill();
    }
    function rect(x:number,y:number,width:number,height:number,color:string) {
      c.fillStyle=color; c.fillRect(x,y,width,height);
    }
    c.save();
    c.globalAlpha=s.opacity/100;
    c.translate(w/2,h-43*k); c.scale(k,k);
    const half=w/(2*k);
    c.beginPath(); c.moveTo(-half,45);
    for(let x=-half;x<=half+4;x+=4) c.lineTo(x,ground(x));
    c.lineTo(half+4,45);
    c.fillStyle="#80849e"; c.fill(); c.strokeStyle="#d6daed"; c.lineWidth=2; c.stroke();
    for(let x=-half+52-travel%52;x<half+14;x+=52) {
      const y=ground(x)+17+5*Math.sin((x+travel)*.031);
      oval(x,y,13,4,"#c6c6d9"); oval(x,y-1,13,3.5,"#545a78");
    }
    const back=ground(-49), front=ground(49);
    const pitch=Math.atan((front-back)/98)*(1-lift)-.24*lift*(1-p*2);
    const center=Math.min((front+back)/2,ground(0)+3);
    const body=center-42-66*lift;
    oval(0,ground(0)+5,64-19*lift,5,"#363a5f77");
    for(const a of [-49,0,49]) {
      const y=(ground(a)-14)*(1-lift)+(center-11+a*Math.sin(pitch))*lift-66*lift;
      c.lineWidth=5; c.strokeStyle="#e1e5f2";
      c.beginPath(); c.moveTo(a*.52,body+Math.sin(pitch)*a*.52); c.lineTo(a,y); c.stroke();
      c.save(); c.translate(a,y); c.rotate(travel/14);
      oval(0,0,14,14,ink);
      for(let i=0;i<8;i++) { c.rotate(Math.PI/4); rect(-2,-13,4,6,"#656c83"); }
      oval(0,0,6,6,"#d7e3f7"); oval(0,0,3,3,ink); c.restore();
    }
    c.save();
    c.translate(0,body); c.rotate(pitch);
    rect(-53,-14,105,24,ink); rect(-50,-13,99,18,"#e7edf4");
    rect(-51,-13,38,18,s.color);
    for(let i=0;i<4;i++) rect(-6+i*6,-10,3,11,"#73819a");
    rect(27,-11,20,11,"#354161"); oval(41,-6,3,3,"#9aeeff");
    rect(23,-44,6,31,"#c4cce5"); rect(13,-51,31,17,ink);
    rect(15,-50,27,13,s.color);
    for(const a of [23,35]) { oval(a,-44,5,5,ink); oval(a+1,-45,2,2,"#b7f3ff"); }
    rect(-34,-41,3,28,"#edf1ff");
    oval(-33,-42,4,4,s.color);
    c.save(); c.translate(-31,-28); c.rotate(-.24);
    rect(-31,-4,58,10,"#eff8ff");
    for(let i=0;i<6;i++) rect(-30+i*9.5,-3,8,8,"#3d5bad");
    c.restore(); c.restore();
    const land=age-1.32;
    if(land>=0 && land<.8) {
      c.globalAlpha*=1-land/.8;
      for(let i=0;i<s.density;i++) {
        const f=dust[i], x=(f.x-.5)*(110+land*140)-land*57;
        oval(x,ground(x)-4*land*(.8-land)*(20+55*f.y),3*f.depth,2*f.depth,"#e3e3ed");
      }
    }
    c.restore();
  };
  draw.burst=()=>{ if(t-jump>=1.32) jump=t; };
  return draw;
}
