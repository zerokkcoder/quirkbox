import type { Draw } from "./runtime.ts";

export function textScramble(demo=true): Draw {
  let t=0, cycle=demo ? 1.65 : 3, x=.5, y=.5;
  const glyphs="01#%&*+-<>?XZN";
  const draw: Draw=(c,w,h,dt,s)=>{
    const step=dt*s.speed/26;
    t+=step;
    cycle+=step;
    if(demo) cycle%=4;
    else if(cycle>=2.5) return;
    const text=s.label || c.canvas?.parentElement?.dataset.scramble?.slice(0,16) || "STARRUDDER";
    const chars=Array.from(text);
    const size=Math.min(14+s.size*2,h*.26,w*.83/chars.length);
    const pitch=size*(/^[\x20-\x7e]+$/.test(text) ? .76 : 1);
    const half=chars.length*pitch/2;
    const alpha=s.opacity/100*(demo ? 1 : Math.min(1,(2.5-cycle)*2));
    c.save();
    c.translate(Math.max(half+8,Math.min(w-half-8,x*w)),Math.max(size,Math.min(h-size,y*h)));
    c.font=`bold ${size}px monospace`;
    c.textAlign="center"; c.textBaseline="middle";
    const tick=Math.floor(cycle*15);
    for(let i=0;i<chars.length;i++){
      const a=(i+.5)*pitch-half;
      const changing=cycle<.15+1.16*(i+1)/chars.length;
      const glyph=changing ? glyphs[(s.seed+i*17+tick*5)%glyphs.length] : chars[i];
      c.globalAlpha=alpha;
      c.fillStyle=changing ? "#fff" : s.color;
      c.fillText(glyph,a,0,pitch);
      c.fillStyle=s.color;
      c.globalAlpha=alpha*(.34+.2*Math.cos(t*4+i));
      c.fillRect(a-pitch*.36,size*.8,pitch*.72,2);
      for(let j=0;j<s.density/9;j++){
        const phase=(i*.47+j*.31+t*.45+s.seed*.13)%1;
        c.globalAlpha=alpha*Math.sin(phase*Math.PI)*(changing ? .68 : .25);
        c.fillRect(a+Math.sin(i+j*3)*pitch*.45,(j%2?1:-1)*size*(1+phase*2),2,2+phase*6);
      }
    }
    c.restore();
  };
  draw.burst=(a,b)=>{ cycle=0; if(!demo){ x=a; y=b; } };
  draw.pointer=()=>{ if(demo && cycle>2.2) cycle=0; };
  return draw;
}
