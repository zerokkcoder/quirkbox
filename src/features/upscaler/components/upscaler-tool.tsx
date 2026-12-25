"use client";

import { useCallback, useEffect, useRef, useState, type ChangeEvent, type DragEvent } from "react";
import { usePathname } from "next/navigation";
import { ChevronsLeftRightIcon, RotateCcwIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { UploadPanel, imageFiles } from "@/features/image-studio/components/drop-zone";
import { downloadBlob } from "@/features/image-studio/lib/output";
import { estimateSeconds, formatBytes, planUpscale, stateToParams } from "@/features/upscaler/lib/plan";
import { overlap, wasmTile, webgpuTile, type UpscalerState } from "@/features/upscaler/lib/types";
import type { RunRequest, WorkerEvent } from "@/features/upscaler/lib/messages";
import type { Provider } from "@/features/upscaler/lib/engine";
import type { Messages } from "@/lib/i18n";
import { replaceSearchState } from "@/lib/url-state";

type Source = { width: number; height: number; image: ImageData; file: File; url: string };
type Result = {
  blob: Blob;
  url: string;
  width: number;
  height: number;
  provider: Provider | "fast";
  ms: number;
};

type Plan = ReturnType<typeof planUpscale>;

const workerUrl = new URL("../lib/worker.ts", import.meta.url);

export function UpscalerTool({
  labels,
  initialState,
}: {
  labels: Messages["upscaler"];
  initialState: UpscalerState;
}) {
  const pathname = usePathname();
  const [state, setState] = useState(initialState);
  const [source, setSource] = useState<Source | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [split, setSplit] = useState(50);
  const [mobile, setMobile] = useState(
    () => typeof window !== "undefined" && window.matchMedia("(max-width: 767px)").matches
  );
  const [webgpu, setWebgpu] = useState(false);
  const [dragging, setDragging] = useState(false);

  const workerRef = useRef<Worker | null>(null);
  const idRef = useRef(0);
  const sourceRef = useRef<Source | null>(null);
  const stateRef = useRef(state);
  const resultRef = useRef<Result | null>(null);
  const planRef = useRef<Plan>({});
  const inputRef = useRef<HTMLInputElement>(null);
  const compareRef = useRef<HTMLDivElement>(null);
  const draggingCompare = useRef(false);
  const addFilesRef = useRef<(files: File[]) => void>(() => {});

  useEffect(() => { stateRef.current = state; }, [state]);
  useEffect(() => { sourceRef.current = source; }, [source]);
  useEffect(() => { resultRef.current = result; }, [result]);

  useEffect(() => {
    const media = window.matchMedia("(max-width: 767px)");
    const update = () => setMobile(media.matches);
    media.addEventListener("change", update);

    const gpu = (navigator as Navigator & { gpu?: { requestAdapter(): Promise<unknown> } }).gpu;
    void gpu?.requestAdapter().then((adapter) => setWebgpu(Boolean(adapter))).catch(() => {});

    return () => media.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    const onPaste = (event: ClipboardEvent) => {
      const files = imageFiles(event.clipboardData?.files);
      if (!files.length) return;
      event.preventDefault();
      addFilesRef.current(files);
    };
    window.addEventListener("paste", onPaste);
    return () => {
      window.removeEventListener("paste", onPaste);
      if (sourceRef.current) URL.revokeObjectURL(sourceRef.current.url);
      if (resultRef.current) URL.revokeObjectURL(resultRef.current.url);
      workerRef.current?.terminate();
    };
  }, []);

  const updateState = useCallback((patch: Partial<UpscalerState>) => {
    const next = { ...stateRef.current, ...patch };
    setState(next);
    stateRef.current = next;
    const params = new URLSearchParams(window.location.search);
    replaceSearchState(pathname, params, stateToParams(next));
  }, [pathname]);

  const addFile = useCallback(async (file: File) => {
    const bitmap = await createImageBitmap(file);
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) {
      bitmap.close();
      return;
    }
    context.drawImage(bitmap, 0, 0);
    bitmap.close();

    const url = URL.createObjectURL(file);
    if (sourceRef.current) URL.revokeObjectURL(sourceRef.current.url);
    if (resultRef.current) URL.revokeObjectURL(resultRef.current.url);
    setResult(null);
    resultRef.current = null;
    setError("");
    setProgress(0);
    setSource({
      width: canvas.width,
      height: canvas.height,
      image: context.getImageData(0, 0, canvas.width, canvas.height),
      file,
      url,
    });
  }, []);

  useEffect(() => {
    addFilesRef.current = (files) => {
      if (files.length > 1) setError(labels.singleImage);
      else if (files.length === 1) void addFile(files[0]).catch(() => setError(labels.errorGeneric));
    };
  }, [addFile, labels.errorGeneric, labels.singleImage]);

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);
    addFilesRef.current(imageFiles(event.dataTransfer.files));
  };

  const onInput = (event: ChangeEvent<HTMLInputElement>) => {
    addFilesRef.current(imageFiles(event.target.files));
    event.target.value = "";
  };

  const publish = useCallback(async (canvas: HTMLCanvasElement, provider: Provider | "fast", ms: number) => {
    const settings = stateRef.current;
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, `image/${settings.format}`, settings.quality / 100)
    );
    if (!blob) {
      setBusy(false);
      setError(labels.errorGeneric);
      return;
    }
    const url = URL.createObjectURL(blob);
    if (resultRef.current) URL.revokeObjectURL(resultRef.current.url);
    const next: Result = {
      blob, url, width: canvas.width, height: canvas.height, provider, ms,
    };
    setResult(next);
    resultRef.current = next;
    setBusy(false);
    setProgress(100);
    setStatus(`${labels.resultTitle} · ${(ms / 1000).toFixed(1)}s · ${provider}`);
  }, [labels]);

  const handleWorkerMessage = useCallback((event: MessageEvent<WorkerEvent>) => {
    const message = event.data;
    if (message.id !== idRef.current) return;

    if (message.type === "ready") {
      setStatus(`${labels.loadingModel} · ${message.provider}`);
      return;
    }
    if (message.type === "progress") {
      setProgress(Math.round((message.done / message.total) * 100));
      setStatus(`${labels.processing} ${message.done}/${message.total}`);
      return;
    }
    if (message.type === "error") {
      setBusy(false);
      setError(labels.errorModel);
      setStatus("");
      return;
    }
    if (message.type !== "done") return;

    void (async () => {
      const plan = planRef.current.plan;
      if (!plan) return;
      const full = document.createElement("canvas");
      full.width = message.width;
      full.height = message.height;
      const fullContext = full.getContext("2d");
      if (!fullContext) return;
      fullContext.putImageData(
        new ImageData(new Uint8ClampedArray(message.rgba), message.width, message.height), 0, 0
      );

      const target = document.createElement("canvas");
      target.width = plan.outputWidth;
      target.height = plan.outputHeight;
      const context = target.getContext("2d");
      if (!context) return;
      context.imageSmoothingQuality = "high";
      context.drawImage(full, 0, 0, target.width, target.height);
      await publish(target, message.provider, message.ms);
    })();
  }, [publish, labels]);

  const run = useCallback(async () => {
    const current = sourceRef.current;
    if (!current || busy) return;
    const settings = stateRef.current;
    const planned = planUpscale(current.width, current.height, settings, mobile);
    planRef.current = planned;
    if (!planned.plan) {
      setError(labels.errorSize);
      return;
    }

    const plan = planned.plan;
    setError("");
    setBusy(true);
    setProgress(0);

    // Fast path: no model, no worker. Browser-native high-quality resampling.
    if (plan.passes === 0) {
      const started = performance.now();
      setStatus(labels.processing);
      try {
        let bitmap: ImageBitmap;
        try {
          bitmap = await createImageBitmap(current.file, {
            resizeWidth: plan.outputWidth,
            resizeHeight: plan.outputHeight,
            resizeQuality: "high",
          });
        } catch {
          bitmap = await createImageBitmap(current.file);
        }
        const canvas = document.createElement("canvas");
        canvas.width = plan.outputWidth;
        canvas.height = plan.outputHeight;
        const context = canvas.getContext("2d");
        if (!context) throw new Error("Canvas is unavailable");
        context.imageSmoothingQuality = "high";
        context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        bitmap.close();
        await publish(canvas, "fast", Math.round(performance.now() - started));
      } catch (error) {
        setBusy(false);
        setError(error instanceof Error ? error.message : labels.errorGeneric);
      }
      return;
    }

    setStatus(labels.loadingModel);
    const request: RunRequest = {
      type: "run",
      id: ++idRef.current,
      rgba: current.image.data.slice().buffer as ArrayBuffer,
      srcW: current.width,
      srcH: current.height,
      passes: plan.passes,
      tile: webgpu ? webgpuTile : wasmTile,
      overlap,
      ultra: settings.ultra,
      preferred: "webgpu",
      denoise: settings.denoise,
      sharpen: settings.sharpen,
    };
    function workerFailed() {
      workerRef.current?.terminate();
      workerRef.current = null;
      setBusy(false);
      setStatus("");
      setError(labels.errorModel);
    }
    try {
      if (!workerRef.current) {
        workerRef.current = new Worker(workerUrl, { type: "module" });
        workerRef.current.onmessage = handleWorkerMessage;
        workerRef.current.onerror = workerFailed;
      }
      workerRef.current.postMessage(request, [request.rgba]);
    } catch {
      workerFailed();
    }
  }, [busy, handleWorkerMessage, labels, mobile, publish, webgpu]);

  const plan = source ? planUpscale(source.width, source.height, state, mobile).plan : undefined;
  const seconds = source && plan
    ? estimateSeconds(
        plan.passes === 0 ? plan.outputWidth * plan.outputHeight : source.width * source.height,
        webgpu,
        plan.passes,
        state.ultra
      )
    : 0;

  function updateSplit(clientX: number) {
    const rect = compareRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0) return;
    const value = ((clientX - rect.left) / rect.width) * 100;
    setSplit(Math.min(100, Math.max(0, value)));
  }

  return (
    <div className="flex flex-col gap-6">
      <input ref={inputRef} type="file" accept="image/*" className="hidden" onChange={onInput} data-testid="upscaler-input" />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div
          className="flex min-h-72 flex-col gap-3 rounded-2xl border border-border/70 bg-card/40 p-4"
          onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
        >
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          {source ? (
            <div className="flex flex-1 flex-col gap-3">
              <div
                data-testid="upscaler-compare"
                role={result ? "slider" : undefined}
                aria-label={result ? labels.compare : undefined}
                aria-valuemin={result ? 0 : undefined}
                aria-valuemax={result ? 100 : undefined}
                aria-valuenow={result ? Math.round(split) : undefined}
                tabIndex={result ? 0 : undefined}
                onPointerDown={(event) => {
                  if (!result) return;
                  draggingCompare.current = true;
                  event.currentTarget.setPointerCapture(event.pointerId);
                  updateSplit(event.clientX);
                }}
                onPointerMove={(event) => {
                  if (draggingCompare.current) updateSplit(event.clientX);
                }}
                onPointerUp={(event) => {
                  draggingCompare.current = false;
                  if (event.currentTarget.hasPointerCapture(event.pointerId)) {
                    event.currentTarget.releasePointerCapture(event.pointerId);
                  }
                }}
                onPointerCancel={() => { draggingCompare.current = false; }}
                onDragStart={(event) => event.preventDefault()}
                onKeyDown={(event) => {
                  if (!result) return;
                  if (event.key === "ArrowLeft") {
                    event.preventDefault();
                    setSplit((value) => Math.max(0, value - 2));
                  }
                  if (event.key === "ArrowRight") {
                    event.preventDefault();
                    setSplit((value) => Math.min(100, value + 2));
                  }
                }}
                className={`flex w-full touch-none select-none justify-center rounded-xl border border-border bg-background/50 p-2 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none ${result ? "cursor-col-resize" : ""}`}
              >
                {/* Wrapper shrink-wraps the image so the divider and clip path
                    follow the visible pixels, including tall portrait images. */}
                <div ref={compareRef} className="relative inline-block max-w-full overflow-hidden rounded-lg">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={source.url}
                    alt=""
                    draggable={false}
                    className="pointer-events-none block h-auto max-h-[28rem] max-w-full w-auto"
                  />
                  {result && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={result.url}
                      alt=""
                      draggable={false}
                      className="pointer-events-none absolute inset-0 size-full"
                      style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}
                    />
                  )}
                  {result && (
                    <div
                      className="pointer-events-none absolute inset-y-0 z-10 w-px bg-primary"
                      style={{ left: `${split}%` }}
                    >
                      <span className="absolute left-1/2 top-1/2 flex size-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-primary bg-background text-primary shadow-lg">
                        <ChevronsLeftRightIcon className="size-3.5" />
                      </span>
                    </div>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-3">
                <Button type="button" variant="outline" size="sm" onClick={() => inputRef.current?.click()}>
                  <RotateCcwIcon className="size-4" />
                  {labels.browse}
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">
                {source.width} × {source.height} → {plan ? `${plan.outputWidth} × ${plan.outputHeight}` : "—"}
              </p>
            </div>
          ) : (
            <UploadPanel
              labels={{ dropTitle: labels.dropTitle, pasteHint: labels.pasteHint, browse: labels.browse, addMore: labels.browse }}
              dragging={dragging}
              onBrowse={() => inputRef.current?.click()}
            />
          )}
        </div>

        <div className="flex flex-col gap-4 rounded-2xl border border-border/70 bg-card/40 p-4">
          <Field>
            <FieldLabel>{labels.targetTitle}</FieldLabel>
            <ToggleGroup
              variant="outline"
              value={[state.preset]}
              onValueChange={(value) => {
                if (value[0]) updateState({ preset: value[0] as UpscalerState["preset"] });
              }}
            >
              <ToggleGroupItem value="4k" data-testid="upscaler-4k">{labels.target4k}</ToggleGroupItem>
              <ToggleGroupItem value="8k" disabled={mobile} data-testid="upscaler-8k">{labels.target8k}</ToggleGroupItem>
              <ToggleGroupItem value="16k" disabled={mobile} data-testid="upscaler-16k">{labels.target16k}</ToggleGroupItem>
            </ToggleGroup>
            <FieldDescription>{mobile ? labels.mobileNote : labels.fastHint}</FieldDescription>
          </Field>

          <Field>
            <FieldLabel>{labels.highQuality}</FieldLabel>
            <ToggleGroup
              variant="outline"
              value={[state.hq ? "on" : "off"]}
              onValueChange={(value) => {
                if (value[0]) updateState({ hq: value[0] === "on" });
              }}
            >
              <ToggleGroupItem value="off" data-testid="upscaler-fast">{labels.fast}</ToggleGroupItem>
              <ToggleGroupItem value="on" data-testid="upscaler-hq">{labels.highQualityOn}</ToggleGroupItem>
            </ToggleGroup>
            {state.hq && <FieldDescription>{labels.highQualityHint}</FieldDescription>}
          </Field>

          {state.hq && (
            <details className="group rounded-xl border border-border/70 bg-background/30">
              <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 text-sm font-medium [&::-webkit-details-marker]:hidden">
                <span>{labels.advancedTitle}</span>
                <span className="text-xs font-normal text-muted-foreground">
                  {labels.denoise} {state.denoise} · {labels.sharpen} {state.sharpen}
                </span>
              </summary>
              <div className="grid gap-4 border-t border-border/70 px-4 py-4 sm:grid-cols-2">
                <Field className="sm:col-span-2">
                  <FieldLabel>{labels.modelTitle}</FieldLabel>
                  <ToggleGroup
                    variant="outline"
                    value={[state.ultra ? "ultra" : "standard"]}
                    onValueChange={(value) => {
                      if (value[0]) updateState({ ultra: value[0] === "ultra" });
                    }}
                  >
                    <ToggleGroupItem value="standard" data-testid="upscaler-model-standard">{labels.modelStandard}</ToggleGroupItem>
                    <ToggleGroupItem value="ultra" data-testid="upscaler-model-ultra">{labels.modelUltra}</ToggleGroupItem>
                  </ToggleGroup>
                  <FieldDescription>{state.ultra ? labels.modelUltraHint : labels.modelStandardHint}</FieldDescription>
                </Field>
                <Field>
                  <FieldLabel htmlFor="upscaler-denoise">{labels.denoise}</FieldLabel>
                  <div className="flex items-center gap-3">
                    <input
                      id="upscaler-denoise"
                      type="range"
                      min={0}
                      max={100}
                      value={state.denoise}
                      onChange={(event) => updateState({ denoise: Number(event.target.value) })}
                      className="w-full accent-primary"
                    />
                    <span className="w-8 text-center font-mono text-sm">{state.denoise}</span>
                  </div>
                </Field>
                <Field>
                  <FieldLabel htmlFor="upscaler-sharpen">{labels.sharpen}</FieldLabel>
                  <div className="flex items-center gap-3">
                    <input
                      id="upscaler-sharpen"
                      type="range"
                      min={0}
                      max={100}
                      value={state.sharpen}
                      onChange={(event) => updateState({ sharpen: Number(event.target.value) })}
                      className="w-full accent-primary"
                    />
                    <span className="w-8 text-center font-mono text-sm">{state.sharpen}</span>
                  </div>
                </Field>
              </div>
            </details>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <Field>
              <FieldLabel>{labels.formatTitle}</FieldLabel>
              <ToggleGroup
                variant="outline"
                value={[state.format]}
                onValueChange={(value) => {
                  if (value[0]) updateState({ format: value[0] as UpscalerState["format"] });
                }}
              >
                <ToggleGroupItem value="png">PNG</ToggleGroupItem>
                <ToggleGroupItem value="jpeg">JPG</ToggleGroupItem>
                <ToggleGroupItem value="webp">WebP</ToggleGroupItem>
              </ToggleGroup>
            </Field>
            <Field>
              <FieldLabel htmlFor="upscaler-quality">{labels.quality}</FieldLabel>
              <div className="flex items-center gap-3">
                <input
                  id="upscaler-quality"
                  type="range"
                  min={1}
                  max={100}
                  value={state.quality}
                  onChange={(event) => updateState({ quality: Number(event.target.value) })}
                  className="w-full accent-primary"
                />
                <span className="w-8 text-center font-mono text-sm">{state.quality}</span>
              </div>
            </Field>
          </div>

          {plan && (
            <p className="text-xs leading-5 text-muted-foreground">
              {labels.outputSize} {plan.outputWidth} × {plan.outputHeight} · {labels.estimate.replace("{seconds}", String(seconds))} · {labels.memoryHint.replace("{mb}", formatBytes(plan.outputBytes))}
            </p>
          )}

          <Button type="button" onClick={() => void run()} disabled={!source || busy} data-testid="upscaler-run">
            {busy ? `${labels.processing} ${progress}%` : labels.start}
          </Button>
          {result && (
            <Button
              type="button"
              variant="outline"
              onClick={() => downloadBlob(result.blob, `starrudder-upscaled-${result.width}x${result.height}.${state.format === "jpeg" ? "jpg" : state.format}`)}
              data-testid="upscaler-download"
            >
              {labels.download}
            </Button>
          )}
          <p role="status" className="text-xs text-primary">{status}</p>
        </div>
      </div>

      <div className="flex flex-col gap-2 text-xs leading-5 text-muted-foreground">
        <p>{labels.privacyNote}</p>
        <p>{labels.disclaimer}</p>
        <p>{labels.limitsNote}</p>
      </div>
    </div>
  );
}
