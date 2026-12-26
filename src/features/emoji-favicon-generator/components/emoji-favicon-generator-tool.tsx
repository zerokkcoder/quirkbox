"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeftIcon, ChevronRightIcon, CopyIcon, DicesIcon, DownloadIcon, RotateCcwIcon, SearchIcon, XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Locale } from "@/config/site";
import type { Messages } from "@/lib/i18n";
import { downloadBlob } from "@/features/image-studio/lib/output";
import { catalog, matches, type Choice } from "../lib/library";
import { drawIcon, exportIcon, fontName, resized, sizes } from "../lib/icons";

type Labels = Messages["emojiFaviconGenerator"];
const colors = ["", "#181b36", "#6248d4", "#2371e5", "#00a883", "#ffbc36", "#f05e72", "#ffffff"];
const pageSize = 48;

async function loadLibrary(locale: Locale) {
  const [local, other, messages] = await Promise.all([
    `${locale}/data`, locale === "zh" ? "en/data" : "zh/data", `${locale}/messages`,
  ].map(async path => {
    const response = await fetch(`/emoji-data/${path}.json`);
    if (!response.ok) throw Error("Emoji data");
    return response.json();
  }));
  const groups: { order: number; message: string }[] = messages.groups;
  return { ...catalog(local, other), groups };
}

export function EmojiFaviconGeneratorTool({ labels: l, locale }: { labels: Labels; locale: Locale }) {
  const [data, setData] = useState<Awaited<ReturnType<typeof loadLibrary>>>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [choice, setChoice] = useState<Choice>();
  const [search, setSearch] = useState("");
  const [group, setGroup] = useState(-1);
  const [page, setPage] = useState(0);
  useEffect(() => {
    let cancelled = false;
    const font = new FontFace(fontName, "url(/emoji-data/noto-color-emoji.woff2)");
    Promise.all([loadLibrary(locale), font.load()]).then(([library]) => {
      if (cancelled) return;
      document.fonts.add(font);
      setData(library);
      setChoice(library.families.get("🚀")?.[0]);
    }).catch(() => { if (!cancelled) setFailed(true); });
    return () => { cancelled = true; document.fonts.delete(font); };
  }, [attempt, locale]);

  const results = useMemo(() => data ? matches(data.rows, search, group) : [], [data, group, search]);
  if (!data || !choice) return (
    <div role="status" className="grid min-h-80 place-content-center gap-4 rounded-3xl border bg-card">
      {failed ? l.failed : l.loading}
      {failed && <Button onClick={() => { setFailed(false); setAttempt(n => n + 1); }}>{l.retry}</Button>}
    </div>
  );
  const variants = data.families.get(choice.base)!;
  const pages = Math.ceil(results.length / pageSize);
  function option(item: Choice) {
    return (
      <button type="button" key={item.hexcode} title={item.label} aria-label={item.label}
        data-emoji={item.emoji} aria-pressed={choice?.emoji === item.emoji} onClick={() => setChoice(item)}
        style={{ fontFamily: fontName }}
        className="grid aspect-square min-w-0 cursor-pointer place-items-center rounded-xl border border-transparent text-[clamp(1.1rem,5vw,1.65rem)] hover:bg-hover focus-visible:outline-2 focus-visible:outline-primary aria-pressed:border-primary aria-pressed:bg-primary/10">
        {item.emoji}
      </button>
    );
  }
  return (
    <div className="grid min-w-0 items-start gap-5 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
      <section className="grid min-w-0 gap-4 rounded-3xl border bg-card p-4 shadow-sm sm:p-6">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold">{l.library}</h2>
          <Button variant="outline" onClick={() => setChoice(data.rows[Math.floor(Math.random() * data.rows.length)])}>
            <DicesIcon />{l.random}
          </Button>
        </div>
        <div className="relative">
          <SearchIcon className="absolute top-3 left-3 size-4 text-muted-foreground" />
          <Input className="h-10 rounded-xl px-9" aria-label={l.search} data-testid="ef-search" placeholder={l.search} value={search}
            onChange={e => { setSearch(e.target.value); setPage(0); setGroup(-1); }} />
          {search && <Button className="absolute top-1 right-1" size="icon" variant="ghost" aria-label={l.clear}
            onClick={() => { setSearch(""); setPage(0); }}><XIcon /></Button>}
        </div>
        <div className="flex items-center justify-between gap-1">
          <select aria-label={l.category} value={group} className="h-9 min-w-0 rounded-lg border bg-card px-2 text-sm"
            onChange={e => { setGroup(Number(e.target.value)); setPage(0); }}>
            <option value="-1">{l.all}</option>
            {data.groups.map(g => <option key={g.order} value={g.order}>{g.message}</option>)}
          </select>
          <div className="flex shrink-0 items-center gap-1">
            <Button variant="ghost" size="icon" aria-label={l.previous} disabled={!page} onClick={() => setPage(page - 1)}><ChevronLeftIcon /></Button>
            <span aria-live="polite" className="text-xs tabular-nums">{pages ? page + 1 : 0} / {pages}</span>
            <Button variant="ghost" size="icon" aria-label={l.next} disabled={page + 1 >= pages} onClick={() => setPage(page + 1)}><ChevronRightIcon /></Button>
          </div>
        </div>
        {pages ? <div className="grid grid-cols-7 gap-0.5 sm:grid-cols-8" data-testid="ef-grid">
          {results.slice(page * pageSize, (page + 1) * pageSize).map(option)}
        </div> : <p role="status" className="py-8 text-center text-sm text-muted-foreground">{l.empty}</p>}
        {variants.length > 1 && <div className="grid gap-2 border-t pt-3">
          <h3 className="text-sm font-semibold">{l.variants}</h3>
          <div className="grid grid-cols-7 gap-0.5 sm:grid-cols-8" data-testid="ef-variants">{variants.map(option)}</div>
        </div>}
        <p className="text-xs leading-5 text-muted-foreground">{l.note} {l.guide}</p>
      </section>
      <Designer labels={l} choice={choice} />
    </div>
  );
}

