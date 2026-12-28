import type { ranges } from "./catalog.ts";

export type Settings = { color: string; label?: string } & Record<keyof typeof ranges, number>;
export type Draw = {
  (ctx: CanvasRenderingContext2D, width: number, height: number, seconds: number, settings: Settings): void;
  pointer?: (x: number, y: number, pressed?: boolean, event?: PointerEvent) => void;
  reset?: () => void;
  eventOnly?: boolean;
  idleOnly?: boolean;
  install?: (layer: HTMLElement, settings: Settings, reduced: boolean) => () => void;
  demo?: (host: HTMLElement, settings: Settings, paused: () => boolean) => () => void;
  burst?: (x: number, y: number) => void;
  release?: () => void;
};

const mounted = new WeakMap<HTMLElement, () => void>();

export function mount(host: HTMLElement, draw: Draw, settings: Settings, events = host) {
  if (draw.install && !host.hasAttribute("data-sr-demo")) {
    mounted.get(host)?.();
    const layer = document.createElement("div");
    layer.dataset.srWidget = "";
    layer.style.cssText = "position:fixed;inset:0;pointer-events:none;z-index:2147483000";
    host.append(layer);
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let paused = false;
    let cleanup: (() => void) | undefined;
    function refresh() {
      cleanup?.();
      layer.replaceChildren();
      cleanup = paused ? undefined : draw.install?.(layer, settings, motion.matches);
    }
    function destroy() {
      if (mounted.get(host) !== destroy) return;
      mounted.delete(host);
      motion.removeEventListener("change", refresh);
      cleanup?.();
      cleanup = undefined;
      layer.replaceChildren();
      layer.remove();
    }
    mounted.set(host, destroy);
    motion.addEventListener("change", refresh);
    refresh();
    return {
      destroy,
      update(next: Settings) {
        if (mounted.get(host) !== destroy) return;
        settings = next;
        refresh();
      },
      pause(value = true) {
        if (mounted.get(host) !== destroy || paused === value) return;
        paused = value;
        refresh();
      },
    };
  }
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas 2D unavailable");
  const ctx = context;
  mounted.get(host)?.();
  const position = host.style.position;
  const staticHost = getComputedStyle(host).position === "static";
  if (staticHost) host.style.position = "relative";
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;pointer-events:none";
  host.append(canvas);

  let width = 0, height = 0, frame = 0, last = 0;
  let sampleStart = 0, frames = 0;
  let reduced = false;
  const lighter = (value: Settings) => ({ ...value, density: Math.ceil(value.density / 2) });
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  let paused = motion.matches;
  const removeDemo = draw.demo?.(host, settings, () => paused);
  let waiting = draw.idleOnly;
  let idleTimer: number | undefined;
  const activity = ["pointermove", "pointerdown", "keydown", "scroll", "wheel", "visibilitychange"];
  function wake() {
    window.clearTimeout(idleTimer);
    if (!waiting) {
      waiting = true;
      cancelAnimationFrame(frame);
      ctx.clearRect(0, 0, width, height);
    }
    if (!document.hidden && !paused) idleTimer = window.setTimeout(() => {
      waiting = false;
      sync();
    }, 30000);
  }
  function reduceMotion() {
    if (motion.matches) {
      paused = true;
      if (draw.idleOnly) wake();
      sync();
    }
  }
  motion.addEventListener("change", reduceMotion);
  function paint(seconds: number) {
    if (!width || !height || waiting) return;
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
    draw.reset?.();
    cancelAnimationFrame(frame);
    last = 0;
    frames = 0;
    if (!waiting && !draw.eventOnly && !paused && !document.hidden && width && height) frame = requestAnimationFrame(tick);
  }
  function resize() {
    width = host.clientWidth;
    height = host.clientHeight;
    const ratio = Math.min(devicePixelRatio, reduced ? 1 : 2, Math.sqrt(4_000_000 / (width * height)));
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    ctx.scale(ratio, ratio);
    paint(0);
    sync();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  function point(event: PointerEvent) {
    if (paused || !event.isPrimary || (event.type === "pointerdown" && event.button !== 0) ||
      (!draw.burst && event.pointerType === "touch" && event.type === "pointermove")) return;
    const rect = host.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width;
    const y = (event.clientY - rect.top) / rect.height;
    if (!(x >= 0 && x <= 1 && y >= 0 && y <= 1)) return;
    if (event.type === "pointerdown" && draw.burst) draw.burst(x, y);
    else draw.pointer?.(x, y, (event.buttons & 1) !== 0, event);
  }
  if (draw.pointer) events.addEventListener("pointermove", point, { passive: true });
  const touchAction = events.style?.touchAction;
  if (draw.release) {
    events.style.touchAction = "none";
    window.addEventListener("pointerup", draw.release);
    window.addEventListener("pointercancel", draw.release);
    window.addEventListener("blur", draw.release);
  }
  if (draw.pointer || draw.burst) events.addEventListener("pointerdown", point, { passive: true });
  window.addEventListener("resize", resize);
  if (draw.idleOnly) {
    for (const name of activity) document.addEventListener(name, wake, { capture: true, passive: true });
    wake();
  } else document.addEventListener("visibilitychange", sync);
  function destroy() {
    if (mounted.get(host) !== destroy) return;
    mounted.delete(host);
    observer.disconnect();
    if (draw.pointer) events.removeEventListener("pointermove", point);
    if (draw.release) {
      events.style.touchAction = touchAction;
      window.removeEventListener("pointerup", draw.release);
      window.removeEventListener("pointercancel", draw.release);
      window.removeEventListener("blur", draw.release);
    }
    if (draw.pointer || draw.burst) events.removeEventListener("pointerdown", point);
    motion.removeEventListener("change", reduceMotion);
    window.removeEventListener("resize", resize);
    if (draw.idleOnly) {
      window.clearTimeout(idleTimer);
      for (const name of activity) document.removeEventListener(name, wake, { capture: true });
    } else document.removeEventListener("visibilitychange", sync);
    draw.reset?.();
    removeDemo?.();
    cancelAnimationFrame(frame);
    canvas.remove();
    if (staticHost && host.style.position === "relative") host.style.position = position;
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
      if (draw.idleOnly) wake();
      sync();
    },
  };
}
