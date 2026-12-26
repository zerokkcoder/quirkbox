"use client";

import { useRef, useState } from "react";
import { ArrowDownRightIcon, CopyIcon, DownloadIcon, FileUpIcon, LeafIcon, RotateCcwIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Locale } from "@/config/site";
import type { Messages } from "@/lib/i18n";
import { downloadBlob } from "@/features/image-studio/lib/output";
import { estimate, maxHarBytes, readHar, swdRate } from "../lib/carbon";

const factors = { swd: swdRate, baseline: 358 };
const initial = { size: "2.5", views: "10000", reduction: 50, unit: "MB", factor: "swd", custom: "358" } as const;
const methodUrl = "https://sustainablewebdesign.org/estimating-digital-emissions/";
const control = "h-11 rounded-xl border border-input bg-card px-3 text-base font-medium tabular-nums";

export function WebsiteCarbonCalculatorTool({ labels: l, locale }: {
  labels: Messages["websiteCarbonCalculator"];
  locale: Locale;
}) {
  const [size, setSize] = useState<string>(initial.size);
  const [unit, setUnit] = useState<string>(initial.unit);
  const [views, setViews] = useState<string>(initial.views);
  const [reduction, setReduction] = useState<number>(initial.reduction);
  const [factor, setFactor] = useState<keyof typeof factors | "custom">("swd");
  const [custom, setCustom] = useState<string>(initial.custom);
  const [har, setHar] = useState<ReturnType<typeof readHar>>();
  const [source, setSource] = useState(l.example);
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  const rate = factor === "custom" ? Number(custom) : factors[factor];
  const mb = Number(size) / (unit === "KB" ? 1000 : 1);
  const result = views.trim() ? estimate(mb, Number(views), rate, reduction) : null;
  const fmt = new Intl.NumberFormat(locale, { maximumFractionDigits: 3 });
  const num = (n: number) => n > 0 && n < 0.001 ? n.toExponential(2) : fmt.format(n);
  const mass = (g: number) => g >= 1e6 ? num(g / 1e6) + " t" : g >= 1000 ? num(g / 1000) + " kg" : num(g) + " g";
  const weight = (n: number) => n < 1 ? num(n * 1000) + " KB" : num(n) + " MB";
  const model = factor === "swd" ? "SWD v4" : factor === "baseline" ? l.baseline : l.custom;
  const resources = har ? (Object.keys(har.sizes) as (keyof typeof har.sizes)[])
    .filter(k => har.sizes[k] > 0).sort((a, b) => har.sizes[b] - har.sizes[a]) : [];
  const counts = har ? `${l.requests} ${har.requests} · ${l.approx} ${har.approximate} · ${l.skipped} ${har.skipped}` : "";
  const report = result ? [
    l.title + " · StarRudder", l.source + " · " + source, counts,
    l.weight + " · " + size + " " + unit, l.views + " · " + views,
    l.factor + " · " + model + " · " + rate + " g CO₂e/GB",
    l.perView + " · " + mass(result.perView) + " CO₂e", l.monthly + " · " + mass(result.monthly) + " CO₂e",
    l.annual + " · " + mass(result.annual) + " CO₂e", l.reduce + " · " + reduction + "%",
    l.target + " · " + weight(result.targetMb) + " · " + mass(result.target) + " CO₂e",
    l.saved + " · " + mass(result.saved) + " CO₂e", l.traffic + " · " + num(result.savedGB) + " GB",
    ...resources.map(k => l[k] + " · " + har!.sizes[k] + " B"), l.note,
  ].filter(Boolean).join("\n") : "";

  async function importFile(file: File) {
    setLoading(true);
    setStatus("");
    try {
      if (file.size > maxHarBytes) throw Error();
      const parsed = readHar(await file.text());
      setHar(parsed);
      setSource("HAR");
      setUnit("MB");
      setSize(String(parsed.total / 1e6));
    } catch {
      setStatus(l.bad);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="grid min-w-0 gap-5">
      <div className="grid min-w-0 items-start gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <fieldset disabled={loading} className="grid min-w-0 gap-5 rounded-3xl border bg-card p-5 shadow-sm sm:p-6">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-bold">{l.inputs}</h2>
            <Button variant="ghost" size="sm" data-testid="wc-reset" onClick={() => {
              setSize(initial.size); setUnit(initial.unit); setViews(initial.views); setReduction(initial.reduction);
              setFactor(initial.factor); setCustom(initial.custom); setHar(undefined); setSource(l.example); setStatus("");
            }}><RotateCcwIcon />{l.reset}</Button>
          </div>
          <div className="grid gap-2">
            <div className="flex flex-wrap items-center justify-between gap-1 text-sm">
              <label className="font-medium" htmlFor="wc-size">{l.weight}</label>
              <span className="text-xs text-muted-foreground">{source}</span>
            </div>
            <div className="flex gap-2">
              <Input id="wc-size" data-testid="wc-size" className={control} type="number" min="0" step="any" value={size}
                onChange={e => { setSize(e.target.value); setHar(undefined); setSource(l.manual); setStatus(""); }} />
              <select className={control} value={unit} aria-label={l.unit} data-testid="wc-unit" onChange={e => {
                if (size) setSize(String(Number((mb * (e.target.value === "KB" ? 1000 : 1)).toPrecision(15))));
                setUnit(e.target.value);
              }}>
                <option>MB</option><option>KB</option>
              </select>
            </div>
          </div>
          <label className="grid gap-2 text-sm font-medium">{l.views}
            <Input type="number" min="0" step="1" className={control} value={views} data-testid="wc-views" onChange={e => setViews(e.target.value)} />
          </label>
          <label className="grid gap-2 text-sm font-medium">{l.factor}
            <select className={control + " w-full min-w-0"} data-testid="wc-model" value={factor}
              onChange={e => setFactor(e.target.value as typeof factor)}>
              <option value="swd">SWD v4 · 148.2 g/GB</option>
              <option value="baseline">{l.baseline} · 358 g/GB</option>
              <option value="custom">{l.custom}</option>
            </select>
          </label>
          {factor === "custom" && <label className="grid gap-2 text-sm font-medium">{l.rate}
            <Input className={control} type="number" step="any" min="0" value={custom} data-testid="wc-rate" onChange={e => setCustom(e.target.value)} />
          </label>}
          <div className="rounded-2xl border border-dashed bg-muted/40 p-4">
            <input hidden type="file" accept=".har,.json,application/json" ref={picker} data-testid="wc-file" onChange={e => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) void importFile(file);
            }} />
            <Button variant="outline" className="w-full" onClick={() => picker.current?.click()}><FileUpIcon />{loading ? l.reading : l.har}</Button>
            <p className="mt-2 text-xs leading-5 text-muted-foreground">{l.hint}</p>
            {status === l.bad && <p role="alert" className="mt-2 text-sm text-destructive">{status}</p>}
          </div>
        </fieldset>

        {!result ? <p role="alert" data-testid="wc-error" className="rounded-2xl border border-destructive/40 bg-card p-6 text-destructive">{l.error}</p> :
          <section className="min-w-0 overflow-hidden rounded-3xl border bg-card shadow-sm">
            <div className="relative overflow-hidden bg-linear-to-br from-[#0b3437] via-[#10514d] to-[#14725f] p-5 text-white sm:p-7">
              <div aria-hidden className="absolute -top-24 -right-24 size-72 rounded-full border border-white/10 shadow-[0_0_0_26px_#ffffff06,0_0_0_54px_#ffffff06,0_0_0_84px_#ffffff06]" />
              <div className="relative flex items-center gap-2 text-sm font-medium text-emerald-100"><LeafIcon className="size-5" />{l.annual}</div>
              <div className="relative my-4 flex flex-wrap items-baseline gap-2" aria-live="polite" aria-atomic="true">
                <strong className="text-4xl tracking-tight wrap-anywhere tabular-nums sm:text-5xl" data-testid="wc-annual">{mass(result.annual)}</strong>
                <span className="text-lg text-emerald-100">CO₂e</span>
              </div>
              <dl className="relative grid grid-cols-2 gap-3 border-t border-white/20 pt-4">
                {[[l.perView, mass(result.perView)], [l.monthly, mass(result.monthly)]].map(([label, value]) =>
                  <div key={label}><dt className="text-xs text-emerald-100">{label}</dt><dd className="mt-1 font-semibold wrap-anywhere tabular-nums">{value} CO₂e</dd></div>)}
              </dl>
            </div>
            <div className="grid gap-4 p-5 sm:p-6">
              <label className="grid gap-2 text-sm font-semibold">
                <span className="flex items-center justify-between">{l.reduce}<span className="text-lg text-emerald-700 dark:text-emerald-300">{reduction}%</span></span>
                <input type="range" className="h-5 w-full cursor-pointer accent-emerald-700 dark:accent-emerald-400" data-testid="wc-reduce"
                  min={0} max={100} value={reduction} onChange={e => setReduction(Number(e.target.value))} />
              </label>
              <div className="grid gap-3" role="group" aria-label={l.compare}>
                {[[l.now, weight(mb), mass(result.annual)], [l.target, weight(result.targetMb), mass(result.target)]].map(([label, amount, impact], i) =>
                  <div key={label}>
                    <div className="mb-1.5 flex flex-wrap justify-between gap-1 text-sm"><span>{label} · {amount}</span><strong>{impact} CO₂e</strong></div>
                    <div className="h-2 rounded-full bg-muted"><div className={"h-full rounded-full motion-safe:transition-[width] " + (i ? "bg-emerald-500" : "bg-slate-400")}
                      style={{ width: (result.annual ? (i ? 100 - reduction : 100) : 0) + "%" }} /></div>
                  </div>)}
              </div>
              <div className="grid gap-3 rounded-2xl bg-emerald-500/10 p-4 text-emerald-900 sm:grid-cols-2 dark:text-emerald-200">
                <div><p className="flex items-center gap-1 text-xs"><ArrowDownRightIcon className="size-4" />{l.saved}</p>
                  <strong className="text-lg" data-testid="wc-saved">{mass(result.saved)} CO₂e</strong></div>
                <div><p className="text-xs leading-4">{l.traffic}</p><strong className="text-lg">{num(result.savedGB)} GB</strong></div>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button disabled={loading} data-testid="wc-copy" onClick={async () => {
                  try { await navigator.clipboard.writeText(report); setStatus(l.copied); } catch { setStatus(l.failed); }
                }}><CopyIcon />{l.copy}</Button>
                <Button disabled={loading} variant="outline" data-testid="wc-download" onClick={() =>
                  downloadBlob(new Blob([report], { type: "text/plain;charset=utf-8" }), "website-carbon.txt")}><DownloadIcon />{l.download}</Button>
              </div>
              {status && status !== l.bad && <p role="status" className="text-sm">{status}</p>}
            </div>
          </section>}
      </div>

      {har && <section data-testid="wc-breakdown" className="grid gap-4 rounded-3xl border bg-card p-5 sm:p-6">
        <h2 className="text-lg font-bold">{l.breakdown}</h2>
        <p className="text-sm text-muted-foreground">{counts}</p>
        {resources.map(k => <div key={k} className="grid grid-cols-[5rem_1fr] items-center gap-2 text-sm sm:grid-cols-[7rem_1fr_12rem]">
          <span>{l[k]}</span>
          <div className="h-2 rounded-full bg-muted"><div className="h-full rounded-full bg-teal-600" style={{ width: har.sizes[k] / har.total * 100 + "%" }} /></div>
          <span className="text-right tabular-nums max-sm:col-span-2">{weight(har.sizes[k] / 1e6)} · {num(har.sizes[k] / har.total * 100)}%</span>
        </div>)}
        <p className="rounded-xl bg-muted p-4 text-sm"><strong>{l.priority} · {l[resources[0]]}</strong> {l[`${resources[0]}Tip`]}</p>
        <p className="text-xs text-muted-foreground">{l.scope}</p>
      </section>}
      <div className="text-sm leading-6 text-muted-foreground">
        <p>{l.note}</p>
        <details className="mt-2">
          <summary className="cursor-pointer font-semibold text-primary">{l.method}</summary>
          <p className="mt-2">{l.math}</p>
          <p>{l.swd} <a className="underline" href={methodUrl}>SWD v4</a></p>
          <p>{l.legacy}</p>
        </details>
      </div>
    </div>
  );
}
