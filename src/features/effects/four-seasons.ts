import type { Draw } from "./runtime.ts";
import { particles } from "./particles.ts";

export function fourSeasons(): Draw {
  const palettes=[
    ["#db5380","#ff94af","#ffcee0","#fff0ed"],
    ["#127c68","#42b866","#99da59","#ddf494"],
    ["#b4322c","#ef6129","#ffac29","#ffe485"],
    ["#7caedc","#bcdff9","#eefaff","#ffffff"]
  ];
  let t=0, season=0, seed=-1;
  let leaves: ReturnType<typeof particles>=[];
  const draw: Draw=(c,w,h,dt,s)=>{
    if(seed!==s.seed) leaves=particles(seed=s.seed);
    const step=dt*s.speed/24;
    t+=step; season=(season+step/6)%4;
    const index=Math.floor(season);
    const hosted=c.canvas?.parentElement?.style.position==="fixed";
    const k=Math.min(w/330,h/281,hosted ? .34+s.size*.011 : .62+s.size*.045);
    c.save();
    c.globalAlpha=s.opacity/100;
    c.translate(hosted?161*k+4:w/2,hosted?h-18*k:h*.89);
    c.scale(k,k);
    c.fillStyle="#24304b44"; c.beginPath(); c.ellipse(0,0,107,9,0,0,7); c.fill();
    c.lineCap="round";
    function branch(x:number,y:number,a:number,len:number,depth:number,id:number){
      const p=leaves[id%leaves.length];
      const angle=a+Math.sin(t*1.65+p.phase)*.032;
      const u=x+Math.sin(angle)*len, v=y-Math.cos(angle)*len;
      c.strokeStyle=s.color; c.lineWidth=1+depth*depth*.92;
      c.beginPath(); c.moveTo(x,y); c.quadraticCurveTo(x-3,y-len*.3,u,v); c.stroke();
      if(depth>0){
        for(let side=-1;side<=1;side++){
          branch(u,v,angle*.77+side*(.57+p.x*.27),len*(.69+p.y*.105),depth-1,id*3+side+2);
        }
        return;
      }
      const next=season-index>.72+p.y*.26;
      const phase=(index+Number(next))%4;
      const colors=palettes[phase];
      const size=phase===3 ? 5 : 14;
      for(let j=0;j<6;j++){
        const f=leaves[(id+j*19)%leaves.length];
        const r=size*(j<2 ? .93 : .24+.53*f.depth);
        c.fillStyle=colors[j<2 ? j : 2+j%2];
        c.beginPath();
        c.ellipse(u+(f.x-.5)*30,v+(f.y-.88)*size*2,r,r*(phase===0 ? .8 : .56),f.phase,0,7);
        c.fill();
      }
    }
    branch(0,0,-.04,62,4,1);
    const colors=palettes[index];
    for(let i=0;i<s.density;i++){
      const f=leaves[i], q=(f.y+t*(.13+.12*f.depth))%1;
      const x=(f.x-.5)*297+16*Math.sin(t+f.phase);
      const y=220*q-209, r=1.2+f.depth*3;
      c.globalAlpha=s.opacity/100*Math.sin(q*Math.PI);
      c.fillStyle=colors[1+i%3];
      c.beginPath(); c.ellipse(x,y,r,index===3?r:r*.52,f.phase+2*t,0,7); c.fill();
    }
    c.restore();
  };
  draw.burst=()=>{ season=(Math.floor(season)+1)%4; };
  return draw;
}
