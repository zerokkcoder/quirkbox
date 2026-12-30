"use client";

import { useEffect, useRef, useState, type DragEvent } from "react";
import {
  CheckCircle2Icon,
  DownloadIcon,
  FileArchiveIcon,
  ImageIcon,
  MapPinIcon,
  RotateCcwIcon,
  ShieldCheckIcon,
  Trash2Icon,
  UploadIcon,
  VideoIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Messages } from "@/lib/i18n";
import { downloadBlob, formatBytes } from "@/features/image-studio/lib/output";
import { createZip } from "@/features/image-studio/lib/zip";
import { cleanMetadata, type CleanOptions, type CleanSuccess, type FindingKind, type MetadataMode } from "../lib/engine";

type Labels = Messages["metadataRemover"];

type Entry = {
  id: string;
  file: File;
  result?: CleanSuccess;
  error?: "unsupported" | "invalid";
  previewUrl?: string;
};

const KIND_KEYS: Record<FindingKind, keyof Labels["kinds"]> = {
  c2pa: "c2pa",
  "ai-label": "aiLabel",
  gps: "gps",
  device: "device",
  date: "date",
  author: "author",
  software: "software",
  comment: "comment",
  xmp: "xmp",
  iptc: "iptc",
  location: "location",
  thumbnail: "thumbnail",
  other: "other",
};

