import type { Draw } from "./runtime.ts";

export function glassNav(): Draw {
  const icons=[
    new Path2D("M-16 0 L0 -14 16 0 M-12 -3 V14 H-4 V4 H4 V14 H12 V-3"),
    new Path2D("M-13 -3 A10 10 0 1 0 7 -3 A10 10 0 1 0 -13 -3 M4 5 L14 15"),
    new Path2D("M0 14 C-32 -5 -9 -22 0 -9 C9 -22 32 -5 0 14Z"),
    new Path2D("M-7 -8 A7 7 0 1 0 7 -8 A7 7 0 1 0 -7 -8 M-13 14 C-13 -1 13 -1 13 14"),
  ];
  let t=0, selected=0, x=-120, step=0, width=0, scale=1;
  const draw: Draw=(c,w,h,dt,s)=>{
    const elapsed=dt*s.speed/25;
    t+=elapsed; step+=elapsed;
    if(step>2.4){ selected=(selected+1)%4; step=0; }
    x+=((selected-1.5)*80-x)*(1-Math.exp(-elapsed*12));
    width=w; scale=Math.min(w/384,h/194,.62+s.size*.046);
    c.save(); c.globalAlpha=s.opacity/100;
    c.translate(w/2,h/2); c.scale(scale,scale);
    for(let i=0;i<s.density;i++){
      const a=i*2.4+s.seed, y=Math.sin(a+t*.46)*72;
      c.fillStyle=i%2?s.color+"64":"#ffbad4a0";
      c.beginPath(); c.ellipse(160*Math.cos(a),y,2+i%5,2+i%5,0,0,7); c.fill();
    }
    const glass=c.createLinearGradient(0,-51,0,51);
    glass.addColorStop(0,"#ffffff80"); glass.addColorStop(.06,"#cadaff54"); glass.addColorStop(.8,"#172649b8"); glass.addColorStop(1,"#ffffff4d");
    c.beginPath(); c.roundRect(-172,-48,344,96,48);
    c.fillStyle=glass; c.fill(); c.strokeStyle="#ffffffb0"; c.lineWidth=1.5; c.stroke();
    c.beginPath(); c.roundRect(x-39,-37,78,74,37);
    c.fillStyle=s.color; c.fill(); c.strokeStyle="#ffffffcc"; c.stroke();
    c.lineWidth=3; c.lineCap="round"; c.lineJoin="round";
    for(let i=0;i<4;i++){
      c.save(); c.translate((i-1.5)*80,0);
      c.strokeStyle=Math.abs((i-1.5)*80-x)<36?"#17253b":"white";
      c.stroke(icons[i]); c.restore();
    }
    c.restore();
  };
  draw.burst=u=>{
    const i=Math.min(3,Math.max(0,Math.floor(2+(u-.5)*width/scale/80)));
    selected=i===selected?(i+1)%4:i; step=0;
  };
  draw.install=(_,s,reduced)=>{
    const glass=[...document.querySelectorAll("nav[data-sr-nav]")].map(nav=>{
      const frame={backdropFilter:"blur("+s.size+"px) saturate(150%)",
        backgroundColor:"rgba(125,150,185,"+s.opacity*.002+")",boxShadow:"inset 0 0 0 1px #ffffff50"};
      return nav.animate([frame,frame],{duration:1,fill:"both"});
    });
    let active:Animation|undefined;
    const selector="nav[data-sr-nav] a,nav[data-sr-nav] button";
    function change(event:Event){
      const target=event.target instanceof Element && event.target.closest(selector);
      if(!target)return;
      const el=event.type.endsWith("out") ? document.activeElement?.closest(selector) : target;
      active?.cancel();
      if(el)active=el.animate([{}, {backgroundColor:s.color+"36",boxShadow:"inset 0 -3px "+s.color}],
        {duration:reduced?0:4500/s.speed, fill:"forwards"});
    }
    const events=["pointerover","focusin","focusout","pointerout"];
    for(const name of events)document.addEventListener(name,change);
    return ()=>{
      for(const name of events)document.removeEventListener(name,change);
      for(const animation of glass)animation.cancel();
      active?.cancel();
    };
  };
  return draw;
}
