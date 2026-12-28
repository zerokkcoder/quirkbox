import type { Draw } from "./runtime.ts";
import { particles } from "./particles.ts";

export function redEnvelopes(): Draw {
  let t = 0, seed = -1, tap: { x: number; y: number } | undefined;
  let packets: ReturnType<typeof particles> = [];
  let opened: { x: number; y: number; index: number; start: number } | undefined;
  const wishes = document.documentElement.lang.startsWith("zh")
    ? ["大吉大利","心想事成","平安喜乐","万事顺意"] : ["Good luck","Dream big","Joy & peace","Best wishes"];
  const draw: Draw = (c,w,h,dt,s) => {
    if (seed !== s.seed) packets = particles(seed = s.seed);
    t += dt*s.speed/28;
    if (opened && t-opened.start >= 2.5) opened = undefined;
    const paper = c.createLinearGradient(-.5,-.7,.5,.7);
    paper.addColorStop(0,"#ff7750");
    paper.addColorStop(.44,s.color);
    paper.addColorStop(1,"#8c0b29");
    c.save();
    c.globalAlpha = s.opacity/100;
    for (let i=Math.ceil(s.density/2)-1; i>=0; i--) {
      const p = packets[i];
      const r = (14+s.size*1.85)*(.5+.5*p.depth);
      const angle = Math.sin(t*1.7+p.phase);
      const x = p.x*w+angle*21, y = (p.y*(h+150)+t*(31+p.depth*47))%(h+150)-75;
      if (tap && Math.abs(tap.x*w-x)<Math.max(18,r*.6) && Math.abs(tap.y*h-y)<Math.max(18,r*.78)) {
        opened = { x,y,index:i,start:t };
        tap = undefined;
      }
      if (opened?.index === i) continue;
      c.save();
      c.translate(x,y);
      c.rotate(angle*.38);
      c.scale(r,r);
      c.beginPath();
      c.roundRect(-.5,-.72,1,1.44,.08);
      c.fillStyle = paper;
      c.fill();
      c.lineWidth = .023;
      c.strokeStyle = "#ffd77c";
      c.stroke();
      c.beginPath();
      c.moveTo(-.5,-.58);
      c.quadraticCurveTo(0,.14,.5,-.58);
      c.stroke();
      c.fillStyle = "#ffe08b";
      c.beginPath();
      c.arc(0,-.21,.205,0,7);
      c.fill();
      c.fillStyle = "#a5231c";
      c.fillRect(-.064,-.274,.128,.128);
      c.restore();
    }
    if (opened) {
      const age = t-opened.start;
      c.translate(Math.max(72,Math.min(w-72,opened.x)),Math.max(52,Math.min(h-30,opened.y))-age*10);
      c.globalAlpha *= Math.min(1,(2.5-age)*3);
      c.fillStyle = "#fff0bf";
      c.beginPath();
      c.roundRect(-67,-21,134,42,7);
      c.fill();
      c.fillStyle = "#a22816";
      c.font = "bold 18px system-ui";
      c.textAlign = "center";
      c.fillText(wishes[opened.index%wishes.length],0,6,120);
      c.fillStyle = "#ffd15b";
      for (let i=0;i<18;i++) {
        const a = i*Math.PI/9;
        c.fillRect(Math.cos(a)*(72+age*46),Math.sin(a)*(30+age*52)+age*age*32,4,4);
      }
    }
    c.restore();
    tap = undefined;
  };
  draw.burst = (x,y) => { tap={ x,y }; };
  return draw;
}
