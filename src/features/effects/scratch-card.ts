import type { Draw } from "./runtime.ts";

export function scratchCard(): Draw {
  const star=new Path2D("M0 -48 L14 -16 L48 -14 L22 10 L30 42 L0 25 L-30 42 L-22 10 L-48 -14 L-14 -16 Z");
  const cells=new Uint8Array(48*24);
  const strokes: {x:number;y:number}[]=[];
  const threshold=cells.length*.46;
  let t=0, cleared=0, width=0, height=0, cx=0, cy=0, r=0;
  function scratch(x:number,y:number,tap:boolean){
    if(!r) return;
    const px=(x*width-cx)/r, py=(y*height-cy)/r;
    if(Math.abs(px)>150 || Math.abs(py)>90) return;
    if(cleared>threshold){
      if(tap){ strokes.length=0; cells.fill(0); cleared=0; }
      return;
    }
    const before=cleared;
    for(let i=0;i<cells.length;i++){
      if(!cells[i] && (i%48*5-117.5-px)**2+(Math.floor(i/48)*5-57.5-py)**2<34**2){
        cells[i]=1; cleared++;
      }
    }
    if(cleared>before) strokes.push({x:px,y:py});
  }
  const draw: Draw=(c,w,h,dt,s)=>{
    t+=dt*s.speed/25;
    width=w; height=h;
    const small=c.canvas?.parentElement?.style.position==="fixed";
    r=Math.min(w/332,h/220,(small?.48:1.52)*(.4+s.size/40));
    cx=small?w-167*r:w/2; cy=small?h-107*r:h/2;
    c.save(); c.translate(cx,cy); c.scale(r,r); c.globalAlpha=s.opacity/100;
    function box(x:number,y:number,a:number,b:number,color:string|CanvasGradient){
      c.beginPath(); c.roundRect(x,y,a,b,13); c.fillStyle=color; c.fill();
    }
    box(-151,-85,302,176,"#163248"); box(-151,-88,302,176,"#ffdb89");
    box(-147,-84,294,168,s.color); box(-124,-64,248,128,"#152744");
    for(const side of [-1,1]){
      for(let i=-6;i<=6;i++){ c.fillStyle="#fff6be"; c.fillRect(side*135-2,i*11-2,4,4); }
      for(let i=-10;i<=10;i++){ c.fillStyle="#fff6be"; c.fillRect(i*12-2,side*74-2,4,4); }
    }
    if(cleared<=threshold){
      const shift=68*Math.sin(t*1.4);
      const foil=c.createLinearGradient(-120+shift,50,120+shift,-50);
      ["#8596b8","#d2e8fa","#fff","#aec3de","#8391bb"].forEach((v,i)=>foil.addColorStop(i/4,v));
      box(-120,-60,240,120,foil);
      if(!cleared){
        c.fillStyle="#506080"; c.textAlign="center"; c.font="900 72px Georgia"; c.fillText("?",0,24);
      }
    }
    if(cleared){
      c.save();
      if(cleared<=threshold){
        c.beginPath(); c.roundRect(-120,-60,240,120,10); c.clip();
        c.beginPath();
        for(const {x,y} of strokes){
          c.moveTo(x+34,y); c.ellipse(x,y,34,34,0,0,Math.PI*2);
        }
        c.clip(); c.fillStyle="#152744"; c.fillRect(-120,-60,240,120);
      }
      c.save(); c.rotate(.14*Math.sin(t*3)); c.fillStyle="#fa952f"; c.fill(star);
      c.translate(0,-4); c.fillStyle="#ffdf58"; c.fill(star); c.scale(.65,.65);
      c.fillStyle="#fff5b2"; c.fill(star); c.restore();
      c.restore();
    }
    c.fillStyle="#ffffffbc";
    for(let i=0;i<s.density;i++){
      const x=Math.sin(i*71+s.seed)*108, y=Math.cos(i*19)*49;
      if(!cleared && Math.abs(x)<24)continue;
      const a=2+2*Math.sin(i+t*4);
      c.fillRect(x-a,y-1,2*a,2); c.fillRect(x-1,y-a,2,2*a);
    }
    c.restore();
  };
  draw.burst=(x,y)=>scratch(x,y,true);
  draw.pointer=(x,y,pressed)=>{if(pressed)scratch(x,y,false);};
  return draw;
}
