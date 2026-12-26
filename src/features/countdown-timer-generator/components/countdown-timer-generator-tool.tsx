"use client";

import { useEffect, useState } from "react";
import { CopyIcon, DownloadIcon, MonitorIcon, RotateCcwIcon, SmartphoneIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Locale } from "@/config/site";
import type { Messages } from "@/lib/i18n";
import { downloadBlob } from "@/features/image-studio/lib/output";
import { TimezonePicker } from "@/features/unix-timestamp-converter/components/timezone-picker";
import { localTimeZone } from "@/features/unix-timestamp-converter/lib/timezones";
import { deadline, languages, themes, validate, wallTime, type Timer } from "../lib/timer";
import { documentHtml, generate } from "../lib/generate";

type Props = { locale: Locale; labels: Messages["countdownTimerGenerator"] };
const field = "grid min-w-0 gap-1.5";
const select = "h-10 w-full rounded-lg border bg-card px-3";
const hint = "text-xs leading-5 text-muted-foreground";
const card = "grid min-w-0 gap-4 rounded-3xl border bg-card p-5 shadow-sm";

export function CountdownTimerGeneratorTool(props: Props) {
  const [start, setStart] = useState(0);
  useEffect(() => {
    const id = requestAnimationFrame(() => setStart(Date.now()));
    return () => cancelAnimationFrame(id);
  }, []);
  return start ? <Editor {...props} start={start} /> : <div className="min-h-[640px]" aria-busy />;
}

