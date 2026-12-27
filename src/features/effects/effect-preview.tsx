import { useLayoutEffect, useRef, useState } from "react";
import { Pause, Play, RotateCcw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Locale } from "@/config/site";
import { ranges, type effects } from "./catalog";
import { mount, type Settings } from "./runtime";
import { snowfall } from "./snow";
import { cherryBlossoms, confetti, starTrail } from "./free";
import { fireworks } from "./fireworks";
import { glassRain } from "./glass-rain";

const renderers = { snow: snowfall, "cherry-blossoms": cherryBlossoms, confetti, "star-trail": starTrail, fireworks, "glass-rain": glassRain };

export default function EffectPreview({ item, locale, close }: {
  item: typeof effects[number];
  locale: Locale;
  close: () => void;
}) {
  const zh = locale === "zh";
  const fields = zh ? { density: "密度", speed: "速度", size: "尺寸", opacity: "不透明度", seed: "随机种子" }
    : { density: "Density", speed: "Speed", size: "Size", opacity: "Opacity", seed: "Seed" };
  const draw = useRef<ReturnType<typeof fireworks> | null>(null);
  const { slug, defaults } = item;
  const dialog = useRef<HTMLDialogElement>(null);
  const scene = useRef<HTMLDivElement>(null);
  const instance = useRef<ReturnType<typeof mount> | null>(null);
  const initial = useRef(defaults);
  const [settings, setSettings] = useState<Settings>(defaults);
  const [paused, setPaused] = useState(() => matchMedia("(prefers-reduced-motion: reduce)").matches);

  useLayoutEffect(() => {
    const element = dialog.current!;
    element.showModal();
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const stop = () => { if (motion.matches) setPaused(true); };
    motion.addEventListener("change", stop);
    draw.current = renderers[slug]();
    instance.current = mount(scene.current!, draw.current, initial.current);
    return () => {
      instance.current?.destroy();
      motion.removeEventListener("change", stop);
      element.close();
    };
  }, [slug]);
  useLayoutEffect(() => instance.current?.update(settings), [settings]);
  useLayoutEffect(() => instance.current?.pause(paused), [paused]);

  return (
    <dialog ref={dialog} aria-labelledby="effect-title" onCancel={event => { event.preventDefault(); close(); }}
      className="m-auto max-h-[94dvh] w-[calc(100%-1.5rem)] max-w-2xl rounded-2xl border bg-card p-0 text-foreground shadow-2xl backdrop:bg-slate-950/50 backdrop:backdrop-blur-sm">
      <header className="flex items-center justify-between px-4 py-3 sm:px-6">
        <h2 id="effect-title" className="text-lg font-bold">{item.name[locale]}{zh ? "预览" : " preview"}</h2>
        <Button variant="ghost" size="icon" aria-label={zh ? "关闭预览" : "Close preview"} onClick={close}><X /></Button>
      </header>
      <div ref={scene} className="relative h-[clamp(10rem,32dvh,18rem)] overflow-hidden bg-cover bg-center"
        style={{ backgroundColor: item.preview, backgroundImage: `url(/data/scenes/${slug}.webp)` }}>
        {slug === "fireworks" && <button type="button" disabled={paused}
          className="absolute inset-0 cursor-crosshair focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white"
          aria-label={zh ? "燃放烟花" : "Launch fireworks"}
          onClick={e => { if (!e.detail) draw.current?.burst?.(0.5, 0.36); }} />}
        {(slug === "star-trail" || slug === "fireworks") && <span className="pointer-events-none absolute inset-x-0 bottom-3 mx-auto w-fit rounded-full bg-black/50 px-3 py-1 text-center text-xs text-white">
          {slug === "star-trail" ? (zh ? "移动鼠标或点按画面" : "Move the pointer or tap") : (zh ? "点按画面燃放烟花" : "Tap to launch fireworks")}
        </span>}
      </div>
      <div className="grid grid-cols-2 gap-x-4 gap-y-3 p-4 sm:gap-x-7 sm:p-6">
        <label className="flex items-center justify-between gap-2 font-medium">{zh ? "颜色" : "Color"}
          <span className="ml-auto hidden font-mono text-xs text-muted-foreground sm:block">{settings.color}</span>
          <input type="color" className="h-10 w-12 cursor-pointer rounded-lg border p-1" value={settings.color}
            onChange={e => setSettings({ ...settings, color: e.target.value })} />
        </label>
        {(Object.keys(fields) as (keyof typeof fields)[]).map(key => (
          <label key={key} className="grid min-w-0 gap-1 font-medium">
            <span className="flex justify-between">{fields[key]}<span className="tabular-nums text-primary">{settings[key]}{key === "opacity" && "%"}</span></span>
            <input type="range" className="h-6 w-full cursor-pointer accent-primary" min={ranges[key][0]} max={ranges[key][1]}
              value={settings[key]} onChange={e => setSettings({ ...settings, [key]: e.target.valueAsNumber })} />
          </label>
        ))}
      </div>
      <footer className="sticky bottom-0 flex items-center justify-end gap-2 border-t bg-card px-4 py-3 sm:px-6">
        <span className="mr-auto text-xs text-muted-foreground">{zh ? "仅供预览" : "Preview only"}</span>
        <Button variant="outline" className="h-10" onClick={() => setSettings(defaults)}><RotateCcw />{zh ? "重置" : "Reset"}</Button>
        <Button className="h-10" onClick={() => setPaused(!paused)}>{paused ? <><Play />{zh ? "播放" : "Play"}</> : <><Pause />{zh ? "暂停" : "Pause"}</>}</Button>
      </footer>
    </dialog>
  );
}
