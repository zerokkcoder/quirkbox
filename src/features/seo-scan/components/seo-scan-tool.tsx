"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import {
  AlertTriangleIcon,
  CheckCircle2Icon,
  Code2Icon,
  CopyIcon,
  DownloadIcon,
  GlobeIcon,
  MessageSquareTextIcon,
  SparklesIcon,
  ShieldCheckIcon,
  HistoryIcon,
  LoaderCircleIcon,
  MinusCircleIcon,
  PrinterIcon,
  RotateCcwIcon,
  SearchIcon,
  Trash2Icon,
  XCircleIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { guestHistoryKey, sessionChannel } from "@/features/account/session-sync";
import { siteConfig, type Locale } from "@/config/site";
import type { Messages } from "@/lib/i18n";
import { downloadBlob } from "@/features/image-studio/lib/output";
import { analyze } from "../lib/analyze";
import { renderMarkdown } from "../lib/render";
import { normalizeTargetUrl } from "../lib/url";
import type { CheckResult, CheckStatus, ScanReport, StoredScan } from "../lib/types";

import type { Selection } from "../lib/profiles";

type Access = { remaining: number; pro: boolean; reference: string };
type Labels = Messages["seoScan"];
type Tab = keyof Labels["tabs"];
type ErrorKey = keyof Labels["errors"] | "upstream";
type Filter = "all" | "issues" | "fail" | "warn" | "pass";
type Mode = "url" | "html";

const maxHtmlChars = 2_000_000;
const control = "h-12 w-full min-w-0 rounded-xl border border-input bg-card px-3 text-base font-medium";
const rank: Record<CheckStatus, number> = { fail: 0, warn: 1, pass: 2, na: -1 };
const errorCodes: Record<string, ErrorKey> = {
  invalidUrl: "invalidUrl",
  blockedUrl: "blockedUrl",
  timeout: "timeout",
  tooLarge: "tooLarge",
  notHtml: "notHtml",
  session: "session",
  exhausted: "exhausted",
  duplicate: "duplicate",
  connection: "connection",
  tls: "tls",
  dns: "dns",
  fetchFailed: "fetchFailed",
  rateLimited: "rateLimited",
  badRequest: "badRequest",
  server: "server",
};
const statusClass: Record<CheckStatus, string> = {
  pass: "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  warn: "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300",
  fail: "border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-300",
  na: "border-border bg-muted/50 text-muted-foreground",
};
const barClass = (score: number) => (score >= 80 ? "bg-emerald-500" : score >= 60 ? "bg-amber-500" : "bg-red-500");

function fmt(template: string, values: Record<string, string | number>) {
  return Object.entries(values).reduce((text, [key, value]) => text.replace(`{${key}}`, String(value)), template);
}

const emptyHistory: StoredScan[] = [];
let historyKey = "";
let historyLoaded = false;
let historySnapshot: StoredScan[] = emptyHistory;
const historyListeners = new Set<() => void>();

function isStoredScan(item: unknown): item is StoredScan {
  return Boolean(item && typeof item === "object" && typeof (item as StoredScan).url === "string" && typeof (item as StoredScan).ts === "number" && typeof (item as StoredScan).score === "number" && (item as StoredScan).checks && typeof (item as StoredScan).checks === "object");
}

function parseHistory(text: string | null): StoredScan[] {
  try {
    const raw: unknown = JSON.parse(text || "[]");
    return Array.isArray(raw) ? raw.filter(isStoredScan).slice(0, 8) : emptyHistory;
  } catch {
    return emptyHistory;
  }
}

function getHistorySnapshot(): StoredScan[] {
  if (!historyKey) return emptyHistory;
  if (!historyLoaded) {
    historyLoaded = true;
    try {
      historySnapshot = parseHistory(localStorage.getItem(historyKey));
    } catch {
      historySnapshot = emptyHistory;
    }
  }
  return historySnapshot;
}

function subscribeHistory(listener: () => void) {
  historyListeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key !== null && event.key !== historyKey) return;
    historyLoaded = false;
    listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    historyListeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function saveHistory(next: StoredScan[]) {
  historyLoaded = true;
  historySnapshot = next;
  try {
    if (historyKey) localStorage.setItem(historyKey, JSON.stringify(next));
  } catch {
    // Storage can be full or blocked; in-memory history still works for this visit.
  }
  for (const listener of historyListeners) listener();
}

function statusIcon(status: CheckStatus) {
  if (status === "pass") return <CheckCircle2Icon className="size-3.5" aria-hidden />;
  if (status === "warn") return <AlertTriangleIcon className="size-3.5" aria-hidden />;
  if (status === "fail") return <XCircleIcon className="size-3.5" aria-hidden />;
  return <MinusCircleIcon className="size-3.5" aria-hidden />;
}

function StatusBadge({ status, label }: { status: CheckStatus; label: string }) {
  return (
    <span className={"inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-semibold " + statusClass[status]}>
      {statusIcon(status)}
      {label}
    </span>
  );
}

function Bar({ value, label }: { value: number; label: string }) {
  return (
    <div className="h-2 overflow-hidden rounded-full bg-muted" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={value}>
      <div className={"h-full rounded-full " + barClass(value)} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  );
}

function CheckRow({ check, labels }: { check: CheckResult; labels: Labels }) {
  return (
    <article className="min-w-0 py-4 print:break-inside-avoid" data-testid={`seo-check-${check.id}`} data-status={check.status}>
      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge status={check.status} label={labels.statuses[check.status]} />
        <h3 className="min-w-0 font-semibold wrap-anywhere">{check.title}</h3>
        <span className="text-xs text-muted-foreground">{labels.categories[check.category]}</span>
      </div>
      <p className="mt-1.5 text-sm leading-6 text-muted-foreground wrap-anywhere">{check.summary}</p>
      {check.status !== "pass" && check.status !== "na" && check.advice && (
        <p className="mt-1.5 text-sm leading-6 wrap-anywhere"><strong>{labels.fix}:</strong> {check.advice}</p>
      )}
      {check.evidence?.length ? (
        <p className="mt-1.5 text-xs leading-5 text-muted-foreground wrap-anywhere">
          <strong>{labels.evidence}:</strong> {check.evidence.slice(0, 4).join(" · ")}
        </p>
      ) : null}
    </article>
  );
}

