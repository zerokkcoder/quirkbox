import type { Draw } from "./runtime.ts";

export function bunting(): Draw {
  let t = 0, x = -1, y = -1, gust = 0;
  const draw: Draw = (c,w,h,dt,s) => {
    t += dt*s.speed/19;
    gust *= Math.exp(-dt*2.8);
    const letters = Array.from((s.label ?? c.canvas.parentElement?.dataset.bunting ?? "").slice(0,16));
    const count = Math.max(4,letters.length,Math.round(w*(.009+s.density*.00013)));
    const spacing = w/count, height = Math.min(h*.27,spacing*1.8,s.size*3.6);
    const sag = Math.min(w*.12,h*.23);
    const line = (u: number) => 3+4*sag*u*(1-u);
    const colors = [s.color,"#ffbc33","#12bbb1","#fff2ce","#6082ff"];
    const flag = new Path2D("M-.44 0 L.44 0 Q.32 .45 0 1 Q-.32 .55 -.44 0");
    c.save();
    c.globalAlpha = s.opacity/100;
    c.beginPath();
    c.moveTo(0,3);
    c.quadraticCurveTo(w/2,3+sag*2,w,3);
    c.lineWidth = 2.5;
    c.strokeStyle = "#ffe1ad";
    c.stroke();
    const shade = c.createLinearGradient(-.44,0,.44,0);
    shade.addColorStop(0,"#300f3538");
    shade.addColorStop(.36,"#ffffff36");
    shade.addColorStop(.75,"#300f3520");
    shade.addColorStop(1,"#ffffff25");
    for (let i=0; i<count; i++) {
      const u = (i+.5)/count, a = w*u, b = line(u);
      const near = gust*Math.exp(-Math.hypot(a-x*w,b+height*.45-y*h)/85);
      const wind = Math.sin(t*2.1+i*.64+s.seed);
      c.save();
      c.translate(a,b);
      c.rotate(Math.atan(4*sag*(1-2*u)/w));
      c.transform(1,0,wind*.14+near*.48,1-.1*wind*wind-near*.3,0,0);
      c.scale(spacing,height);
      c.fillStyle = colors[(i+s.seed)%colors.length];
      c.fill(flag);
      c.clip(flag);
      c.fillStyle = "#ffffffa8";
      const letter = letters[i-Math.floor((count-letters.length)/2)];
      if (letter) {
        c.scale(1/spacing,1/height);
        c.font = "bold " + Math.min(spacing*.48,height*.46) + "px system-ui";
        c.textAlign = "center";
        c.textBaseline = "middle";
        c.lineWidth = 2;
        c.strokeStyle = "#261432b0";
        c.strokeText(letter,0,height*.31,spacing*.53);
        c.fillStyle = "#fff";
        c.fillText(letter,0,height*.31,spacing*.53);
        c.restore();
        continue;
      }
      if (i%3 === 0) {
        for (let j=0; j<5; j++) c.fillRect(-.5,j*.19+.06,1,.065);
      } else if (i%3 === 1) {
        for (let j=0; j<12; j++) {
          c.beginPath();
          c.ellipse((j%3-1)*.23,.14+Math.floor(j/3)*.2,.05,.05*spacing/height,0,0,7);
          c.fill();
        }
      }
      c.fillStyle = shade;
      c.fillRect(-.5,0,1,1);
      c.restore();
    }
    c.restore();
  };
  draw.pointer = (a,b) => { x=a; y=b; gust=1; };
  return draw;
}