function Designer({ labels: l, choice }: { labels: Labels; choice: Choice }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const tab = useRef<HTMLCanvasElement>(null);
  const [color, setColor] = useState(colors[1]);
  const [radius, setRadius] = useState(24);
  const [scale, setScale] = useState(72);
  const [size, setSize] = useState(512);
  const [status, setStatus] = useState("");
  const [manual, setManual] = useState<{ html: string; design: string }>();
  const design = [choice.hexcode, color, radius, scale].join("/");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const output = canvas.current!;
    const small = tab.current!;
    drawIcon(output, choice.emoji, color, radius, scale);
    const ctx = small.getContext("2d")!;
    ctx.clearRect(0, 0, 16, 16);
    ctx.drawImage(resized(output, 16), 0, 0);
  }, [choice, color, radius, scale]);

  async function download(format: "ico" | "png" | "zip") {
    setBusy(true);
    try {
      const result = await exportIcon(resized(canvas.current!, 512), format, size);
      downloadBlob(result, "favicon." + format);
    } catch {
      setStatus(l.error);
    } finally {
      setBusy(false);
    }
  }

  async function copy() {
    const png = resized(canvas.current!, 64).toDataURL();
    const html = `<link rel="icon" type="image/png" sizes="64x64" href="${png}">`;
    try {
      await navigator.clipboard.writeText(html);
      setManual(undefined);
      setStatus(l.copied);
    } catch {
      setManual({ html, design });
      setStatus(l.denied);
    }
  }

  return (
    <section className="grid min-w-0 gap-5 rounded-3xl border bg-card p-4 shadow-sm sm:p-6">
      <div className="overflow-hidden rounded-2xl border bg-muted/60">
        <div className="flex items-center gap-1.5 bg-muted px-3 pt-2">
          <span className="size-2.5 rounded-full bg-rose-400" /><span className="size-2.5 rounded-full bg-amber-400" /><span className="size-2.5 rounded-full bg-emerald-500" />
          <div className="ml-2 flex h-9 flex-1 items-center gap-2 rounded-t-xl bg-card px-3 text-xs sm:max-w-56">
            <canvas ref={tab} width="16" height="16" aria-label={l.preview + " 16 px"} />{l.tab}<XIcon className="ml-auto size-3" />
          </div>
        </div>
        <div className="grid justify-items-center gap-3 border-t-4 border-card bg-[radial-gradient(var(--border)_1px,transparent_1px)] bg-size-[14px_14px] px-3 py-5">
          <canvas className="size-32 drop-shadow-lg sm:size-36" ref={canvas} width="512" height="512" aria-label={choice.label} data-testid="ef-preview" />
          <span aria-live="polite" className="rounded-full border bg-card px-3 py-1 text-center text-xs font-medium">{choice.label}</span>
        </div>
      </div>
      <div className="flex items-center justify-between">
        <h2 className="font-bold">{l.style}</h2>
        <Button variant="ghost" size="sm" onClick={() => { setScale(72); setRadius(24); setColor(colors[1]); setSize(512); }}>
          <RotateCcwIcon />{l.reset}
        </Button>
      </div>
      <fieldset>
        <legend className="mb-2 text-sm font-medium">{l.color}</legend>
        <div className="flex flex-wrap items-center gap-2.5">
          {colors.map(c => <button type="button" key={c} title={c || l.transparent} aria-label={c || l.transparent}
            aria-pressed={color === c} onClick={() => setColor(c)} style={{ backgroundColor: c }}
            className="size-7 cursor-pointer rounded-full border aria-pressed:ring-2 aria-pressed:ring-primary aria-pressed:ring-offset-2 aria-pressed:ring-offset-card">
            {!c && <span aria-hidden className="block h-px w-full -rotate-45 bg-rose-500" />}
          </button>)}
          <input type="color" className="size-8 cursor-pointer" aria-label={l.custom} value={color || "#6142fa"} onChange={e => setColor(e.target.value)} />
        </div>
      </fieldset>
      <div className="grid grid-cols-2 gap-5">
        <label className="grid gap-2 text-sm">{l.scale} · {scale}%
          <input className="w-full min-w-0 accent-primary" type="range" min="30" max="100" value={scale} onChange={e => setScale(+e.target.value)} />
        </label>
        <label className="grid gap-2 text-sm">{l.radius} · {radius}%
          <input className="w-full min-w-0 accent-primary" type="range" min="0" max="50" disabled={!color} value={radius} onChange={e => setRadius(+e.target.value)} />
        </label>
      </div>
      <div className="flex flex-wrap gap-2 border-t pt-4">
        <Button variant="outline" data-testid="ef-copy" onClick={copy}><CopyIcon />{l.copy}</Button>
        <select className="rounded-lg border bg-card px-2 text-sm" value={size} aria-label={l.size} onChange={e => setSize(+e.target.value)}>
          {sizes.map(n => <option key={n} value={n}>{n} px</option>)}
        </select>
        <Button variant="outline" disabled={busy} data-testid="ef-png" onClick={() => download("png")}><DownloadIcon />PNG</Button>
        <Button variant="outline" disabled={busy} data-testid="ef-ico" onClick={() => download("ico")}><DownloadIcon />ICO</Button>
        <Button className="h-10 w-full" disabled={busy} data-testid="ef-zip" onClick={() => download("zip")}><DownloadIcon />{l.kit}</Button>
        <p className="text-xs leading-5 text-muted-foreground">{l.contents}</p>
      </div>
      {status && (!manual || manual.design === design) && <p role="status" className="text-sm">{status}</p>}
      {manual?.design === design && <textarea aria-label="HTML" readOnly onFocus={e => e.target.select()} value={manual.html} className="h-20 w-full rounded-lg border p-2 text-xs" />}
    </section>
  );
}
