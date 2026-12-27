import type { ranges } from "./catalog.ts";

export type Settings = { color: string } & Record<keyof typeof ranges, number>;
export type Draw = (ctx: CanvasRenderingContext2D, width: number, height: number, seconds: number, settings: Settings) => void;

const mounted = new WeakMap<HTMLElement, () => void>();

export function mount(host: HTMLElement, draw: Draw, settings: Settings) {
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas 2D unavailable");
  const ctx = context;
  mounted.get(host)?.();
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;pointer-events:none";
  host.append(canvas);

  let width = 0, height = 0, frame = 0, last = 0;
  let sampleStart = 0, frames = 0;
  let reduced = false;
  const lighter = (value: Settings) => ({ ...value, density: Math.ceil(value.density / 2) });
  let paused = matchMedia("(prefers-reduced-motion: reduce)").matches;
  function paint(seconds: number) {
    if (!width || !height) return;
    ctx.clearRect(0, 0, width, height);
    draw(ctx, width, height, seconds, settings);
  }
  function tick(now: number) {
    if (!reduced) {
      if (!last) sampleStart = now;
      else frames++;
      const elapsed = now - sampleStart;
      if (elapsed >= 2000) {
        if (frames * 1000 < 25 * elapsed) {
          reduced = true;
          settings = lighter(settings);
          resize();
          return;
        }
        sampleStart = now;
        frames = 0;
      }
    }
    paint(last ? Math.min(now - last, 64) / 1000 : 0);
    last = now;
    frame = requestAnimationFrame(tick);
  }
  function sync() {
    cancelAnimationFrame(frame);
    last = 0;
    frames = 0;
    if (!paused && !document.hidden && width && height) frame = requestAnimationFrame(tick);
  }
  function resize() {
    width = host.clientWidth;
    height = host.clientHeight;
    const ratio = Math.min(devicePixelRatio, reduced ? 1 : 2);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    ctx.scale(ratio, ratio);
    paint(0);
    sync();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  window.addEventListener("resize", resize);
  document.addEventListener("visibilitychange", sync);
  function destroy() {
    if (mounted.get(host) !== destroy) return;
    mounted.delete(host);
    observer.disconnect();
    window.removeEventListener("resize", resize);
    document.removeEventListener("visibilitychange", sync);
    cancelAnimationFrame(frame);
    canvas.remove();
  }
  mounted.set(host, destroy);
  resize();
  return {
    destroy,
    update(next: Settings) {
      if (mounted.get(host) !== destroy) return;
      settings = reduced ? lighter(next) : next;
      paint(0);
    },
    pause(value = true) {
      if (mounted.get(host) !== destroy) return;
      paused = value;
      sync();
    },
  };
}