function Editor({ locale, labels: l, start }: Props & { start: number }) {
  const zone = localTimeZone();
  const initial: Timer = {
    mode: "fixed", zone, date: wallTime(start + 604800000, zone), minutes: 30,
    campaign: "event-" + start.toString(36), heading: l.launch, message: l.launched,
    lang: locale, layout: "inline", mount: "", colors: themes.midnight, flip: true,
    effect: "confetti", button: l.cta, url: "",
  };
  const [c, setConfig] = useState(initial);
  const [test, setTest] = useState(false);
  const [mobile, setMobile] = useState(false);
  const [status, setStatus] = useState("");
  const error = validate(c);
  const code = error ? "" : generate(c);
  const end = c.mode === "fixed" ? deadline(c.date, c.zone) : null;

  function update(change: Partial<Timer>) {
    setConfig({ ...c, ...change });
    setTest(false);
    setStatus("");
  }

  return (
    <div className="grid min-w-0 items-start gap-5 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
      <div className="grid min-w-0 gap-5 text-sm font-medium">
        <section className={card}>
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold">{l.schedule}</h2>
            <Button variant="ghost" size="sm" onClick={() => { update(initial); setMobile(false); }}>
              <RotateCcwIcon />{l.reset}
            </Button>
          </div>
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-muted p-1">
            {(["fixed", "personal"] as const).map(mode =>
              <Button key={mode} data-testid={"cd-" + mode} aria-pressed={mode === c.mode}
                variant={mode === c.mode ? "default" : "ghost"} onClick={() => update({ mode })}>{l[mode]}</Button>)}
          </div>
          {c.mode === "fixed" ? <>
            <label className={field}>{l.date}
              <Input type="datetime-local" className="h-10" value={c.date} onChange={e => update({ date: e.target.value })} />
            </label>
            <div className="flex flex-wrap gap-2">
              {(["tomorrow", "week", "year"] as const).map(key =>
                <Button key={key} size="sm" variant="outline" onClick={() => {
                  const now = Date.now();
                  update({ date: key === "year" ? (Number(wallTime(now, c.zone).slice(0, 4)) + 1) + "-01-01T00:00"
                    : wallTime(now + (key === "week" ? 7 : 1) * 86400000, c.zone) });
                }}>{l[key]}</Button>)}
            </div>
            <div className={field}>
              <label htmlFor="ts-zone">{l.zone}</label>
              <TimezonePicker className={select} labels={l} value={c.zone} onChange={zone => update({ zone })} />
              {end !== null && <p className={hint}>{c.zone === "local" ? l.localHint :
                l.instant + " " + wallTime(end, "UTC").replace("T", " ")}</p>}
              {end !== null && end <= start && <p className="text-amber-700 dark:text-amber-300">{l.past}</p>}
            </div>
          </> : <>
            <label className={field}>{l.minutes}
              <Input type="number" min={1} max={525600} value={c.minutes || ""} onChange={e => update({ minutes: Number(e.target.value) })} />
            </label>
            <label className={field}>{l.campaign}
              <Input data-testid="cd-id" maxLength={64} value={c.campaign} onChange={e => update({ campaign: e.target.value })} />
            </label>
            <p className={hint}>{l.storage}</p>
          </>}
        </section>
        <section className={card}>
          <h2 className="text-lg font-bold">{l.look}</h2>
          <div className="grid grid-cols-2 gap-2">
            {(["flip", "plain"] as const).map(style =>
              <Button key={style} variant={c.flip === (style === "flip") ? "secondary" : "outline"}
                aria-pressed={c.flip === (style === "flip")} onClick={() => update({ flip: style === "flip" })}>{l[style]}</Button>)}
          </div>
          <fieldset className="grid grid-cols-4 gap-2">
            <legend className="mb-2">{l.theme}</legend>
            {(Object.keys(themes) as (keyof typeof themes)[]).map(key =>
              <button key={key} className="cursor-pointer rounded-xl py-2 text-xs aria-pressed:ring-2 aria-pressed:ring-primary aria-pressed:ring-offset-2"
                aria-pressed={c.colors === themes[key]} style={{ background: themes[key].bg, color: themes[key].fg }}
                onClick={() => update({ colors: themes[key] })}>
                <span className="block text-xl font-bold" style={{ color: themes[key].accent }}>09</span>{l[key]}
              </button>)}
          </fieldset>
          <div className="grid grid-cols-3 gap-3">
            {(["bg", "fg", "accent"] as const).map(k =>
              <label className={field} key={k}>{l[k]}
                <Input type="color" className="cursor-pointer p-1" value={c.colors[k]}
                  onChange={e => update({ colors: { ...c.colors, [k]: e.target.value } })} />
              </label>)}
          </div>
          <label className={field}>{l.layout}
            <select className={select} value={c.layout} onChange={e => update({ layout: e.target.value as Timer["layout"] })}>
              {(["inline", "top", "bottom", "left", "right"] as const).map(k => <option key={k} value={k}>{l[k]}</option>)}
            </select>
          </label>
          {c.layout === "inline" && <label className={field}>{l.mount}
            <Input value={c.mount} placeholder="countdown" onChange={e => update({ mount: e.target.value })} />
          </label>}
        </section>
        <section className={card}>
          <h2 className="text-lg font-bold">{l.content}</h2>
          <label className={field}>{l.language}
            <select className={select} value={c.lang} onChange={e => update({ lang: e.target.value as Timer["lang"] })}>
              {Object.entries(languages).map(([key, [name]]) => <option key={key} value={key}>{name}</option>)}
            </select>
          </label>
          <label className={field}>{l.titleText}
            <Input value={c.heading} maxLength={150} onChange={e => update({ heading: e.target.value })} />
          </label>
          <label className={field}>{l.finish}
            <select className={select} value={c.effect} onChange={e => update({ effect: e.target.value as Timer["effect"] })}>
              {(["confetti", "fireworks", "none", "hide"] as const).map(k => <option key={k} value={k}>{l[k]}</option>)}
            </select>
          </label>
          {c.effect !== "hide" && <label className={field}>{l.endMessage}
            <Input data-testid="cd-message" value={c.message} maxLength={150} onChange={e => update({ message: e.target.value })} />
          </label>}
          <label className={field}>{l.url}
            <Input data-testid="cd-url" value={c.url} placeholder="https://" onChange={e => update({ url: e.target.value })} />
          </label>
          {c.url && <label className={field}>{l.button}
            <Input value={c.button} maxLength={60} onChange={e => update({ button: e.target.value })} />
          </label>}
        </section>
      </div>
      <div className="grid min-w-0 gap-5 lg:sticky lg:top-20">
        <section className="min-w-0 overflow-hidden rounded-3xl border bg-card shadow-sm">
          <div className="flex flex-wrap items-center gap-2 p-4">
            <h2 className="mr-auto text-lg font-bold">{l.preview}</h2>
            <Button size="icon" aria-label={l.desktop} variant={mobile ? "ghost" : "secondary"} aria-pressed={!mobile} onClick={() => setMobile(false)}><MonitorIcon /></Button>
            <Button size="icon" aria-label={l.mobile} variant={mobile ? "secondary" : "ghost"} aria-pressed={mobile} onClick={() => setMobile(true)}><SmartphoneIcon /></Button>
            <Button size="sm" variant="outline" data-testid="cd-test" disabled={!!error} onClick={() => setTest(!test)}>{test ? l.restore : l.test}</Button>
          </div>
          <div className="grid min-h-[354px] place-items-center border-y bg-muted p-3 [background-image:radial-gradient(#8798ba40_1px,transparent_1px)] [background-size:14px_14px]">
            {error ? <p role="alert" className="p-4 text-sm text-destructive">{l[error]}</p> :
              <iframe sandbox="allow-scripts" title={l.preview} srcDoc={documentHtml(c, test ? "test" : "live")}
                className={"h-[330px] w-full " + (mobile ? "max-w-[350px] rounded-2xl bg-muted ring-4 ring-slate-600" : "")} />}
          </div>
          {test && <p className="p-3 text-sm" role="status">{l.demo}</p>}
        </section>
        <section className={card}>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="mr-auto text-lg font-bold">{l.code}</h2>
            <Button variant="outline" disabled={!!error} data-testid="cd-download" onClick={() =>
              downloadBlob(new Blob([documentHtml(c)], { type: "text/html;charset=utf-8" }), "countdown.html")}>
              <DownloadIcon />{l.download}
            </Button>
            <Button disabled={!!error} data-testid="cd-copy" onClick={async () => {
              try { await navigator.clipboard.writeText(code); setStatus(l.copied); }
              catch { setStatus(l.manual); }
            }}><CopyIcon />{l.copy}</Button>
          </div>
          {status && <p role="status" className="text-sm">{status}</p>}
          <textarea readOnly aria-label={l.code} data-testid="cd-code" value={code} dir="ltr" spellCheck={false}
            className="h-32 w-full rounded-xl bg-slate-950 p-4 font-mono text-xs leading-5 text-emerald-200" onFocus={e => e.target.select()} />
          <p className="text-sm leading-6">{l.install}</p>
          <p className={hint}>{l.caution}</p>
        </section>
      </div>
    </div>
  );
}
