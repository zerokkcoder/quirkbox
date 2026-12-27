import { particles } from "./particles.ts";
import type { Draw } from "./runtime.ts";

type Particle = ReturnType<typeof particles>[number];
type Frame = { t: number; dt: number; w: number; h: number; count: number; size: number; reset: boolean };

function animate(paint: (ctx: CanvasRenderingContext2D, p: Particle, index: number, frame: Frame) => void): Draw {
  let seed = -1, time = 0;
  let points: Particle[] = [];
  return (ctx, width, height, seconds, settings) => {
    const reset = settings.seed !== seed;
    if (reset) {
      seed = settings.seed;
      points = particles(seed);
      time = 0;
    }
    const dt = seconds * settings.speed / 40;
    time += dt;
    const count = Math.min(settings.density, points.length);
    const frame = { t: time, dt, w: width, h: height, count, size: settings.size, reset };
    ctx.save();
    ctx.fillStyle = settings.color;
    ctx.shadowColor = settings.color;
    ctx.globalAlpha = settings.opacity / 100;
    for (let i = 0; i < count; i++) {
      ctx.save();
      paint(ctx, points[i], i, frame);
      ctx.restore();
    }
    ctx.restore();
  };
}

export function cherryBlossoms() {
  return animate((ctx, p, i, { t, w, h, size: baseSize }) => {
    const angle = p.phase + t * (1.2 + p.depth);
    const gust = 32 * Math.sin(t * 0.72) + 9 * Math.sin(t * 1.6);
    const y = (p.y * (h + 64) + t * (24 + p.depth * 36) + 8 * Math.sin(angle * 1.7) + h + 64) % (h + 64);
    const x = (p.x * (w + 64) + t * 24 + gust + Math.sin(angle) * 21 + w + 64) % (w + 64);
    ctx.translate(x - 32, y - 32);
    ctx.rotate(angle + Math.sin(angle * 1.3));
    const size = baseSize * (0.55 + p.depth);
    const face = Math.cos(angle * 0.85);
    ctx.scale(size * (0.11 + Math.abs(face) * 0.89), size);
    ctx.globalAlpha *= 0.52 + p.depth * 0.48;
    ctx.beginPath();
    ctx.moveTo(0, 0.64);
    ctx.bezierCurveTo(-0.68, 0.18, -0.58, -0.78, -0.1, -0.53);
    ctx.lineTo(0, -0.35);
    ctx.lineTo(0.1, -0.53);
    ctx.bezierCurveTo(0.58, -0.78, 0.68, 0.18, 0, 0.64);
    ctx.fill();
    const silk = ctx.createLinearGradient(-0.5, -0.5, 0.4, 0.6);
    silk.addColorStop(0, "#ffffffa8");
    silk.addColorStop(0.55, "#ffffff12");
    silk.addColorStop(1, "#8f0a4e91");
    ctx.fillStyle = silk;
    ctx.fill();
    ctx.fillStyle = face > 0 ? "#ffffff42" : "#aa134838";
    ctx.beginPath();
    ctx.moveTo(0, 0.64);
    ctx.quadraticCurveTo(-0.12, 0.1, 0, -0.35);
    ctx.lineTo(0.1, -0.53);
    ctx.bezierCurveTo(0.58, -0.78, 0.68, 0.18, 0, 0.64);
    ctx.fill();
  });
}

const accents = ["#ff83af", "#6ffde6", "#eddaff", "#8fbfff"];
export function confetti() {
  return animate((ctx, p, i, { t, w, h, size }) => {
    const age = (p.y + t * (0.21 + 0.14 * p.depth)) % 1;
    const spread = (1 - Math.exp(-age * 4.2)) * (0.08 + p.x * 0.95);
    const lift = 0.39 + p.depth * 0.63;
    const roll = p.phase + age * (12 + 17 * p.x);
    const flutter = Math.sin(roll) * 14 * age;
    const arc = 2.6 * (1 - Math.exp(-age * 5) - age * 0.9933);
    ctx.translate((i % 2 ? spread : 1 - spread) * w + flutter, h * (1.06 - lift * arc * 0.75) + flutter * 0.42);
    ctx.rotate(p.phase + age * (i % 3 ? 9 : -12) + Math.sin(roll) * 0.4);
    ctx.scale(size * (0.12 + 0.88 * Math.abs(Math.cos(roll))), size * (0.6 + p.depth));
    ctx.globalAlpha *= Math.min(1, age * 22, (1 - age) * 12);
    if (i % 3) ctx.fillStyle = accents[i % accents.length];
    if (i % 5) {
      ctx.fillRect(-0.32, -0.58, 0.64, 1.16);
      ctx.fillStyle = Math.sin(roll) > 0 ? "#ffffff" : "#1a102e";
      ctx.globalAlpha *= 0.38 * Math.abs(Math.sin(roll)) ** 3;
      ctx.fillRect(-0.32, -0.58, 0.64, 1.16);
    }
    else {
      ctx.beginPath();
      ctx.moveTo(-0.4, -1.45);
      ctx.bezierCurveTo(1.5, -0.5, -1.4, 0.6, 0.4, 1.45);
      ctx.strokeStyle = ctx.fillStyle;
      ctx.lineWidth = 0.35;
      ctx.stroke();
    }
  });
}

export function starTrail() {
  let target: { x: number; y: number; idle: number } | undefined;
  const draw = animate((ctx, p, i, { t, w, h, dt, count, size: baseSize, reset }) => {
    const lag = i / count;
    const a = t * 1.6 - lag * 1.9;
    if (target) {
      if (i === 0) target.idle = reset ? 0 : Math.min(1, target.idle + dt);
      if (target.idle === 1) return;
      const follow = reset ? 1 : 1 - Math.exp(-dt * 8 / (0.12 + lag * 7));
      p.x += (target.x - p.x) * follow;
      p.y += (target.y - p.y) * follow;
    } else {
      p.x = 0.5 + 0.31 * Math.sin(a);
      p.y = 0.5 - 0.24 * Math.sin(a * 2);
    }
    const spin = p.phase + t * 2;
    const radius = lag * (11 + p.depth * 20);
    ctx.translate(p.x * w + radius * Math.cos(spin), p.y * h + radius * Math.sin(spin));
    ctx.rotate(spin / 3);
    const size = baseSize * (1 - lag * 0.65) * (0.88 + 0.3 * Math.sin(spin * 2));
    ctx.scale(size, size);
    ctx.shadowBlur = 8;
    if (target) ctx.globalAlpha *= Math.max(0, 1 - target.idle ** 2);
    ctx.beginPath();
    ctx.moveTo(0, -1);
    ctx.quadraticCurveTo(0.12, -0.12, 0.78, 0);
    ctx.quadraticCurveTo(0.12, 0.12, 0, 1);
    ctx.quadraticCurveTo(-0.12, 0.12, -0.78, 0);
    ctx.quadraticCurveTo(-0.12, -0.12, 0, -1);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(-0.09, -0.09, 0.18, 0.18);
  });
  draw.pointer = (x, y) => { target = { x, y, idle: 0 }; };
  return draw;
}
