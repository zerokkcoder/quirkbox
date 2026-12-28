import { mount, type Draw } from "./runtime.ts";
import { particles } from "./particles.ts";

export function pageAsteroids(){return scene("ship");}
export function pageBreakout(){return scene("paddle");}
export function pageGravity(){return scene("gravity");}

type Piece = {
  x:number; y:number; w:number; h:number; vx:number; vy:number;
  angle:number; color:string; gone:boolean;
  node?:HTMLElement; motion?:Animation; left:number; top:number;
};

function scene(mode:"ship"|"paddle"|"gravity", panel?:HTMLElement): Draw & { clear:()=>void } {
  const ship=mode==="ship", gravity=mode==="gravity";
  const pieces:Piece[]=[];
  const sparks:{x:number;y:number;age:number;color:string}[]=[];
  const pulses:{x:number;y:number;vx:number;vy:number}[]=[];
  let seed=-1, dust:ReturnType<typeof particles>=[];
  let W=0,H=0,t=0,clearTime=0,lastShot=-1,score=0,manual=0;
  let x=0,y=0,vx=113,vy=-207,paddle=0,angle=0;
  let launch=false, dragged=false, lastMove=0;
  let aim=.5, level=.25, tap=false, grab:Piece|undefined;
  const limit=(v:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,v));
  function reset(){
    for(const p of pieces)p.motion?.cancel();
    pieces.length=pulses.length=sparks.length=0;
    grab=undefined;
  }
  function populate(r:number,color:string){
    reset();
    x=paddle=W/2;y=H*.76;vx=113;vy=-207;
    const colors=[color,"#fc708b","#ffbb56","#9c83ff","#52d7ee"];
    function add(a:number,b:number,w:number,h:number,node?:HTMLElement){
      const i=pieces.length, f=dust[i];
      pieces.push({x:a,y:b,left:a,top:b,w,h,node,gone:false,color:colors[i%5],
        vx:gravity?(f.x-.5)*135:0,vy:gravity?-f.y*80:0,angle:0});
    }
    if(panel){
      const box=panel.getBoundingClientRect();
      for(const el of panel.children){
        if(!(el instanceof HTMLElement)||el.matches("script,style,[data-sr-play]"))continue;
        const b=el.getBoundingClientRect();
        if(!b.width||!b.height||b.width>box.width+1||b.height>box.height+1)continue;
        add((b.left-box.left+b.width/2)/r,(b.top-box.top+b.height/2)/r,b.width/r,b.height/r,el);
        if(pieces.length===32)break;
      }
    }
    if(pieces.length)return;
    if(ship){
      for(let i=0;i<8;i++){
        const size=25+19*dust[i].x;
        add(W*(.15+.23*(i%4)),H*(.17+.26*Math.floor(i/4)),size,size);
      }
    }else if(gravity){
      for(let i=0;i<12;i++)add(W/2+(i%4-1.5)*83,H*.18+Math.floor(i/4)*52,73,42);
    }else{
      for(let i=0;i<32;i++)add(W/2+(i%8-3.5)*44,H*.13+Math.floor(i/8)*23,40,18);
    }
  }
  function hit(p:Piece){
    p.gone=true; score++;
    sparks.push({x:p.x,y:p.y,age:0,color:p.color});
    if(p.node)p.motion=p.node.animate([{opacity:1},{opacity:0}],{duration:200,fill:"forwards"});
  }
  function shoot(a:number,b:number){
    angle=Math.atan2(a-x,y-b);
    pulses.push({x,y,vx:Math.sin(angle)*490,vy:-Math.cos(angle)*490});
    if(pulses.length>12)pulses.shift();
    lastShot=t;
  }
  function flight(dt:number){
    x+=(limit((manual?aim:.5+.32*Math.sin(t*1.7))*W,23,W-23)-x)*(1-Math.exp(-dt*5));
    y+=((manual?limit(level+.22,.55,.88):.78+.06*Math.sin(t*2))*H-y)*(1-Math.exp(-dt*5));
    if(manual)angle=Math.atan2(aim*W-x,y-level*H);
    if(!manual&&t-lastShot>.72){
      const target=pieces.find(p=>!p.gone);
      if(target)shoot(target.x,target.y);
    }
    for(let i=pulses.length-1;i>=0;i--){
      const a=pulses[i]; a.x+=a.vx*dt;a.y+=a.vy*dt;
      const p=pieces.find(p=>!p.gone&&Math.abs(p.x-a.x)<p.w/2+2&&Math.abs(p.y-a.y)<p.h/2+2);
      if(p)hit(p);
      if(p||a.x<0||a.y<0||a.x>W||a.y>H)pulses.splice(i,1);
    }
    for(let i=0;i<pieces.length;i++){
      const p=pieces[i];
      if(!p.node){
        p.x=p.left+10*Math.sin(t*1.3+i);
        p.y=p.top+6*Math.sin(t*2+i*3);
        p.angle=t*.46+i;
      }
    }
  }
  function bounce(dt:number,radius:number){
    const floor=H-24;
    paddle+=(limit(manual?aim*W:x,44,W-44)-paddle)*(1-Math.exp(-dt*16));
    const oldY=y;
    x+=vx*dt;y+=vy*dt;
    if(x<radius||x>W-radius){vx=-vx;x=limit(x,radius,W-radius);}
    if(y<radius){vy=Math.abs(vy);y=radius;}
    if(vy>0&&oldY+radius<=floor&&y+radius>=floor&&Math.abs(x-paddle)<44+radius){
      const a=limit((x-paddle)/46,-1,1)*1.08;
      vx=Math.sin(a)*244;vy=-Math.cos(a)*244;y=floor-radius;
      sparks.push({x,y,age:0,color:"#a5fff0"});
    }
    if(y>H+radius){x=paddle;y=floor-14;vy=-205;vx=118;}
    for(const p of pieces){
      if(p.gone||Math.abs(x-p.x)>p.w/2+radius||Math.abs(y-p.y)>p.h/2+radius)continue;
      if(Math.abs(oldY-p.y)>=p.h/2+radius)vy=-vy;else vx=-vx;
      hit(p);break;
    }
  }
  function fall(dt:number){
    for(const p of pieces){
      if(p===grab)continue;
      p.vy+=570*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;
      p.angle=limit(p.angle+p.vx*.017*dt,-.32,.32);
      if(p.x<p.w/2||p.x>W-p.w/2)p.vx*=-.77;
      if(p.y>H-p.h/2){
        p.vy=p.vy>29?-p.vy*.56:0;p.vx*=.95;p.angle*=.94;
      }
      if(p.y<p.h/2)p.vy=Math.abs(p.vy)*.65;
      p.x=limit(p.x,p.w/2,W-p.w/2);p.y=limit(p.y,p.h/2,H-p.h/2);
    }
    for(let i=0;i<pieces.length;i++)for(let j=0;j<i;j++){
      const a=pieces[i],b=pieces[j];
      const dx=(a.w+b.w)/2-Math.abs(a.x-b.x),dy=(a.h+b.h)/2-Math.abs(a.y-b.y);
      if(dx<=0||dy<=0)continue;
      const axis=dx<dy?"x":"y", speed=dx<dy?"vx":"vy";
      const sign=a[axis]<b[axis]?-1:1;
      const overlap=Math.min(dx,dy)*sign;
      const impulse=Math.min(0,(a[speed]-b[speed])*sign)*.72*sign;
      if(a!==grab){a[axis]+=overlap*(b===grab?1:.5);a[speed]-=impulse;}
      if(b!==grab){b[axis]-=overlap*(a===grab?1:.5);b[speed]+=impulse;}
    }
  }
  const draw:Draw=(c,w,h,dt,s)=>{
    const r=Math.min(w/398,h/252);
    if(r<=0)return;
    if(seed!==s.seed||W!==w/r||H!==h/r||!pieces.length){
      dust=particles(seed=s.seed);W=w/r;H=h/r;populate(r,s.color);
    }
    const step=Math.min(.5,dt*s.speed/25);
    const radius=4+s.size*.16;
    if(gravity&&(launch||(!panel&&!grab&&Math.floor((t+step)/4)>Math.floor(t/4)))){
      for(const p of pieces){
        const dx=p.x-aim*W,dy=p.y-level*H;
        p.vx=limit(dx*1.8,-240,240);p.vy=-330+Math.min(170,Math.abs(dy));
      }
      launch=false;
    }
    if(tap){
      if(ship)shoot(aim*W,level*H);
      else if(!gravity){
        const a=Math.atan2(aim*W-x,Math.max(30,y-level*H));
        vx=Math.sin(a)*242;vy=-Math.cos(a)*242;
      }
      tap=false;
    }
    for(let remaining=step;remaining>0;){
      const d=Math.min(remaining,1/120);remaining-=d;
      t+=d; manual=Math.max(0,manual-d);
      if(gravity)fall(d);
      else if(ship)flight(d);
      else bounce(d,radius);
    }
    for(const a of sparks)a.age+=step;
    while(sparks.length&&sparks[0].age>.56)sparks.shift();
    if(!gravity&&pieces.every(p=>p.gone)){
      clearTime+=step;
      if(clearTime>1.2){populate(r,s.color);clearTime=0;}
    }
    c.save();c.scale(r,r);c.globalAlpha=s.opacity/100;
    function box(a:number,b:number,width:number,height:number,corner:number,color:string){
      c.beginPath();c.roundRect(a,b,width,height,corner);c.fillStyle=color;c.fill();
    }
    function dot(a:number,b:number,size:number,color:string){
      c.beginPath();c.ellipse(a,b,size,size,0,0,7);c.fillStyle=color;c.fill();
    }
    if(!panel){
      for(let i=0;i<s.density;i++){
        const f=dust[i];
        dot(f.x*W,(f.y*H+t*13*f.depth)%H,f.depth*1.7,s.color+"ad");
      }
    }
    for(let i=0;i<pieces.length;i++){
      const p=pieces[i];
      if(p.gone)continue;
      if(p.node){
        if(gravity){
          const transform="translate("+(p.x-p.left)*r+"px,"+(p.y-p.top)*r+"px) rotate("+p.angle+"rad)";
          if(!p.motion){
            p.motion=p.node.animate([{transform},{transform}],{duration:1000,fill:"both",composite:"add"});
            p.motion.pause();
          }else (p.motion.effect as KeyframeEffect).setKeyframes([{transform},{transform}]);
        }
        continue;
      }
      const color=i%5===0?s.color:p.color;
      c.save();c.translate(p.x,p.y);c.rotate(p.angle);
      if(ship){
        c.scale(p.w/40,p.w/40);
        c.beginPath();
        for(let k=0;k<10;k++){
          const a=k*Math.PI/5, size=16+dust[k+i].x*7;
          c.lineTo(size*Math.cos(a),size*Math.sin(a));
        }
        c.fillStyle="#645987";c.fill();c.lineWidth=2;c.strokeStyle=color;c.stroke();
        c.clip();
        c.fillStyle="#312e58";c.beginPath();c.moveTo(-25,-8);c.lineTo(11,5);c.lineTo(17,23);c.lineTo(-25,20);c.fill();
        dot(-5,-7,6,"#423658");dot(6,11,4,"#231c42");dot(12,-6,3,color);
        c.fillStyle="#ffffff92"; c.fillRect(-10,-16,13,2);
      }else if(gravity){
        box(-36,-18,72,42,11,"#271c56");box(-36,-22,72,41,11,color);
        box(-30,-18,37,3,2,"#ffffff88");
        c.fillStyle="#211c49";c.font="bold "+(13+s.size*.3)+"px system-ui";c.textAlign="center";
        c.fillText(["★","Aa","♥","↗","✦","OK","☀","♪","⚡","∞","✿","✓"][i],0,6);
      }else{
        box(-20,-7,40,18,5,"#251843");box(-20,-9,40,17,5,color);
        c.fillStyle="#ffffff9e";c.fillRect(-15,-7,28,2);
        c.fillStyle="#20114b40";c.beginPath();c.moveTo(-19,6);c.lineTo(18,-6);c.lineTo(18,6);c.fill();
      }
      c.restore();
    }
    if(ship){
      for(const a of pulses){
        c.save();c.translate(a.x,a.y);c.rotate(Math.atan2(a.vy,a.vx));
        box(-24,-3,26,6,3,s.color+"78");box(-15,-1.5,17,3,2,"#ffffff");c.restore();
      }
      c.save();c.translate(x,y);c.rotate(angle);c.scale(.62+s.size*.016,.62+s.size*.016);
      c.beginPath();c.moveTo(-7,10);c.lineTo(0,28+5*Math.sin(t*31));c.lineTo(7,10);
      c.fillStyle="#ff9847";c.fill();
      c.beginPath();c.moveTo(0,-24);c.lineTo(21,17);c.lineTo(0,10);c.lineTo(-21,17);
      c.fillStyle="#f8f9ff";c.fill();
      c.beginPath();c.moveTo(0,-24);c.lineTo(21,17);c.lineTo(0,10);
      c.fillStyle=s.color;c.fill();
      dot(0,-2,6,"#251e54");dot(-1,-3,3,"#73efff");c.restore();
    }else if(!gravity){
      box(paddle-44,H-24,88,12,6,s.color);box(paddle-36,H-22,72,3,2,"#ffffffbf");
      for(let i=6;i>=1;i--)dot(x-vx*i*.021,y-vy*i*.021,radius*(1-i*.12),s.color+"54");
      dot(x,y,radius+3,s.color+"77");dot(x,y,radius,"#fffaff");
    }
    for(const a of sparks){
      const q=a.age/.56;
      for(let i=0;i<14;i++){
        const f=dust[i],d=f.depth*69*q;
        dot(a.x+Math.cos(f.phase)*d,a.y+Math.sin(f.phase)*d+q*q*19,3*(1-q),a.color);
      }
    }
    if(!gravity){
      box(W/2-29,3,58,18,9,"#100c31ce"); c.textAlign="center";c.font="bold 12px system-ui";
      c.fillStyle="#fff";c.fillText("✦ "+score,W/2,16);
    }
    c.restore();
  };
  draw.burst=(u,v)=>{
    aim=u;level=v;manual=4;
    if(gravity){
      grab=pieces.find(p=>Math.abs(p.x-u*W)<p.w/2&&Math.abs(p.y-v*H)<p.h/2);
      dragged=false;lastMove=t;
      launch=!grab;
    }
    else tap=true;
  };
  draw.pointer=(u,v,pressed)=>{
    aim=u;level=v;manual=4;
    if(!grab||!pressed)return;
    const a=limit(u*W,grab.w/2,W-grab.w/2),b=limit(v*H,grab.h/2,H-grab.h/2);
    const dt=Math.max(1/60,t-lastMove);
    grab.vx=limit((a-grab.x)/dt,-470,470);grab.vy=limit((b-grab.y)/dt,-470,470);
    grab.x=a;grab.y=b;lastMove=t;dragged=true;
  };
  draw.release=()=>{
    if(!grab)return;
    if(!dragged)launch=true;
    if(t-lastMove>.12)grab.vx=grab.vy=0;
    grab=undefined;
  };
  draw.reset=()=>{grab=undefined;};
  if(!panel)draw.install=(layer,s,reduced)=>{
    if(reduced)return ()=>{};
    let active:ReturnType<typeof mount>|undefined;
    let restore:(()=>void)|undefined;
    let observer:ResizeObserver|undefined;
    function close(){
      observer?.disconnect();observer=undefined;
      active?.destroy();active=undefined;
      restore?.();restore=undefined;
      layer.style.pointerEvents="none";
    }
    function start(event:MouseEvent){
      if(!(event.target instanceof Element)||!event.target.closest("[data-sr-play]"))return;
      if(active){close();return;}
      const target=document.querySelector<HTMLElement>("[data-sr-target]");
      if(!target||target.contains(event.target))return;
      const box=target.getBoundingClientRect();
      if(!box.width||!box.height)return;
      layer.style.cssText="position:fixed;pointer-events:auto;touch-action:none;overflow:hidden;z-index:2147483000;left:"+box.left+"px;top:"+box.top+"px;width:"+box.width+"px;height:"+box.height+"px";
      const game=scene(mode,target);
      restore=game.clear;
      active=mount(layer,game,s);

      observer=new ResizeObserver(()=>{
        const now=target.getBoundingClientRect();
        if(now.width!==box.width||now.height!==box.height)close();
      });
      observer.observe(target);
    }
    function escape(event:KeyboardEvent){if(event.key==="Escape")close();}
    document.addEventListener("click",start);
    document.addEventListener("keydown",escape);
    document.addEventListener("scroll",close,true);
    window.addEventListener("resize",close);
    return ()=>{
      close();
      document.removeEventListener("click",start);
      document.removeEventListener("keydown",escape);
      document.removeEventListener("scroll",close,true);
      window.removeEventListener("resize",close);
    };
  };

  return Object.assign(draw,{clear:reset});
}
