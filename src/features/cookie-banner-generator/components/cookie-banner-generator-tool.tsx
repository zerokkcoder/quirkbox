"use client";

import { useState } from "react";
import { CheckIcon, CopyIcon, DownloadIcon, MonitorIcon, RotateCcwIcon, SmartphoneIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Locale } from "@/config/site";
import type { Messages } from "@/lib/i18n";
import { downloadBlob } from "@/features/image-studio/lib/output";
import { categories, generate, validSettings, type Settings } from "../lib/generate";
import languages from "../lib/languages.json";

const background = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'">
<style>
body{margin:0;background:#eff3fa;font:600 15px system-ui;color:#1c3458}
header{background:#fff;padding:15px 6%;display:flex;align-items:center;gap:10px}
i{display:block;background:#4363cf;border-radius:50%;width:22px;height:22px}
main{padding:7%}b{display:block;background:#cbd6e9;border-radius:6px;height:10px;width:75%;margin:12px 0}
b:first-child{height:26px;width:52%;background:#8d9fbd}b:nth-child(3){width:43%}
article{display:flex;gap:4%;margin-top:32px}aside{width:48%;height:148px;border-radius:16px;background:linear-gradient(135deg,#ceddfb,#a6b9ec)}
aside+aside{background:linear-gradient(35deg,#b7e2dc,#e0f6eb)}
</style><header><i></i>example.com</header><main><b></b><b></b><b></b><article><aside></aside><aside></aside></article></main>`;

export function CookieBannerGeneratorTool({ locale, labels: l }: {
  locale: Locale;
  labels: Messages["cookieBannerGenerator"];
}) {
  const initial: Settings = {
    text: languages.find(item => item.lang === locale)!,
    enabled: ["analytics", "preferences"], layout: "right", color: "#3059cc",
    dark: false, url: "", days: 180, google: false,
  };
  const [config, setConfig] = useState(initial);
  const [mobile, setMobile] = useState(false);
  const [revision, setRevision] = useState(0);
  const [status, setStatus] = useState("");
  const valid = validSettings(config);
  const code = valid ? generate(config) : "";

  function update(change: Partial<Settings>) {
    setConfig({ ...config, ...change });
    setStatus("");
  }

  return (
    <div className="grid min-w-0 items-start gap-5 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
      <div className="grid min-w-0 gap-4 rounded-3xl border bg-card p-5 text-sm font-medium shadow-sm sm:p-6">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold">{l.content}</h2>
          <Button variant="ghost" size="sm" onClick={() => { update(initial); setRevision(n => n + 1); setMobile(false); }}>
            <RotateCcwIcon />{l.reset}
          </Button>
        </div>
        <label className="grid gap-1.5">{l.language}
          <select className="h-10 rounded-lg border bg-card px-3" value={config.text.lang} data-testid="cb-lang"
            onChange={e => update({ text: languages.find(item => item.lang === e.target.value)! })}>
            {languages.map(item => <option key={item.lang} value={item.lang}>{item.name}</option>)}
          </select>
        </label>
        <label className="grid gap-1.5">{l.heading}
          <Input className="h-10" data-testid="cb-heading" value={config.text.heading} maxLength={120}
            onChange={e => update({ text: { ...config.text, heading: e.target.value } })} />
        </label>
        <label className="grid gap-1.5">{l.message}
          <textarea rows={3} className="rounded-lg border bg-transparent p-3 font-normal" value={config.text.message}
            maxLength={1200} onChange={e => update({ text: { ...config.text, message: e.target.value } })} />
        </label>
        <div className="grid grid-cols-2 gap-3">
          {(["reject", "accept"] as const).map(k => <label key={k} className="grid min-w-0 gap-1.5">{l[k]}
            <Input value={config.text[k]} maxLength={48} onChange={e => update({ text: { ...config.text, [k]: e.target.value } })} />
          </label>)}
        </div>
        <label className="grid gap-1.5">{l.url}
          <Input value={config.url} placeholder="/privacy" data-testid="cb-url" maxLength={2048}
            onChange={e => update({ url: e.target.value.trim() })} />
        </label>
        <fieldset className="flex flex-wrap gap-2 border-t pt-3">
          <legend className="pr-3 font-semibold">{l.purposes}</legend>
          {categories.map(key => (
            <label key={key} className="flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 has-checked:border-primary/50 has-checked:bg-primary/5">
              <input type="checkbox" className="size-4 accent-primary" checked={config.enabled.includes(key)}
                onChange={e => update({ enabled: categories.filter(k => k === key ? e.target.checked : config.enabled.includes(k)) })} />
              {initial.text[key]}
            </label>
          ))}
        </fieldset>
        {config.enabled.map(key => (
          <label key={key} className="grid gap-1.5">{initial.text[key]}
            <Input value={config.text[key]} maxLength={180} onChange={e => update({ text: { ...config.text, [key]: e.target.value } })} />
          </label>
        ))}
        <label className="flex items-center justify-between gap-3">{l.days}
          <Input type="number" min="1" max="365" className="w-24" value={Number.isNaN(config.days) ? "" : config.days}
            onChange={e => update({ days: e.target.valueAsNumber })} />
        </label>
        <fieldset className="grid grid-cols-2 gap-2 border-t pt-3 sm:grid-cols-4">
          <legend className="pr-3 font-semibold">{l.style}</legend>
          {(["left", "right", "bar", "center"] as const).map(layout =>
            <button type="button" key={layout} aria-pressed={layout === config.layout} onClick={() => update({ layout })}
              className="grid cursor-pointer justify-items-center gap-2 rounded-xl border p-2 text-xs aria-pressed:border-primary aria-pressed:bg-primary/5">
              <span aria-hidden className="relative h-9 w-14 rounded-md bg-muted ring-1 ring-border">
                <span className={"absolute rounded-xs bg-primary " + ({
                  left: "bottom-1 left-1 h-3 w-5", right: "right-1 bottom-1 h-3 w-5",
                  bar: "inset-x-1 bottom-1 h-2", center: "inset-x-3 inset-y-2",
                })[layout]} />
              </span>{l[layout]}
            </button>)}
        </fieldset>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="flex items-center gap-2">{l.color}
            <input type="color" className="h-8 w-12 cursor-pointer" value={config.color} onChange={e => update({ color: e.target.value })} />
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" className="size-4 accent-primary" checked={config.dark} onChange={e => update({ dark: e.target.checked })} />{l.dark}
          </label>
        </div>
        <label className="flex items-center gap-2 border-t pt-4">
          <input type="checkbox" className="size-4 accent-primary" checked={config.google} data-testid="cb-google"
            onChange={e => update({ google: e.target.checked })} />Google Consent Mode v2
        </label>
        <p className="text-xs leading-5 font-normal text-muted-foreground">{l.google}</p>
      </div>

      <div className="grid min-w-0 gap-5">
        <section className="min-w-0 overflow-hidden rounded-3xl border bg-card shadow-sm">
          <div className="flex flex-wrap items-center gap-2 p-4 sm:px-5">
            <h2 className="mr-auto text-lg font-bold">{l.preview}</h2>
            <Button variant={mobile ? "ghost" : "secondary"} size="icon" aria-label={l.desktop} aria-pressed={!mobile} onClick={() => setMobile(false)}><MonitorIcon /></Button>
            <Button variant={mobile ? "secondary" : "ghost"} size="icon" aria-label={l.mobile} aria-pressed={mobile} onClick={() => setMobile(true)}><SmartphoneIcon /></Button>
            <Button variant="outline" size="sm" onClick={() => setRevision(n => n + 1)}><RotateCcwIcon />{l.again}</Button>
          </div>
          <div className="grid min-h-[400px] place-items-center border-y bg-muted p-3">
            {valid ? <iframe sandbox="allow-scripts" title={l.preview} key={revision}
              className={"h-[400px] w-full rounded-xl border " + (mobile ? "max-w-[350px] ring-4 ring-slate-600" : "")}
              srcDoc={background + generate(config, true)} /> :
              <p role="alert" data-testid="cb-invalid" className="max-w-sm p-3 text-sm text-destructive">{l.invalid}</p>}
          </div>
          <p className="px-5 py-3 text-xs text-muted-foreground">{l.isolated}</p>
        </section>
        <section className="grid min-w-0 gap-3 rounded-3xl border bg-card p-5 shadow-sm">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="mr-auto text-lg font-bold">{l.code}</h2>
            <Button variant="outline" data-testid="cb-download" disabled={!valid} onClick={() =>
              downloadBlob(new Blob(['<!doctype html><meta charset="utf-8">', code], { type: "text/html;charset=utf-8" }), "cookie-banner.html")}>
              <DownloadIcon />{l.download}
            </Button>
            <Button data-testid="cb-copy" disabled={!valid} onClick={async () => {
              try { await navigator.clipboard.writeText(code); setStatus(l.copied); }
              catch { setStatus(l.failed); }
            }}>{status === l.copied ? <CheckIcon /> : <CopyIcon />}{l.copy}</Button>
          </div>
          {status && <p role="status" className="text-sm">{status}</p>}
          <textarea aria-label={l.code} data-testid="cb-code" readOnly dir="ltr" spellCheck={false} value={code}
            className="h-36 w-full rounded-xl bg-slate-950 p-4 font-mono text-xs leading-5 text-emerald-200" onFocus={e => e.target.select()} />
          <p className="text-sm leading-6">{l.install}</p>
          <pre className="overflow-auto rounded-lg bg-muted p-3 text-xs leading-5">{config.enabled.map(k =>
            `<script type="text/plain" data-consent="${k}" src="/${k}.js"></script>`).join("\n")}</pre>
          <p className="text-xs leading-5 text-muted-foreground">{l.limits}</p>
        </section>
      </div>
    </div>
  );
}
