import { useLayoutEffect, useRef, useState } from "react";
import { Pause, Play, RotateCcw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ranges } from "@/features/effects/catalog";
import { mount, type Settings } from "@/features/effects/runtime";
import { snowfall } from "@/features/effects/snow";

export default function SnowPreview({ defaults, fields, close }: {
  defaults: Settings;
  fields: Record<keyof typeof ranges, string>;
  close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const scene = useRef<HTMLDivElement>(null);
  const instance = useRef<ReturnType<typeof mount> | null>(null);
  const initial = useRef(defaults);
  const [settings, setSettings] = useState(defaults);
  const [paused, setPaused] = useState(() => matchMedia("(prefers-reduced-motion: reduce)").matches);

  useLayoutEffect(() => {
    const element = dialog.current!;
    element.showModal();
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const stop = () => { if (motion.matches) setPaused(true); };
    motion.addEventListener("change", stop);
    instance.current = mount(scene.current!, snowfall(), initial.current);
    return () => {
      instance.current?.destroy();
      motion.removeEventListener("change", stop);
      element.close();
    };
  }, []);
  useLayoutEffect(() => instance.current?.update(settings), [settings]);
  useLayoutEffect(() => instance.current?.pause(paused), [paused]);

  return (
    <dialog ref={dialog} aria-labelledby="snow-title" onCancel={event => { event.preventDefault(); close(); }}
      className="m-auto max-h-[94dvh] w-[calc(100%-1.5rem)] max-w-2xl rounded-2xl border bg-card p-0 text-foreground shadow-2xl backdrop:bg-slate-950/50 backdrop:backdrop-blur-sm">
      <header className="flex items-center justify-between px-4 py-3 sm:px-6">
        <h2 id="snow-title" className="text-lg font-bold">飘雪预览</h2>
        <Button variant="ghost" size="icon" aria-label="关闭预览" onClick={close}><X /></Button>
      </header>
      <div ref={scene} aria-hidden className="relative h-[clamp(10rem,32dvh,18rem)] overflow-hidden bg-linear-to-b from-[#081935] via-[#24588c] to-[#a0bee0]">
        <svg viewBox="0 0 680 280" preserveAspectRatio="xMidYMid slice" className="size-full">
          <circle cx="463" cy="80" r="57" fill="#bcf6ff" opacity=".06" />
          <circle cx="463" cy="80" r="38" fill="#bcf6ff" opacity=".12" />
          <circle cx="463" cy="80" r="25" fill="#fff6da" />
          <path fill="#6592bd" d="M0 134 96 90 210 171 317 112 412 169 559 106 680 167V280H0Z" />
          <path fill="#accfe8" d="m251 149 66-37 63 38-54-21 7 14-24-16zM480 140l79-34 56 29-57-16 5 9-15-9z" />
          <path fill="#234976" d="M0 143Q167 124 334 211Q521 150 680 142V280H0Z" />
          <path fill="#87acd0" d="M0 194Q195 164 437 234L680 190V280H0Z" />
          <path fill="#11284a" d="M291 222v-34l28-22 28 22v34zM347 188h38v34h-38z" />
          <path fill="#cee7fc" d="m281 191 36-30h41l36 30h-48l-28-22-29 24z" />
          <path fill="#ffc675" d="M311 194h6v12h-6zm9 0h6v12h-6zm34 2h8v9h-8zm14 0h8v9h-8z" />
          <path fill="#b5d4ed" d="M0 263Q254 185 510 237L680 212V280H0Z" />
          <path fill="#18365b" d="M0 204Q244 307 680 182V280H0Z" />
          {[36, 95, 141, 168, 211, 246, 431, 477, 526, 576, 619, 658].map((x, i) =>
            <path key={x} fill="#0e2442" transform={`translate(${x} 270) scale(${0.42 + (i * 7 % 5) * 0.14})`}
              d="M0-160l-22 57 12-4-25 54 15-5-28 58h96L20-58l15 5-25-54 12 4Z" />)}
          <path fill="#0e2442" d="M0 219Q295 300 680 222V280H0Z" />
        </svg>
      </div>
      <div className="grid grid-cols-2 gap-x-4 gap-y-3 p-4 sm:gap-x-7 sm:p-6">
        <label className="flex items-center justify-between gap-2 font-medium">颜色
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
        <span className="mr-auto text-xs text-muted-foreground">仅供预览</span>
        <Button variant="outline" className="h-10" onClick={() => setSettings(defaults)}><RotateCcw />重置</Button>
        <Button className="h-10" onClick={() => setPaused(!paused)}>{paused ? <><Play />播放</> : <><Pause />暂停</>}</Button>
      </footer>
    </dialog>
  );
}