export function MetadataRemoverTool({
  initialMode = "all",
  labels: l,
}: {
  initialMode?: MetadataMode;
  labels: Labels;
}) {
  const [mode, setMode] = useState<MetadataMode>(initialMode);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [options, setOptions] = useState<CleanOptions>({
    preserveDates: initialMode === "location",
    preserveAuthorship: initialMode === "location",
  });
  const inputRef = useRef<HTMLInputElement>(null);
  const entriesRef = useRef(entries);
  const nextId = useRef(0);

  useEffect(() => {
    entriesRef.current = entries;
  }, [entries]);

  useEffect(() => {
    return () => {
      for (const entry of entriesRef.current) {
        if (entry.previewUrl) URL.revokeObjectURL(entry.previewUrl);
      }
    };
  }, []);

  async function processFiles(files: File[], settings = options, activeMode = mode) {
    const accepted = files.filter(file => file.size > 0);
    if (!accepted.length) return;
    setBusy(true);
    const next: Entry[] = [];
    for (const file of accepted) {
      const id = `${Date.now()}-${nextId.current++}`;
      try {
        const bytes = new Uint8Array(await file.arrayBuffer());
        const result = cleanMetadata(bytes, activeMode, settings);
        if (!result.ok) {
          next.push({ id, file, error: result.reason });
          continue;
        }
        next.push({ id, file, result, previewUrl: URL.createObjectURL(file) });
      } catch {
        next.push({ id, file, error: "invalid" });
      }
    }
    setEntries(current => [...current, ...next]);
    setBusy(false);
    if (inputRef.current) inputRef.current.value = "";
  }

  async function reprocess(nextOptions: CleanOptions, nextMode = mode) {
    setOptions(nextOptions);
    const previous = entriesRef.current;
    if (!previous.length || busy) return;
    setBusy(true);
    const updated: Entry[] = [];
    for (const entry of previous) {
      try {
        const bytes = new Uint8Array(await entry.file.arrayBuffer());
        const result = cleanMetadata(bytes, nextMode, nextOptions);
        updated.push(result.ok ? { ...entry, result, error: undefined } : { ...entry, result: undefined, error: result.reason });
      } catch {
        updated.push({ ...entry, result: undefined, error: "invalid" });
      }
    }
    setEntries(updated);
    setBusy(false);
  }

  function changeMode(nextMode: MetadataMode) {
    if (busy || nextMode === mode) return;
    const nextOptions = nextMode === "location" ? { preserveDates: true, preserveAuthorship: true } : options;
    setMode(nextMode);
    setOptions(nextOptions);
    if (entriesRef.current.length) void reprocess(nextOptions, nextMode);
  }

  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    if (!busy) void processFiles(Array.from(event.dataTransfer.files));
  }

  function remove(id: string) {
    const entry = entriesRef.current.find(item => item.id === id);
    if (entry?.previewUrl) URL.revokeObjectURL(entry.previewUrl);
    setEntries(current => current.filter(item => item.id !== id));
  }

  function reset() {
    for (const entry of entriesRef.current) if (entry.previewUrl) URL.revokeObjectURL(entry.previewUrl);
    setEntries([]);
    if (inputRef.current) inputRef.current.value = "";
  }

  function download(entry: Entry) {
    if (!entry.result) return;
    downloadBlob(new Blob([new Uint8Array(entry.result.data)], { type: entry.result.mime }), entry.file.name);
  }

  function downloadAll() {
    const ready = entries.filter(entry => entry.result);
    const zip = createZip(ready.map(entry => ({ name: entry.file.name, data: entry.result!.data })));
    downloadBlob(new Blob([new Uint8Array(zip)], { type: "application/zip" }), "starrudder-clean-files.zip");
  }

  const ready = entries.filter(entry => entry.result);
  const totalSaved = ready.reduce((sum, entry) => sum + entry.result!.removedBytes, 0);
  const totalCleared = ready.reduce((sum, entry) => sum + entry.result!.clearedBytes, 0);
  const allProtected = ready.length > 0 && ready.every(entry => entry.result!.payloadUnchanged);

  return (
    <div className="grid min-w-0 gap-5">
      <section className="grid gap-3 rounded-3xl border bg-card p-4 shadow-sm sm:p-5">
        <div>
          <h2 className="font-bold">{l.modeTitle}</h2>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">{l.modeHint}</p>
        </div>
        <div role="tablist" aria-label={l.modeTitle} className="grid gap-2 sm:grid-cols-3">
          {(["all", "location", "ai"] as const).map(item => (
            <button
              key={item}
              type="button"
              role="tab"
              aria-selected={mode === item}
              disabled={busy}
              onClick={() => changeMode(item)}
              className="cursor-pointer rounded-xl border px-4 py-3 text-sm font-semibold text-muted-foreground aria-selected:border-primary aria-selected:bg-primary/10 aria-selected:text-primary disabled:cursor-wait"
            >{l.modes[item]}</button>
          ))}
        </div>
      </section>
      <section className="overflow-hidden rounded-3xl border bg-card shadow-sm">
        <div className="grid gap-5 p-5 sm:p-6 lg:grid-cols-[minmax(0,1fr)_minmax(270px,0.42fr)]">
          <div
            data-testid="metadata-dropzone"
            onDragOver={event => { event.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={onDrop}
            className={`flex min-h-52 flex-col items-center justify-center gap-4 rounded-2xl border-2 border-dashed p-6 text-center transition-colors ${dragging ? "border-primary bg-primary/10" : "border-border bg-muted/35"}`}
          >
            <span className="grid size-12 place-items-center rounded-2xl bg-primary/10 text-primary"><UploadIcon className="size-6" aria-hidden /></span>
            <div>
              <h2 className="text-lg font-bold">{busy ? l.processing : l.dropTitle}</h2>
              <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-muted-foreground">{l.dropHint}</p>
            </div>
            <Button disabled={busy} onClick={() => inputRef.current?.click()}><ImageIcon />{l.chooseFiles}</Button>
            <input
              ref={inputRef}
              type="file"
              multiple
              hidden
              accept=".jpg,.jpeg,.png,.webp,.mp4,.mov,.m4v,image/jpeg,image/png,image/webp,video/mp4,video/quicktime"
              onChange={event => void processFiles(Array.from(event.target.files ?? []))}
            />
            <p className="text-xs font-medium text-muted-foreground">{l.formats}</p>
          </div>

          <div className="grid content-start gap-4 rounded-2xl border bg-background/60 p-4">
            {mode === "location" ? (
              <div className="rounded-xl border bg-card p-3 text-sm leading-6">
                <b className="block font-semibold">{l.locationKeepTitle}</b>
                <span className="mt-1 block text-xs leading-5 text-muted-foreground">{l.locationKeep}</span>
              </div>
            ) : (
              <>
                <div>
                  <h2 className="font-bold">{l.optionsTitle}</h2>
                  <p className="mt-1 text-xs leading-5 text-muted-foreground">{l.optionsHint}</p>
                </div>
                <label className="flex cursor-pointer items-start gap-3 rounded-xl border bg-card p-3 text-sm">
                  <input
                    type="checkbox"
                    className="mt-0.5 size-4 accent-primary"
                    checked={options.preserveDates}
                    disabled={busy}
                    onChange={event => void reprocess({ ...options, preserveDates: event.target.checked })}
                  />
                  <span><b className="block font-semibold">{l.keepDates}</b><span className="mt-1 block text-xs leading-5 text-muted-foreground">{l.keepDatesHint}</span></span>
                </label>
                <label className="flex cursor-pointer items-start gap-3 rounded-xl border bg-card p-3 text-sm">
                  <input
                    type="checkbox"
                    className="mt-0.5 size-4 accent-primary"
                    checked={options.preserveAuthorship}
                    disabled={busy}
                    onChange={event => void reprocess({ ...options, preserveAuthorship: event.target.checked })}
                  />
                  <span><b className="block font-semibold">{l.keepAuthorship}</b><span className="mt-1 block text-xs leading-5 text-muted-foreground">{l.keepAuthorshipHint}</span></span>
                </label>
              </>
            )}
            <div className="flex items-start gap-2 rounded-xl bg-emerald-500/10 p-3 text-xs leading-5 text-emerald-800 dark:text-emerald-200">
              <ShieldCheckIcon className="mt-0.5 size-4 shrink-0" aria-hidden />{l.localOnly}
            </div>
          </div>
        </div>
      </section>

      {mode === "ai" ? (
        <aside className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm leading-6">
          <b>{l.aiBoundaryTitle}</b> {l.aiBoundary}
        </aside>
      ) : mode === "location" ? (
        <aside className="rounded-2xl border border-sky-500/30 bg-sky-500/10 p-4 text-sm leading-6">
          <b>{l.locationBoundaryTitle}</b> {l.locationBoundary}
        </aside>
      ) : mode === "all" ? (
        <aside className="rounded-2xl border bg-card p-4 text-sm leading-6 text-muted-foreground">
          <b className="text-foreground">{l.videoBoundaryTitle}</b> {l.videoBoundary}
        </aside>
      ) : null}

      {entries.length > 0 ? (
        <section className="grid gap-4 rounded-3xl border bg-card p-4 shadow-sm sm:p-6">
          <div className="flex flex-wrap items-center gap-3 border-b pb-4">
            <div className="mr-auto">
              <h2 className="text-lg font-bold">{l.results}</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                {ready.length}/{entries.length} · {l.saved} {formatBytes(totalSaved)} · {l.neutralized} {formatBytes(totalCleared)}
              </p>
            </div>
            <Button variant="outline" size="sm" disabled={!ready.length || busy} onClick={downloadAll}><FileArchiveIcon />{l.downloadAll}</Button>
            <Button variant="ghost" size="sm" disabled={busy} onClick={reset}><RotateCcwIcon />{l.reset}</Button>
          </div>

          {allProtected ? (
            <p role="status" className="flex items-center gap-2 rounded-xl bg-emerald-500/10 px-3 py-2 text-xs font-medium text-emerald-800 dark:text-emerald-200">
              <CheckCircle2Icon className="size-4" aria-hidden />{l.verifiedAll}
            </p>
          ) : null}

          <div className="grid gap-4">
            {entries.map(entry => {
              const result = entry.result;
              const media = result && ["MP4", "MOV", "M4V"].includes(result.format);
              return (
                <article key={entry.id} className="min-w-0 overflow-hidden rounded-2xl border">
                  <div className="flex flex-wrap items-center gap-3 bg-muted/35 p-3 sm:p-4">
                    <div className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-xl bg-background ring-1 ring-border">
                      {entry.previewUrl && !media ? <span aria-hidden className="size-full bg-cover bg-center" style={{ backgroundImage: `url(${entry.previewUrl})` }} /> :
                        entry.previewUrl && media ? <video src={entry.previewUrl} muted playsInline preload="metadata" className="size-full object-cover" /> :
                        media ? <VideoIcon className="size-5 text-muted-foreground" /> : <ImageIcon className="size-5 text-muted-foreground" />}
                    </div>
                    <div className="min-w-0 flex-1">
                      <h3 className="truncate font-semibold" title={entry.file.name}>{entry.file.name}</h3>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {result ? `${result.format} · ${formatBytes(entry.file.size)} → ${formatBytes(result.data.length)}` : formatBytes(entry.file.size)}
                      </p>
                    </div>
                    {result ? (
                      <Button size="sm" variant="outline" onClick={() => download(entry)}><DownloadIcon />{l.download}</Button>
                    ) : null}
                    <Button size="icon" variant="ghost" disabled={busy} aria-label={l.remove} onClick={() => remove(entry.id)}><Trash2Icon /></Button>
                  </div>

                  {entry.error ? (
                    <p role="alert" className="p-4 text-sm text-destructive">{l.errors[entry.error]}</p>
                  ) : result ? (
                    <div className="grid gap-3 p-4">
                      <div className="flex flex-wrap gap-2 text-xs">
                        <span className="rounded-full border px-2.5 py-1 font-medium">{l.saved} {formatBytes(result.removedBytes)}</span>
                        {result.clearedBytes > 0 ? <span className="rounded-full border px-2.5 py-1 font-medium">{l.neutralized} {formatBytes(result.clearedBytes)}</span> : null}
                        <span className={`rounded-full px-2.5 py-1 font-medium ${result.payloadUnchanged ? "bg-emerald-500/10 text-emerald-800 dark:text-emerald-200" : "bg-destructive/10 text-destructive"}`}>
                          {result.payloadUnchanged ? l.payloadVerified : l.payloadFailed}
                        </span>
                      </div>

                      {result.findings.length ? (
                        <div className="overflow-x-auto rounded-xl border">
                          <table className="w-full text-left text-xs">
                            <thead className="bg-muted/60 text-muted-foreground">
                              <tr><th className="px-3 py-2 font-medium">{l.found}</th><th className="px-3 py-2 font-medium">{l.offset}</th><th className="px-3 py-2 font-medium">{l.block}</th><th className="px-3 py-2 font-medium">{l.detail}</th></tr>
                            </thead>
                            <tbody>
                              {result.findings.map((finding, index) => (
                                <tr key={`${finding.kind}-${finding.offset}-${index}`} className="border-t">
                                  <td className="whitespace-nowrap px-3 py-2 font-medium">{l.kinds[KIND_KEYS[finding.kind]]}</td>
                                  <td className="whitespace-nowrap px-3 py-2 font-mono text-muted-foreground">0x{finding.offset.toString(16).toUpperCase().padStart(4, "0")}</td>
                                  <td className="whitespace-nowrap px-3 py-2 text-muted-foreground">{finding.bytes ? formatBytes(finding.bytes) : "—"}</td>
                                  <td className="min-w-40 px-3 py-2 text-muted-foreground">{finding.detail ?? "—"}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      ) : (
                        <p className="flex items-center gap-2 rounded-xl bg-muted/60 p-3 text-sm"><CheckCircle2Icon className="size-4 text-emerald-600" aria-hidden />{l.cleanAlready}</p>
                      )}

                      {mode === "location" && !result.findings.some(item => item.kind === "gps") ? (
                        <p className="flex items-start gap-2 text-xs leading-5 text-muted-foreground"><MapPinIcon className="mt-0.5 size-4 shrink-0" aria-hidden />{l.noGps}</p>
                      ) : null}
                    </div>
                  ) : null}
                </article>
              );
            })}
          </div>
        </section>
      ) : null}

      <section className="grid gap-3 rounded-3xl border bg-card p-5 text-sm shadow-sm sm:grid-cols-3 sm:p-6">
        <div><h2 className="font-bold">{l.howTitle}</h2><p className="mt-1 leading-6 text-muted-foreground">{l.howLocal}</p></div>
        <div><h2 className="font-bold">{l.verifyTitle}</h2><p className="mt-1 leading-6 text-muted-foreground">{l.verifyBody}</p></div>
        <div><h2 className="font-bold">{l.honestyTitle}</h2><p className="mt-1 leading-6 text-muted-foreground">{l.honestyBody}</p></div>
      </section>
    </div>
  );
}
