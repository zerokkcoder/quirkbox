import type { Draw } from "./runtime.ts";

export function clawMachine(): Draw {
  let t=0, start=-5, pick=.5, from=0;
  const rest=()=>16+83*Math.sin(t*1.5);
  const draw: Draw=(c,w,h,dt,s)=>{
    t+=dt*s.speed/30;
    const k=Math.min(w/336,h/248,.38+s.size/24);
    const n=Math.min(5,2+Math.ceil(s.density/30)), pitch=210/n;
    const column=Math.max(0,Math.min(n-1,Math.floor(((pick-.5)*w/k+74)/pitch)));
    const target=-74+pitch*(column+.5);
    const age=t-start;
    const ease=(a:number,d:number)=>{
      const p=Math.max(0,Math.min(1,(age-a)/d));
      return p*p*(3-2*p);
    };
    const x=from+(target-from)*ease(0,.44)+(-110-target)*ease(1.7,.59)+(rest()+110)*ease(2.6,.5);
    const y=-116+72*(ease(.44,.54)-ease(1.16,.54));
    const grip=ease(.98,.18)-ease(2.29,.18);
    const ink="#302047";
    function oval(a:number,b:number,r:number,d:number,color:string) {
      c.beginPath(); c.ellipse(a,b,r,d,0,0,7); c.fillStyle=color; c.fill();
    }
    function panel(a:number,b:number,width:number,height:number,r:number,color:string) {
      c.beginPath(); c.roundRect(a,b,width,height,r); c.fillStyle=color; c.fill();
    }
    function bear(i:number,a:number,b:number,scale:number) {
      const fur=["#f5a767","#95defa","#f897b6","#ad97ed","#91d9ad"][(i+s.seed)%5];
      c.save(); c.translate(a,b); c.scale(scale,scale);
      oval(0,4,14,13,fur);
      oval(0,6,8,8,"#fff0cc");
      for(const side of [-1,1]) {
        oval(side*11,-16,6,6,fur); oval(side*11,-16,3,3,"#b45e73");
        oval(side*10,13,6,5,fur); oval(side*13,2,5,6,fur);
      }
      oval(0,-7,15,13,fur);
      oval(0,-3,7,5,"#fff1d6"); oval(0,-5,3,2,ink);
      for(const side of [-1,1]) oval(side*7,-9,2,2.5,ink);
      c.restore();
    }
    c.save();
    c.globalAlpha=s.opacity/100;
    c.translate(w/2,h-5*k); c.scale(k,k);
    panel(-156,-234,312,234,19,ink);
    panel(-152,-230,304,226,16,s.color);
    panel(-142,-190,284,175,10,ink);
    panel(-137,-186,274,164,8,"#50447e");
    for(let j=-6;j<=6;j++) {
      oval(j*22,-210,7,7,ink);
      oval(j*22,-210,5,5,(j+Math.floor(t*4))%3?"#fff1a0":"white");
    }
    for(let i=0;i<10;i++) {
      const a=114*Math.sin(i*13+s.seed), b=-138+31*Math.sin(i*23);
      const r=2+Math.sin(t*3+i);
      panel(a-r,b-1,2*r,2,1,"#b3affb88");
      panel(a-1,b-r,2,2*r,1,"#b3affb88");
    }
    panel(-136,-180,272,6,3,"#a3d5ef");
    for(let i=0;i<n;i++) {
      const a=-74+pitch*(i+.5);
      if(i!==column || age<1.16 || age>=2.72) {
        const rise=i===column && age>=2.72?1-ease(2.72,.32):0;
        bear(i,a,-55+29*rise,1-.5*rise);
      } else {
        const fall=Math.min(1,Math.max(0,(age-2.38)/.34));
        bear(i,age<2.38?x:-110,y-11+110*fall*fall,1-.5*fall);
      }
    }
    panel(-137,-38,274,21,4,"#8f6cbe");
    panel(-137,-38,274,4,2,"#d7c5ff");
    panel(-135,-54,50,37,6,ink);
    panel(-137,-55,54,7,3,"#ffdd73");
    panel(-126,-41,32,14,6,"#161332");
    panel(-16+x,-185,32,16,5,s.color);
    panel(x-2,-170,4,y+146,2,"#cbefff");
    c.translate(x,y-33);
    for(const side of [-1,1]) {
      c.save(); c.scale(side,1);
      c.lineJoin="round"; c.lineCap="round";
      c.beginPath(); c.moveTo(0,0); c.lineTo(24-grip*6,13); c.lineTo(26-grip*9,30); c.lineTo(19-grip*10,37);
      c.strokeStyle=ink; c.lineWidth=8; c.stroke();
      c.strokeStyle="#e0edff"; c.lineWidth=4; c.stroke();
      c.restore();
    }
    oval(0,0,9,9,ink); oval(0,0,6,6,"#ffd457");
    c.restore();
  };
  draw.burst=a=>{
    if(t-start<3.1) return;
    from=rest();
    pick=a; start=t;
  };
  return draw;
}
