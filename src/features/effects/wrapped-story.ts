import type { Draw } from "./runtime.ts";
import { particles } from "./particles.ts";

export function wrappedStory(): Draw {
  let minX=0, minY=0;
  let page=0, age=1, t=0, seed=-1;
  let flecks: ReturnType<typeof particles>=[];
  const draw: Draw=(c,w,h,dt,s)=>{
    if(seed!==s.seed) flecks=particles(seed=s.seed);
    const step=dt*s.speed/25;
    t+=step; age+=step;
    if(age>=5){ page=(page+1)%4; age%=5; }
    const small=c.canvas?.parentElement?.style.position==="fixed";
    const r=Math.min(w/332,h/266,(small?.49:1.48)*(.4+s.size/40));
    minX=small?1-310*r/w:0; minY=small?1-254*r/h:0;
    c.save(); c.globalAlpha=s.opacity/100;
    c.translate(small?w-165*r:w/2,small?h-138*r:h/2); c.scale(r,r);
    function oval(x:number,y:number,a:number,b:number,color:string){
      c.beginPath(); c.ellipse(x,y,a,b,0,0,7); c.fillStyle=color; c.fill();
    }
    function card(color:string){
      c.fillStyle=color; c.beginPath(); c.roundRect(-127,-102,254,204,12); c.fill();
    }
    for(const side of [-1,1]){
      c.save(); c.rotate(side*.12); c.translate(side*9,0);
      card(side===1?s.color:"#ffe9c5"); c.restore();
    }
    c.rotate(-.18*Math.max(0,1-age*2)**3);
    c.translate(0,-16*Math.max(0,1-age*2)**3);
    card("#fff5dc");
    c.save(); c.beginPath(); c.roundRect(-119,-94,238,153,7); c.clip();
    const sky=c.createLinearGradient(0,-94,0,44);
    sky.addColorStop(0,["#fa89af","#1584df","#d44735","#10173f"][page]);
    sky.addColorStop(1,["#ffeebe","#aaffef","#ffcc65","#728bdd"][page]);
    c.fillStyle=sky; c.fillRect(-120,-95,240,155);
    oval(46,-46,26,26,"#fff7bc");
    if(page===3)oval(36,-55,22,22,"#303d79");
    for(let i=0;i<4;i++){
      const level=-5+i*18;
      c.fillStyle=[["#ae708d","#844577","#532f63","#392352"],["#43d5db","#178bbc","#066a95","#144278"],["#ce5a32","#95332b","#63233b","#421e35"],["#c0e4ff","#84b6ed","#395694","#172b60"]][page][i];
      c.beginPath(); c.moveTo(-120,60);
      for(let x=-120;x<=120;x+=4){
        const y=page===1?6*Math.sin(x*.06+i*3+t):18*Math.sin(x*.026+i*2)-Math.abs(x)*.16;
        c.lineTo(x,level+y);
      }
      c.lineTo(120,60); c.fill();
    }
    if(page===1){
      c.save(); c.translate(-38,14+5*Math.sin(t)); c.rotate(.09*Math.cos(t));
      c.fillStyle="#fff8e7"; c.beginPath(); c.moveTo(0,-59); c.lineTo(0,-5); c.lineTo(-36,-5); c.fill();
      c.fillStyle=s.color; c.beginPath(); c.moveTo(4,-51); c.lineTo(4,-5); c.lineTo(31,-5); c.fill();
      c.fillStyle="#512445"; c.beginPath(); c.moveTo(-44,0); c.lineTo(40,0); c.lineTo(25,12); c.lineTo(-33,12); c.fill(); c.restore();
    } else if(page===3){
      for(let i=0;i<8;i++){
        const x=i*35-122, y=i%3*11;
        for(let j=0;j<3;j++){
          c.fillStyle="#10254d"; c.beginPath(); c.moveTo(x,y+j*13-20);
          c.lineTo(x-17,y+j*13+16); c.lineTo(x+17,y+j*13+16); c.fill();
        }
      }
    } else {
      c.save(); c.translate(-65,60); c.rotate(.15);
      c.fillStyle="#412039"; c.fillRect(-5,-90,11,94);
      oval(0,-80,42,31,page===0?"#fa7c9e":"#d14726");
      for(let i=0;i<25;i++){
        const a=i*2.4, d=Math.sqrt(i);
        oval(Math.cos(a)*d*9,-80+Math.sin(a)*d*6,19,15,
          (page===0?["#f96c9d","#ffabc5","#ffdfdb"]:["#dc3d23","#ff8830","#ffcc40"])[i%3]);
      }
      c.restore();
    }
    for(let i=0;i<s.density;i++){
      const p=flecks[i];
      oval(p.x*230-115+9*Math.sin(t+p.phase),(p.y*160+t*31*p.depth)%160-96,4*p.depth,2.5*p.depth,"#fff7d8ca");
    }
    c.restore();
    c.fillStyle="#382545"; c.font="bold 20px Georgia"; c.fillText(String(new Date().getFullYear()),-109,88);
    for(let i=0;i<4;i++){
      c.fillStyle=i===page?s.color:"#dccfc3"; c.fillRect(-24+i*34,76,28,6);
    }
    c.restore();
  };
  draw.burst=(x,y)=>{if(x<minX || y<minY)return; page=(page+1)%4; age=0;};
  return draw;
}