export function SeoScanTool({ labels: l, locale }: { labels: Labels; locale: Locale }) {
  const [mode, setMode] = useState<Mode>("url");
  const [urlInput, setUrlInput] = useState("");
  const [htmlInput, setHtmlInput] = useState("");
  const [siteType, setSiteType] = useState<Selection>("auto");
  const [access, setAccess] = useState<Access | null>(null);
  const [errorKey, setErrorKey] = useState<ErrorKey | null>(null);
  const scan = useRef<AbortController | null>(null);
  const exhausted = access && !access.pro && access.remaining === 0;
  useEffect(() => {
    const controller = new AbortController();
    const channel = sessionChannel();
    const cancelScan = () => scan.current?.abort();
    channel?.addEventListener("message", cancelScan);
    fetch("/api/seo-scan", { signal: controller.signal, cache: "no-store" })
      .then(response => response.ok ? response.json() : null)
      .then(data => {
        if (controller.signal.aborted) return;
        if (data) {
          historyKey = data.signedIn ? guestHistoryKey + "." + data.reference : guestHistoryKey;
          historyLoaded = false;
          setAccess(data);
        }
        else setErrorKey("server");
      })
      .catch(() => { if (!controller.signal.aborted) setErrorKey("network"); });
    return () => {
      controller.abort();
      channel?.removeEventListener("message", cancelScan);
      cancelScan();
      historySnapshot = emptyHistory;
      historyKey = "";
      historyLoaded = false;
    };
  }, []);
  const [report, setReport] = useState<ScanReport | null>(null);
  const retry = useRef<{ body: string; id: string } | null>(null);
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState<Tab>("overview");
  const [upstream, setUpstream] = useState(0);
  const [filter, setFilter] = useState<Filter>("all");
  const [serpView, setSerpView] = useState<"desktop" | "mobile">("desktop");
  const history = useSyncExternalStore(subscribeHistory, getHistorySnapshot, () => emptyHistory);
  const [currentTs, setCurrentTs] = useState<number | null>(null);
  const [compareTs, setCompareTs] = useState<number | null>(null);
  const [copied, setCopied] = useState<"" | "ok" | "failed">("");

  const markdown = useMemo(() => (report ? renderMarkdown(report) : ""), [report]);

  const compareEntry = report && compareTs !== null ? history.find((entry) => entry.ts === compareTs) ?? null : null;
  const currentEntryKey = currentTs === null ? null : history.find((entry) => entry.ts === currentTs)?.url ?? null;
  const compareChanges = useMemo(() => {
    if (!report || !compareEntry) return [];
    const titles = new Map(report.checks.map((check) => [check.id, check.title]));
    const changes: { id: string; title: string; from: CheckStatus; to: CheckStatus }[] = [];
    for (const check of report.checks) {
      const from = compareEntry.checks[check.id];
      if (!from || from === check.status || from === "na" || check.status === "na") continue;
      changes.push({ id: check.id, title: titles.get(check.id) ?? check.id, from, to: check.status });
    }
    return changes.sort((a, b) => {
      const impact = (change: { from: CheckStatus; to: CheckStatus }) => (rank[change.to] - rank[change.from]) * (change.to === "fail" || change.from === "fail" ? 2 : 1);
      return impact(b) - impact(a);
    });
  }, [report, compareEntry]);

  const filteredChecks = useMemo(() => {
    if (!report) return [];
    if (filter === "all") return report.checks;
    if (filter === "issues") return report.checks.filter((check) => check.status === "fail" || check.status === "warn");
    return report.checks.filter((check) => check.status === filter);
  }, [report, filter]);

  function commit(next: ScanReport) {
    setReport(next);
    setFilter("all");
    setTab("overview");
    const key = next.mode === "url"
      ? next.preview.url ?? next.url ?? "url"
      : `html:${next.preview.canonical ?? next.preview.title ?? "pasted"}`;
    const ts = Date.now();
    const checks: Record<string, CheckStatus> = {};
    for (const check of next.checks) checks[check.id] = check.status;
    const entry: StoredScan = { url: key, siteType: next.siteType, ts, score: next.score, checks };
    const merged = [entry, ...getHistorySnapshot().filter((item) => item.ts !== ts)].slice(0, 8);
    if (!key.includes("?") && !(next.mode === "url" && urlInput.includes("?"))) saveHistory(merged);
    setCurrentTs(ts);
    setCompareTs(null);
    setCopied("");
  }

  async function scanUrl(access: Access) {
    const target = normalizeTargetUrl(urlInput);
    if (!target) {
      setErrorKey("invalidUrl");
      setReport(null);
      return;
    }
    setLoading(true);
    setReport(null);
    setErrorKey(null);
    setCopied("");
    try {
      const body = JSON.stringify({ url: target.toString(), locale, siteType });
      if (retry.current?.body !== body) retry.current = { body, id: crypto.randomUUID() };
      const controller = new AbortController();
      scan.current = controller;
      const response = await fetch("/api/seo-scan", {
        signal: controller.signal,
        method: "POST",
        headers: { "content-type": "application/json", "Idempotency-Key": retry.current.id, "X-SEO-Reference": access.reference },
        body,
      });
      const data = (await response.json().catch(() => null)) as { report?: ScanReport; access?: Access; error?: string; status?: number } | null;
      if (controller.signal.aborted) return;
      if (data?.error === "session" || (data?.access && data.access.reference !== access.reference)) {
        location.replace(location.pathname);
        return;
      }
      if (data?.report || data?.error === "duplicate") retry.current = null;
      if (data?.access) setAccess(data.access);
      if (!response.ok || !data?.report) {
        setReport(null);
        if (data?.error === "upstream" && data.status) {
          setUpstream(data.status);
          setErrorKey("upstream");
          return;
        }
        setErrorKey(errorCodes[data?.error ?? ""] ?? (response.status === 429 ? "rateLimited" : "server"));
        return;
      }
      commit(data.report);
    } catch {
      setReport(null);
      if (!scan.current?.signal.aborted) setErrorKey("network");
    } finally {
      setLoading(false);
    }
  }

  function scanHtml(nextSiteType: Selection = siteType) {
    if (!htmlInput.trim()) {
      setErrorKey("htmlRequired");
      setReport(null);
      return;
    }
    if (htmlInput.length > maxHtmlChars) {
      setErrorKey("htmlTooLarge");
      setReport(null);
      return;
    }
    setErrorKey(null);
    setCopied("");
    commit(analyze({ mode: "html", html: htmlInput, fetchedAt: new Date().toISOString() }, { locale, siteType: nextSiteType }));
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (loading) return;
    if (mode === "url") {
      if (access && !exhausted) void scanUrl(access);
    } else scanHtml();
  }

  function switchMode(next: Mode) {
    setMode(next);
    setReport(null);
    setErrorKey(null);
    setCopied("");
  }

  function changeSiteType(next: Selection) {
    setSiteType(next);
    setErrorKey(null);
    if (mode === "html") {
      if (htmlInput.trim()) scanHtml(next);
    } else {
      setReport(null);
      setCopied("");
    }
  }

  function reset() {
    if (loading) return;
    retry.current = null;
    setUrlInput("");
    setHtmlInput("");
    setReport(null);
    setErrorKey(null);
    setFilter("all");
    setCopied("");
    setCompareTs(null);
  }

  async function copyReport() {
    try {
      await navigator.clipboard.writeText(markdown);
      setCopied("ok");
    } catch {
      setCopied("failed");
    }
  }

  function downloadMd() {
    if (!report) return;
    downloadBlob(new Blob([markdown], { type: "text/markdown;charset=utf-8" }), "seo-scan-report.md");
  }

  function downloadJson() {
    if (!report) return;
    downloadBlob(new Blob([JSON.stringify(report, null, 2)], { type: "application/json" }), "seo-scan-report.json");
  }

  function clearHistory() {
    saveHistory([]);
    setCompareTs(null);
    try {
      if (historyKey) localStorage.removeItem(historyKey);
    } catch {
      // Ignore blocked storage; the in-memory list is already cleared.
    }
  }

  const p = report?.preview ?? null;
  const reportLabel = report
    ? report.mode === "url"
      ? p?.url ?? report.url ?? l.urlMode
      : p?.canonical ?? p?.title ?? l.htmlMode
    : "";
  const serpUrl = p ? (p.canonical ?? p.url ?? reportLabel).replace(/^https?:\/\//, "").replace(/\/$/, "") : "";
  const serpTitle = p ? p.title ?? p.og.title : null;
  const serpDescription = p ? p.description ?? p.og.description : null;
  const socialImage = p ? p.og.image ?? p.twitter.image : null;
  const socialTitle = p ? (p.og.title ?? p.twitter.title ?? p.title) : null;
  const socialDescription = p ? (p.og.description ?? p.twitter.description ?? p.description) : null;
  const socialSite = p ? (p.og.siteName ?? (p.url ? p.url.replace(/^https?:\/\//, "").split("/")[0] : null)) : null;
  const answeredQuestions = p ? p.questions.filter((item) => item.answered).length : 0;

  return (
    <div className="grid min-w-0 gap-5">
      <section className="grid min-w-0 gap-5 rounded-3xl border bg-card p-5 shadow-sm sm:p-7 print:hidden">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex max-w-full gap-1 rounded-xl bg-muted p-1" role="group" aria-label={l.title}>
            {(["url", "html"] as const).map(option => (
              <button key={option} type="button" disabled={loading} data-testid={"seo-mode-" + option}
                aria-pressed={mode === option} onClick={() => switchMode(option)}
                className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg px-3 text-sm font-semibold text-muted-foreground hover:text-foreground aria-pressed:bg-card aria-pressed:text-primary aria-pressed:shadow-sm">
                {option === "url" ? <GlobeIcon className="size-4" /> : <Code2Icon className="size-4" />}
                {option === "url" ? l.urlMode : l.htmlMode}
              </button>
            ))}
          </div>
          {report || urlInput || htmlInput ?
            <Button variant="ghost" size="sm" data-testid="seo-reset" disabled={loading} onClick={reset}><RotateCcwIcon />{l.reset}</Button>
            : <Button variant="ghost" size="sm" className="text-primary" data-testid="seo-example" disabled={loading} onClick={() => {
              setMode("url");
              setUrlInput("https://starrudder.cc/");
              setErrorKey(null);
            }}>{l.example}</Button>}
        </div>
        <form onSubmit={onSubmit} className="grid min-w-0 items-end gap-3 md:grid-cols-[minmax(0,1fr)_13rem_auto]">
          {mode === "url" ?
            <label className="grid min-w-0 gap-2 text-sm font-semibold">{l.urlLabel}
              <Input type="text" inputMode="url" id="seo-url" data-testid="seo-url" className="h-12 rounded-xl px-4 text-base"
                autoComplete="off" spellCheck={false} disabled={loading} placeholder={l.urlPlaceholder} value={urlInput}
                onChange={e => { setUrlInput(e.target.value); setErrorKey(null); }} />
            </label> :
            <label className="grid min-w-0 gap-2 text-sm font-semibold md:col-span-3">{l.htmlLabel}
              <textarea id="seo-html" autoComplete="off" data-testid="seo-html" className="min-h-44 w-full min-w-0 resize-y rounded-xl border border-input bg-muted/30 p-4 font-mono text-xs leading-5"
                spellCheck={false} placeholder={l.htmlPlaceholder} value={htmlInput} onChange={e => setHtmlInput(e.target.value)} />
            </label>}
          <label className={"grid min-w-0 gap-2 text-sm font-semibold " + (mode === "html" ? "md:col-span-2" : "")}>{l.siteTypeLabel}
            <select id="seo-site-type" data-testid="seo-site-type" disabled={loading} className={control} value={siteType} onChange={e => changeSiteType(e.target.value as Selection)}>
              {(Object.keys(l.siteTypes) as Selection[]).map(k => <option key={k} value={k}>{l.siteTypes[k]}</option>)}
            </select>
          </label>
          <Button type="submit" className="h-12 rounded-xl px-7 text-base" disabled={loading || (mode === "url" && (!access || !!exhausted))} data-testid="seo-scan">
            {loading ? <LoaderCircleIcon className="animate-spin" /> : <SearchIcon />}
            {loading ? l.scanning : report ? l.rescan : l.scan}
          </Button>
        </form>
        {mode === "url" && access && (
          <div role="status" className="flex flex-wrap items-center gap-3 rounded-xl bg-primary/5 px-4 py-3 text-sm">
            <span className="rounded-md bg-primary px-2 py-1 text-xs font-bold text-primary-foreground">Pro</span>
            <strong data-testid="seo-quota">{access.pro ? l.active : fmt(l.trial, { n: access.remaining })}</strong>
            {!access.pro && <span className="text-muted-foreground">{exhausted ? l.exhausted : l.trialInfo}</span>}
            {!access.pro && <a href={"mailto:" + siteConfig.contact + "?subject=SEO%20Pro%20" + access.reference}
              className="ml-auto font-semibold text-primary underline">{l.proContact}</a>}
            {exhausted && <Button size="sm" onClick={() => switchMode("html")}><Code2Icon />{l.htmlMode}</Button>}
          </div>
        )}
        {errorKey && errorKey !== "exhausted" && <div role="alert" data-testid="seo-error" className="flex flex-wrap items-center gap-2 rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          <span className="min-w-0 flex-1 basis-56">{errorKey === "upstream" ? fmt(l.upstream, {status: upstream}) : l.errors[errorKey]}</span>
          {mode === "url" && !access && <Button variant="outline" size="sm" onClick={() => location.reload()}>{l.reset}</Button>}
          {mode === "url" && <Button variant="outline" size="sm" onClick={() => switchMode("html")}><Code2Icon />{l.htmlMode}</Button>}
        </div>}
        <p className="flex items-start gap-2 text-xs leading-5 text-muted-foreground"><ShieldCheckIcon className="mt-0.5 size-4 shrink-0 text-emerald-600" />{mode === "html" ? l.htmlModeNote : l.privacyNote}</p>
      </section>
      {!report && <section aria-label={l.scope} aria-busy={loading} className="grid min-w-0 gap-4 md:grid-cols-3">
        {(["seo","geo","aeo"] as const).map((key,i) => {
          const Icon = [SearchIcon, SparklesIcon, MessageSquareTextIcon][i];
          const color = ["bg-blue-500/10 text-blue-600 dark:text-blue-300","bg-violet-500/10 text-violet-600 dark:text-violet-300","bg-teal-500/10 text-teal-700 dark:text-teal-300"][i];
          return <div key={key} className="relative overflow-hidden rounded-2xl border bg-card p-5 sm:p-6">
            <div className="flex items-center gap-3">
              <span className={"grid size-10 shrink-0 place-items-center rounded-xl " + color}><Icon className="size-5" /></span>
              <h2 className="text-base font-bold">{l.guide[key][0]}</h2>
              <span className={"ml-auto rounded-md px-2 py-1 text-xs font-bold " + color}>{l.disciplines[key]}</span>
            </div>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">{l.guide[key][1]}</p>
            {loading && <div className="absolute inset-x-0 bottom-0 h-1 bg-primary motion-safe:animate-pulse" />}
          </div>;
        })}
      </section>}
      {report && p && (
        <div className="seo-results grid min-w-0 gap-5">
          <section className="min-w-0 rounded-3xl border bg-card shadow-sm" data-testid="seo-report">
            <div className="flex flex-wrap items-center gap-4 border-b p-5">
              <div className="min-w-0 flex-1 basis-60">
                <h2 className="truncate text-lg font-bold" data-testid="seo-report-url" title={reportLabel}>{reportLabel}</h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  {siteType === "auto" && l.detected + " · "}{l.siteTypes[report.siteType]} · {report.mode === "url" ? l.urlMode : l.htmlMode} · {new Date(report.scannedAt).toLocaleString(locale)}
                </p>
              </div>
              <div className="flex flex-wrap gap-2 print:hidden">
                <Button variant="outline" size="sm" data-testid="seo-copy" onClick={() => void copyReport()}><CopyIcon />{copied === "ok" ? l.copied : l.copy}</Button>
                <Button variant="outline" size="sm" data-testid="seo-md" onClick={downloadMd}><DownloadIcon />Markdown</Button>
                <Button variant="outline" size="sm" data-testid="seo-json" onClick={downloadJson}><DownloadIcon />JSON</Button>
                <Button variant="ghost" size="sm" data-testid="seo-print" onClick={() => window.print()}><PrinterIcon />{l.print}</Button>
              </div>
              {copied === "failed" && <p role="status" className="text-sm">{l.copyFailed}</p>}
            </div>
            <div className="grid items-center gap-6 p-5 md:grid-cols-[auto_1fr] xl:grid-cols-[auto_1fr_1.15fr] sm:p-6">
              <div className="flex items-center gap-4">
                <div className="grid size-28 shrink-0 place-items-center rounded-full" style={{background:"conic-gradient(var(--primary) " + report.score + "%,var(--muted) 0)"}}>
                  <div className="grid size-24 place-content-center rounded-full bg-card text-center">
                    <strong className="text-4xl leading-none tracking-tight tabular-nums" data-testid="seo-score">{report.score}</strong>
                    <span className="mt-1 text-xs text-muted-foreground">{l.score} / 100</span>
                  </div>
                </div>
                <div data-testid="seo-counts" className="grid gap-1.5 text-sm">
                  <strong className="mb-1">{l.grade} <span className="text-primary" data-testid="seo-grade">{report.grade}</span></strong>
                  {(["fail","warn","pass","na"] as const).map(k => <div className="flex items-center gap-2" key={k}>
                    <span className={"rounded-full " + statusClass[k]}>{statusIcon(k)}</span>{l.statuses[k]}
                    <b className="ml-auto pl-2 tabular-nums">{report.counts[k]}</b></div>)}
                </div>
              </div>
              <div className="grid gap-4 md:border-l md:pl-6">
                {report.disciplines.map(item => <div key={item.id}>
                  <div className="mb-1.5 flex items-center justify-between gap-2 text-sm">
                    <strong>{l.disciplines[item.id]} <span className="font-normal text-muted-foreground">{l.guide[item.id][0]}</span></strong>
                    <b>{item.score}</b>
                  </div>
                  <Bar value={item.score} label={l.disciplines[item.id]} />
                </div>)}
              </div>
              <div className="grid grid-cols-2 gap-3 md:col-span-2 sm:grid-cols-3 xl:col-span-1 xl:border-l xl:pl-6">
                {report.categories.map(item =>
                  <div key={item.id} className="rounded-xl bg-muted/60 px-3 py-2">
                    <p className="text-xs leading-4 text-muted-foreground">{l.categories[item.id]}</p>
                    <b className="text-lg tabular-nums">{item.counts.pass + item.counts.warn + item.counts.fail ? item.score : "—"}</b>
                  </div>)}
              </div>
            </div>
            <details className="mx-6 mb-3 text-sm">
              <summary className="cursor-pointer font-semibold text-primary">{l.method}</summary>
              <p className="mt-2 leading-6">{l.methodText}</p>
              <p className="mt-1">{report.categories.map(c => l.categories[c.id] + " " + Math.round(c.weight * 100) + "%").join(" · ")}</p>
            </details>
            <p className="px-6 pb-4 text-xs text-muted-foreground">{l.estimate}</p>
          </section>
          <div className="flex flex-wrap gap-1 rounded-2xl border bg-card p-1.5 shadow-sm print:hidden" role="group" aria-label={l.summary}>
            {(Object.keys(l.tabs) as Tab[]).map(key => (
              <button key={key} type="button" data-testid={"seo-tab-" + key} aria-pressed={tab === key} onClick={() => setTab(key)}
                className="flex-1 cursor-pointer rounded-xl px-3 py-2.5 text-sm font-semibold whitespace-nowrap text-muted-foreground hover:bg-muted aria-pressed:bg-primary aria-pressed:text-primary-foreground">
                {l.tabs[key]}{key === "checks" && " · " + report.checks.length}
              </button>
            ))}
          </div>
          <div className={tab === "overview" ? "grid min-w-0 gap-5" : "hidden print:grid print:gap-5"}>
            <section className="min-w-0 rounded-3xl border bg-card p-5 shadow-sm sm:p-6" data-testid="seo-top-fixes">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-lg font-bold">{l.topFixes}</h2>
                <span className="text-xs text-muted-foreground">{l.topFixesHint}</span>
              </div>
              {report.topFixes.length === 0 ? (
                <p className="mt-3 text-sm text-muted-foreground">{l.allGood}</p>
              ) : (
                <ol className="mt-4 divide-y">
                  {report.topFixes.map((fix, index) => (
                    <li key={fix.id} className="min-w-0 py-4 print:break-inside-avoid">
                      <div className="flex items-start gap-3">
                        <span className="grid size-7 shrink-0 place-items-center rounded-full bg-primary text-xs font-bold text-primary-foreground">{index + 1}</span>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="min-w-0 font-semibold wrap-anywhere">{fix.title}</h3>
                            <StatusBadge status={fix.status} label={l.statuses[fix.status]} />
                            <span className="text-xs text-muted-foreground">{l.categories[fix.category]}</span>
                          </div>
                          <p className="mt-1 text-sm leading-6 text-muted-foreground wrap-anywhere">{fix.summary}</p>
                          <p className="mt-1 text-sm leading-6 wrap-anywhere"><strong>{l.fix}:</strong> {fix.advice}</p>
                        </div>
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </section>
          </div>
          <div className={tab === "history" ? "min-w-0 print:hidden" : "hidden"}>
            <section className="min-w-0 rounded-3xl border bg-card p-5 shadow-sm sm:p-6" data-testid="seo-history">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 text-lg font-bold"><HistoryIcon className="size-5" aria-hidden />{l.historyTitle}</h2>
                {history.length > 0 && (
                  <Button variant="ghost" size="sm" data-testid="seo-history-clear" onClick={clearHistory}><Trash2Icon aria-hidden />{l.historyClear}</Button>
                )}
              </div>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">{l.historyHint}</p>
              {history.length === 0 ? (
                <p className="mt-3 text-sm text-muted-foreground">{l.historyEmpty}</p>
              ) : (
                <ul className="mt-3 grid gap-2">
                  {history.map((entry) => {
                    const current = entry.ts === currentTs;
                    const active = entry.ts === compareTs;
                    return (
                      <li key={entry.ts} className="min-w-0 rounded-2xl border bg-muted/20 p-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-xs font-semibold wrap-anywhere">{entry.url.startsWith("html:") ? `${l.htmlMode}: ${entry.url.slice(5)}` : entry.url}</p>
                            <p className="text-xs text-muted-foreground">{new Date(entry.ts).toLocaleString(locale)}</p>
                          </div>
                          <div className="flex shrink-0 items-center gap-2">
                            <strong className="text-sm tabular-nums">{entry.score}/100</strong>
                            {current ? (
                              <span className="rounded-full border border-primary/30 bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary">{l.historyCurrent}</span>
                            ) : entry.url === currentEntryKey && entry.siteType === report.siteType ? (
                              <Button variant="outline" size="xs" data-testid={`seo-history-compare-${entry.ts}`} onClick={() => setCompareTs(active ? null : entry.ts)}>
                                {active ? l.historyHide : l.historyCompare}
                              </Button>
                            ) : null}
                          </div>
                        </div>
                        {active && compareEntry && (
                          <div className="mt-3 rounded-xl border bg-card p-3" data-testid="seo-compare">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <h3 className="text-sm font-semibold">{l.historyDelta}</h3>
                              <strong className={"tabular-nums " + (report.score > compareEntry.score ? "text-emerald-700 dark:text-emerald-300" : report.score < compareEntry.score ? "text-red-700 dark:text-red-300" : "")}>
                                {report.score > compareEntry.score ? "+" : ""}{report.score - compareEntry.score}
                              </strong>
                            </div>
                            {compareChanges.length === 0 ? (
                              <p className="mt-2 text-sm text-muted-foreground">{l.historyNoChanges}</p>
                            ) : (
                              <ul className="mt-2 grid gap-2">
                                {compareChanges.map((change) => {
                                  const improved = rank[change.to] > rank[change.from];
                                  return (
                                    <li key={change.id} className="min-w-0 text-sm wrap-anywhere">
                                      <span className={"font-semibold " + (improved ? "text-emerald-700 dark:text-emerald-300" : "text-red-700 dark:text-red-300")}>
                                        {improved ? l.historyImproved : l.historyRegressed}
                                      </span>
                                      {" · "}{change.title}{" · "}{l.statuses[change.from]} → {l.statuses[change.to]}
                                    </li>
                                  );
                                })}
                              </ul>
                            )}
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </div>
          <div className={tab === "checks" ? "grid min-w-0 gap-5" : "hidden print:grid print:gap-5"}>
          <section className="min-w-0 rounded-3xl border bg-card p-5 shadow-sm sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-bold">{l.checksTitle} <span className="text-sm font-normal text-muted-foreground">({filteredChecks.length}/{report.checks.length})</span></h2>
              <div className="flex flex-wrap gap-1.5" role="group" aria-label={l.filterLabel}>
                {(["all", "issues", "fail", "warn", "pass"] as Filter[]).map((option) => (
                  <button
                    key={option}
                    type="button"
                    data-testid={`seo-filter-${option}`}
                    aria-pressed={filter === option}
                    onClick={() => setFilter(option)}
                    className={"h-8 rounded-full border px-3 text-xs font-semibold transition-colors " + (filter === option ? "border-primary bg-primary text-primary-foreground" : "bg-card text-muted-foreground hover:text-foreground")}
                  >
                    {l.filters[option]}
                  </button>
                ))}
              </div>
            </div>
            <div className="mt-4 divide-y" data-testid="seo-checks">
              {filteredChecks.length === 0 ? (
                <p className="text-sm text-muted-foreground">{l.noChecks}</p>
              ) : (
                filteredChecks.map((check) => <CheckRow key={check.id} check={check} labels={l} />)
              )}
            </div>
          </section>
          </div>
          <div className={tab === "preview" ? "grid min-w-0 gap-5" : "hidden print:grid print:gap-5"}>
          <div className="grid min-w-0 gap-5 lg:grid-cols-2">
            <section className="min-w-0 rounded-3xl border bg-card p-5 shadow-sm sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-bold">{l.serpTitle}</h2>
                <div className="flex gap-1.5" role="group" aria-label={l.serpTitle}>
                  {(["desktop", "mobile"] as const).map((option) => (
                    <button
                      key={option}
                      type="button"
                      data-testid={`seo-serp-${option}`}
                      aria-pressed={serpView === option}
                      onClick={() => setSerpView(option)}
                      className={"h-8 rounded-full border px-3 text-xs font-semibold " + (serpView === option ? "border-primary bg-primary text-primary-foreground" : "bg-card text-muted-foreground hover:text-foreground")}
                    >
                      {option === "desktop" ? l.serpDesktop : l.serpMobile}
                    </button>
                  ))}
                </div>
              </div>
              {!serpTitle && !serpDescription ? (
                <p className="mt-3 text-sm text-muted-foreground">{l.serpEmpty}</p>
              ) : (
                <div className={"mt-4 min-w-0 rounded-2xl border bg-white p-4 text-left shadow-xs dark:bg-slate-950 " + (serpView === "mobile" ? "mx-auto max-w-sm" : "w-full")} data-testid="seo-serp">
                  <p className="flex min-w-0 items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                    <span className="grid size-7 shrink-0 place-items-center rounded-full bg-slate-100 text-xs font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                      {(serpUrl.replace(/^www\./, "")[0] ?? "?").toUpperCase()}
                    </span>
                    <span className="min-w-0 truncate">{serpUrl.split("/")[0]}</span>
                  </p>
                  <p className="mt-1 truncate text-xs text-slate-500 dark:text-slate-400">{serpUrl}</p>
                  <p data-testid="seo-search-title" className={"mt-1 text-lg leading-snug text-[#1a0dab] wrap-anywhere dark:text-[#8ab4f8] " + (serpView === "mobile" ? "line-clamp-3" : "line-clamp-2")}>
                    {serpTitle || reportLabel}
                  </p>
                  <p className={"mt-1 text-sm leading-6 text-slate-600 wrap-anywhere dark:text-slate-300 " + (serpView === "mobile" ? "line-clamp-3" : "line-clamp-2")}>
                    {serpDescription || l.serpEmpty}
                  </p>
                  <p className="mt-2 text-xs text-muted-foreground">
                    {p.titleLength} / 60 · {p.descriptionLength} / 165
                  </p>
                </div>
              )}
            </section>

            <section className="min-w-0 rounded-3xl border bg-card p-5 shadow-sm sm:p-6">
              <h2 className="text-lg font-bold">{l.socialTitle}</h2>
              <div className="mt-4 min-w-0 overflow-hidden rounded-2xl border bg-muted/20" data-testid="seo-social">
                <div className="grid aspect-[1.91/1] w-full place-items-center border-b border-dashed bg-muted/40 p-4 text-center">
                  <span className="min-w-0 text-xs leading-5 text-muted-foreground wrap-anywhere">{socialImage || l.socialNoImage}</span>
                </div>
                <div className="grid min-w-0 gap-1 p-4">
                  {socialSite && <p className="text-xs text-muted-foreground uppercase wrap-anywhere">{socialSite}</p>}
                  <p className="font-semibold wrap-anywhere">{socialTitle || reportLabel}</p>
                  {socialDescription && <p className="line-clamp-3 text-sm leading-6 text-muted-foreground wrap-anywhere">{socialDescription}</p>}
                </div>
              </div>
              <p className="mt-2 text-xs leading-5 text-muted-foreground">{l.socialNote}</p>
            </section>
          </div>

          <div className="grid min-w-0 gap-5 lg:grid-cols-2">
            <section className="min-w-0 rounded-3xl border bg-card p-5 shadow-sm sm:p-6">
              <h2 className="text-lg font-bold">{l.headingsTitle}</h2>
              {p.headings.length === 0 ? (
                <p className="mt-3 text-sm text-muted-foreground">{l.headingsEmpty}</p>
              ) : (
                <ol className="mt-3 grid gap-1.5" data-testid="seo-headings">
                  {p.headings.map((heading, index) => (
                    <li key={index} className="flex min-w-0 items-start gap-2 text-sm" style={{ paddingLeft: `${(heading.level - 1) * 14}px` }}>
                      <span className="shrink-0 rounded-md bg-muted px-1.5 py-0.5 font-mono text-xs font-semibold text-muted-foreground">H{heading.level}</span>
                      <span className="min-w-0 wrap-anywhere">{heading.text}</span>
                    </li>
                  ))}
                </ol>
              )}
            </section>

            <section className="min-w-0 rounded-3xl border bg-card p-5 shadow-sm sm:p-6">
              <h2 className="text-lg font-bold">{l.questionsTitle}</h2>
              {p.questions.length === 0 ? (
                <p className="mt-3 text-sm text-muted-foreground">{l.questionsEmpty}</p>
              ) : (
                <>
                  <p className="mt-1 text-xs text-muted-foreground">{fmt(l.questionsAnswered, { answered: answeredQuestions, total: p.questions.length })}</p>
                  <ul className="mt-3 grid gap-2.5" data-testid="seo-questions">
                    {p.questions.map((item, index) => (
                      <li key={index} className="min-w-0 rounded-2xl border bg-muted/20 p-3">
                        <div className="flex items-start gap-2">
                          {item.answered ? <CheckCircle2Icon className="mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden /> : <AlertTriangleIcon className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden />}
                          <div className="min-w-0">
                            <p className="text-sm font-semibold wrap-anywhere">{item.heading}</p>
                            {item.answer && <p className="mt-1 line-clamp-3 text-xs leading-5 text-muted-foreground wrap-anywhere">{item.answer}</p>}
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </section>
          </div>
          </div>
          <div className={tab === "technical" ? "grid min-w-0 gap-5" : "hidden print:grid print:gap-5"}>
          <section className="min-w-0 rounded-3xl border bg-card p-5 shadow-sm sm:p-6" data-testid="seo-schema">
            <h2 className="text-lg font-bold">{l.schemaTitle}</h2>
            <div className="mt-4 grid min-w-0 gap-5 lg:grid-cols-2">
              <div className="min-w-0">
                <h3 className="text-sm font-semibold">{l.schemaBlocks} ({p.schema.blocks.length})</h3>
                {p.schema.blocks.length === 0 ? (
                  <p className="mt-2 text-sm text-muted-foreground">{l.schemaNoEntities}</p>
                ) : (
                  <ul className="mt-2 grid gap-2">
                    {p.schema.blocks.map((block, index) => (
                      <li key={index} className="min-w-0 rounded-2xl border bg-muted/20 p-3" data-testid="seo-schema-block">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={"rounded-full border px-2 py-0.5 text-xs font-semibold " + (block.valid ? statusClass.pass : statusClass.fail)}>
                            {block.valid ? l.schemaBlockValid : l.schemaBlockInvalid}
                          </span>
                          {block.types.length > 0 && <span className="text-xs text-muted-foreground wrap-anywhere">{block.types.join(", ")}</span>}
                        </div>
                        {block.error && <p className="mt-1 text-xs text-destructive wrap-anywhere">{block.error}</p>}
                        <code className="mt-1 block max-h-16 overflow-hidden font-mono text-[11px] leading-5 text-muted-foreground wrap-anywhere">{block.raw.slice(0, 220)}</code>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-semibold">{l.schemaEntities} ({p.schema.entities.length})</h3>
                {p.schema.entities.length === 0 ? (
                  <p className="mt-2 text-sm text-muted-foreground">{l.schemaNoEntities}</p>
                ) : (
                  <ul className="mt-2 grid gap-2">
                    {p.schema.entities.map((entity, index) => (
                      <li key={index} className="min-w-0 rounded-2xl border bg-muted/20 p-3">
                        <p className="font-mono text-sm font-semibold wrap-anywhere">{entity.type}</p>
                        <p className="mt-1 text-xs leading-5 text-muted-foreground wrap-anywhere">{entity.fields.join(", ")}</p>
                        {entity.missingCore.length > 0 && (
                          <p className="mt-1 text-xs text-red-700 wrap-anywhere dark:text-red-300"><strong>{l.schemaMissingCore}:</strong> {entity.missingCore.join(", ")}</p>
                        )}
                        {entity.missingRecommended.length > 0 && (
                          <p className="mt-1 text-xs text-amber-700 wrap-anywhere dark:text-amber-300"><strong>{l.schemaRecommended}:</strong> {entity.missingRecommended.join(", ")}</p>
                        )}
                        {entity.issues.length > 0 && (
                          <p className="mt-1 text-xs text-red-700 wrap-anywhere dark:text-red-300"><strong>{l.schemaIssues}:</strong> {entity.issues.join(", ")}</p>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
                {p.schema.microdataTypes.length > 0 && (
                  <p className="mt-2 text-xs text-muted-foreground wrap-anywhere"><strong>{l.schemaMicrodata}:</strong> {p.schema.microdataTypes.join(", ")}</p>
                )}
              </div>
            </div>
          </section>

          <section className="min-w-0 rounded-3xl border bg-card p-5 shadow-sm sm:p-6" data-testid="seo-robots">
            <h2 className="text-lg font-bold">{l.robotsTitle}</h2>
            {!p.robots ? (
              <p className="mt-3 text-sm text-muted-foreground">{l.robotsUnavailable}</p>
            ) : (
              <>
                <p className="mt-2 text-sm text-muted-foreground wrap-anywhere">
                  <strong>{l.robotsStatus}:</strong> {p.robots.status}
                </p>
                <p className="mt-1 text-sm text-muted-foreground wrap-anywhere">
                  {p.robots.googlebotAllowed === null && <span className="block">{l.robotsUnavailable}</span>}
                  <strong>{l.robotsSitemaps}:</strong> {p.robots.sitemaps.length ? p.robots.sitemaps.join(", ") : "—"}
                </p>
                <div className="mt-4 min-w-0 overflow-x-auto">
                  <table className="w-full min-w-[560px] border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b text-xs text-muted-foreground uppercase">
                        <th scope="col" className="py-2 pr-3 font-semibold">{l.robotsCrawler}</th>
                        <th scope="col" className="py-2 pr-3 font-semibold">{l.robotsVendor}</th>
                        <th scope="col" className="py-2 pr-3 font-semibold">{l.robotsPurpose}</th>
                        <th scope="col" className="py-2 pr-3 font-semibold">{l.robotsAccess}</th>
                        <th scope="col" className="py-2 font-semibold">{l.robotsRule}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {p.robots.bots.map((bot) => (
                        <tr key={bot.key} className="border-b border-border/60 align-top last:border-b-0">
                          <td className="py-2 pr-3 font-mono text-xs font-semibold">{bot.ua}</td>
                          <td className="py-2 pr-3">{bot.vendor}</td>
                          <td className="py-2 pr-3 text-xs text-muted-foreground">{l.purposes[bot.purpose]}</td>
                          <td className="py-2 pr-3">
                            <span className={"inline-flex rounded-full border px-2 py-0.5 text-xs font-semibold " + (bot.allowed ? statusClass.pass : statusClass.fail)}>
                              {bot.allowed ? l.robotsAllowed : l.robotsBlocked}
                            </span>
                          </td>
                          <td className="py-2 font-mono text-xs wrap-anywhere">{bot.rule}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </section>

          {(p.network || p.sitemap) && (
            <section className="min-w-0 rounded-3xl border bg-card p-5 shadow-sm sm:p-6" data-testid="seo-files">
              <h2 className="text-lg font-bold">{l.filesTitle}</h2>
              {p.network && (
                <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div className="min-w-0 rounded-2xl border bg-muted/20 p-3">
                    <dt className="text-xs text-muted-foreground">{l.filesStatus}</dt>
                    <dd className="mt-1 font-semibold wrap-anywhere tabular-nums">{p.network.status} {p.network.statusText}</dd>
                  </div>
                  <div className="min-w-0 rounded-2xl border bg-muted/20 p-3">
                    <dt className="text-xs text-muted-foreground">{l.filesTtfb}</dt>
                    <dd className="mt-1 font-semibold tabular-nums">{p.network.ttfbMs} ms</dd>
                  </div>
                  <div className="min-w-0 rounded-2xl border bg-muted/20 p-3">
                    <dt className="text-xs text-muted-foreground">{l.filesSize}</dt>
                    <dd className="mt-1 font-semibold tabular-nums">{(p.network.transferBytes / 1024).toFixed(1)} KB</dd>
                  </div>
                  <div className="min-w-0 rounded-2xl border bg-muted/20 p-3">
                    <dt className="text-xs text-muted-foreground">{l.filesRedirects}</dt>
                    <dd className="mt-1 font-semibold tabular-nums">{p.network.redirects.length}</dd>
                  </div>
                </dl>
              )}
              <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
                {p.sitemap && (
                  <div className="min-w-0 rounded-2xl border bg-muted/20 p-3">
                    <dt className="font-semibold">{l.filesSitemap}</dt>
                    <dd className="mt-1 text-xs leading-5 text-muted-foreground wrap-anywhere">{p.sitemap.url ?? "—"}</dd>
                    <dd className="mt-1 text-sm wrap-anywhere">
                      {p.sitemap.found
                        ? `${l.filesFound} · ${fmt(l.filesUrls, { count: p.sitemap.urls })}`
                        : l.filesNotFound}
                      {" · "}
                      {p.sitemap.listed === true ? l.filesListed : p.sitemap.listed === false ? l.filesNotListed : l.filesListedUnknown}
                    </dd>
                  </div>
                )}
                {p.sitemap && (
                  <div className="min-w-0 rounded-2xl border bg-muted/20 p-3">
                    <dt className="font-semibold">{l.filesLlms}</dt>
                    <dd className="mt-1 text-xs leading-5 text-muted-foreground wrap-anywhere">{p.llms.url ?? "—"}</dd>
                    <dd className="mt-1 text-sm wrap-anywhere">
                      {p.llms.found ? `${l.filesFound} · ${fmt(l.filesBytes, { count: p.llms.bytes })}` : l.filesNotFound}
                    </dd>
                  </div>
                )}
              </dl>
              {p.headers.length > 0 && (
                <details className="mt-4 rounded-2xl border bg-muted/20 p-3">
                  <summary className="cursor-pointer text-sm font-semibold">{l.filesHeaders} ({p.headers.length})</summary>
                  <dl className="mt-3 grid gap-2">
                    {p.headers.map((header) => (
                      <div key={header.name} className="min-w-0 text-xs leading-5">
                        <dt className="inline font-mono font-semibold">{header.name}: </dt>
                        <dd className="inline break-all text-muted-foreground">{header.value}</dd>
                      </div>
                    ))}
                  </dl>
                </details>
              )}
            </section>
          )}
          </div>
        </div>
      )}
    </div>
  );
}
