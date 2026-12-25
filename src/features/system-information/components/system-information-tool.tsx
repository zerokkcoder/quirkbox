"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDownIcon, CopyIcon, CpuIcon, DownloadIcon, FileImageIcon, GaugeIcon, MemoryStickIcon,
  MonitorIcon, RefreshCwIcon, ShieldCheckIcon, XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { downloadBlob } from "@/features/image-studio/lib/output";
import { detect, dimensions, type DisplayWindow, type Snapshot } from "../lib/detect";
import { drawReport, report, textReport, type Labels } from "../lib/report";

export function SystemInformationTool({ labels }: { labels: Labels }) {
  const [data, setData] = useState<Snapshot>();
  const [status, setStatus] = useState("");
  const [revision, setRevision] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [full, setFull] = useState(false);
  const [dark, setDark] = useState(false);

  useEffect(() => {
    if (!status || !data) return;
    const id = window.setTimeout(() => setStatus(""), 3000);
    return () => clearTimeout(id);
  }, [status, data]);

  useEffect(() => {
    let cancelled = false;
    detect().then(result => {
      if (!cancelled) setData(result);
    }).catch(() => {
      if (!cancelled) setStatus(labels.failed);
    });
    return () => { cancelled = true; };
  }, [revision, labels.failed]);

  function refresh() {
    setData(undefined);
    setExpanded(false);
    setStatus("");
    setRevision(n => n + 1);
  }

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setStatus(labels.copied);
    } catch {
      setStatus(labels.failed);
    }
  }

  if (!data) return (
    <div className="grid min-h-72 place-content-center gap-4 rounded-3xl border bg-card text-center">
      <p role="status">{status || labels.loading}</p>
      {status ? <Button onClick={refresh}>{labels.refresh}</Button> :
        <div className="h-2 w-56 rounded-full bg-muted motion-safe:animate-pulse" />}
    </div>
  );

  const { groups, summary } = report(data, labels);
  const stamp = new Date(data.stamp).toLocaleString();
  const filename = "system-information-" + data.stamp.slice(0, 19).replaceAll(":", "-");
  const text = textReport(groups, labels, stamp);
  const icons = [CpuIcon, GaugeIcon, MemoryStickIcon, MonitorIcon];

  function preview(long: boolean, night: boolean) {
    try {
      drawReport(canvas.current!, long ? groups : [summary], labels, stamp, night);
      setDark(night);
      setFull(long);
      dialog.current?.showModal();
    } catch {
      dialog.current?.close();
      setStatus(labels.failed);
    }
  }

  async function displays() {
    try {
      const result = await (window as DisplayWindow).getScreenDetails!();
      const screens = result.screens.map(s => dimensions(s.width, s.height)).join(" · ");
      setData(current => current && ({ ...current, sections: {
        ...current.sections, display: { ...current.sections.display, screens: screens + " (CSS px)" },
      } }));
      setStatus("");
    } catch {
      setStatus(labels.failed);
    }
  }

  return (
    <div className="grid min-w-0 gap-6">
      <section className="min-w-0 rounded-3xl border bg-card p-4 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-primary text-primary-foreground"><MonitorIcon /></span>
            <div>
              <h2 className="text-xl font-bold tracking-tight wrap-anywhere">{summary.rows[0][1]}</h2>
              <p className="text-sm text-muted-foreground">{summary.rows[5][1]} · {stamp}</p>
            </div>
          </div>
          <Button variant="outline" onClick={refresh} data-testid="si-refresh"><RefreshCwIcon />{labels.refresh}</Button>
        </div>
        <dl className="my-5 grid gap-3 sm:grid-cols-2">
          {summary.rows.slice(1, 5).map(([name, value], index) => {
            const Icon = icons[index];
            return (
              <div key={name} className="min-w-0 rounded-2xl border bg-muted/40 p-4">
                <dt className="flex items-center gap-2 text-sm text-muted-foreground"><Icon className="size-4 text-primary" />{name}</dt>
                <dd className="mt-2 font-semibold wrap-anywhere tabular-nums sm:text-lg">{value}</dd>
              </div>
            );
          })}
        </dl>
        <p className="text-sm leading-6 text-muted-foreground">{labels.limit}</p>
        <div className="mt-5 flex flex-wrap gap-2">
          <Button size="lg" data-testid="si-image" onClick={() => preview(false, document.documentElement.classList.contains("dark"))}>
            <FileImageIcon />{labels.image}
          </Button>
          <Button size="lg" variant="outline" data-testid="si-copy" onClick={() => copy(text)}><CopyIcon />{labels.copyAll}</Button>
          <Button size="lg" variant="outline" data-testid="si-txt" onClick={() =>
            downloadBlob(new Blob(["\uFEFF", text], { type: "text/plain;charset=utf-8" }), filename + ".txt")}>
            <DownloadIcon />TXT
          </Button>
          <Button size="lg" variant="outline" data-testid="si-json" onClick={() =>
            downloadBlob(new Blob([JSON.stringify(data, (_, v) => v ?? null, 2)], { type: "application/json" }), filename + ".json")}>
            <DownloadIcon />JSON
          </Button>
        </div>
        <p className="mt-4 flex items-center gap-2 text-xs text-muted-foreground"><ShieldCheckIcon className="size-4 shrink-0" />{labels.privacy}</p>
      </section>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-semibold">{labels.details}</h2>
        <Button variant="ghost" data-testid="si-expand" onClick={() => {
          list.current?.querySelectorAll("details").forEach(item => { item.open = !expanded; });
          setExpanded(!expanded);
        }}>{expanded ? labels.collapse : labels.expand}</Button>
      </div>
      <div ref={list} className="grid min-w-0 gap-3">
        {groups.map(group => (
          <details key={group.title} className="group/section min-w-0 rounded-2xl border bg-card"
            onToggle={() => setExpanded(!list.current?.querySelector("details:not([open])"))}>
            <summary className="flex cursor-pointer list-none items-center justify-between rounded-2xl px-5 py-4 font-semibold group-open/section:rounded-b-none hover:bg-hover">
              {group.title}<ChevronDownIcon className="size-4 group-open/section:rotate-180" />
            </summary>
            <dl>
              {group.rows.map(([name, value]) => (
                <div key={name} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 border-t px-4 py-2 text-sm sm:grid-cols-[32%_1fr_auto]">
                  <dt className="text-muted-foreground">{name}</dt>
                  <dd className="wrap-anywhere max-sm:col-start-1">{value}</dd>
                  <Button size="icon" variant="ghost" className="max-sm:col-start-2 max-sm:row-span-2 max-sm:row-start-1"
                    disabled={value === labels.missing} aria-label={labels.copy + " " + name} onClick={() => copy(value)}>
                    <CopyIcon />
                  </Button>
                </div>
              ))}
            </dl>
            {group.title === labels.display && "getScreenDetails" in window &&
              <Button variant="outline" className="m-3" onClick={displays}>{labels.inspect}</Button>}
          </details>
        ))}
      </div>
      <p role="status" className="pointer-events-none fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-xl bg-foreground px-4 py-2 text-sm text-background shadow-lg empty:hidden"
        >{status}</p>
      <dialog ref={dialog} aria-label={labels.image} className="m-auto max-h-[90dvh] w-[min(94vw,42rem)] rounded-2xl border bg-card text-foreground backdrop:bg-black/50">
        <div className="sticky top-0 flex flex-wrap items-center gap-2 border-b bg-card p-3">
          <Button variant={full ? "outline" : "default"} aria-pressed={!full} onClick={() => preview(false, dark)}>{labels.card}</Button>
          <Button variant={full ? "default" : "outline"} data-testid="si-full" aria-pressed={full} onClick={() => preview(true, dark)}>{labels.full}</Button>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={dark} onChange={() => preview(full, !dark)} />{labels.dark}</label>
          <Button className="ml-auto" data-testid="si-save" onClick={() => canvas.current?.toBlob(blob => {
            if (blob) downloadBlob(blob, filename + (full ? "-full.png" : "-card.png"));
            else { dialog.current?.close(); setStatus(labels.failed); }
          })}><DownloadIcon />{labels.save}</Button>
          <Button variant="ghost" size="icon" aria-label={labels.close} onClick={() => dialog.current?.close()}><XIcon /></Button>
        </div>
        <canvas ref={canvas} aria-label={labels.image} className="w-full" />
      </dialog>
    </div>
  );
}
