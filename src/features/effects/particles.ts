import { ranges } from "./catalog.ts";

export function lightTrail() {
  const points: { x: number; y: number; time: number }[] = [];
  let time = 0, idle = true;
  let flash = { x: 0, y: 0, time: -Infinity };
  function pointer(x: number, y: number) {
    if (idle) points.length = 0;
    idle = false;
    points.push({ x, y, time });
    if (points.length > 180) points.shift();
  }
  return {
    pointer,
    burst(x: number, y: number) {
      pointer(x, y);
      flash = { x, y, time };
    },
    step(seconds: number) {
      time += seconds;
      while (points.length && points[0].time < time - 1.5) points.shift();
      if (idle) {
        points.length = 0;
        for (let i = 90; i >= 0; i--) {
          const t = time - i / 60;
          points.push({ x: .5 + .33 * Math.sin(t * 2 + 1), y: .49 - .19 * Math.cos(t * 4), time: t });
        }
      }
      return { points, time, flash };
    },
  };
}

export function particles(seed: number) {
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  return Array.from({ length: ranges.density[1] }, () => ({
    x: random(), y: random(), depth: 0.3 + random() ** 2 * 0.7, phase: random() * Math.PI * 2,
  }));
}
