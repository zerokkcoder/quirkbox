"use client";

import { useCallback, useEffect, useRef, useState, type DragEvent } from "react";
import { CameraIcon, ClipboardIcon, DownloadIcon, ImageIcon, Trash2Icon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import type { Messages } from "@/lib/i18n";
import { trackEvent } from "@/lib/analytics";
import {
  recognizeImage,
  releaseOcrWorker,
  setOcrProgressHandler,
  type OcrLanguage,
} from "@/features/image-to-text/lib/ocr";
import { downloadText, validateImage } from "@/features/image-to-text/lib/validate";

type Labels = Messages["imageToText"];
type Status = "idle" | "recognizing" | "done" | "error";

export function ImageToTextTool({ labels }: { labels: Labels }) {
  const [status, setStatus] = useState<Status>("idle");
  const [progress, setProgress] = useState(0);
  const [text, setText] = useState("");
  const [fileName, setFileName] = useState("");
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const [dragging, setDragging] = useState(false);
  const [language, setLanguage] = useState<OcrLanguage>("auto");

  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const previewUrlRef = useRef<string | null>(null);
  const mountedRef = useRef(true);
  const runRef = useRef<(file: File) => void>(() => {});
  const feedbackTimer = useRef<number | null>(null);

  const run = useCallback(
    async (file: File) => {
      const problem = validateImage(file);
      if (problem) {
        setStatus("error");
        setError(labels.errors[problem]);
        return;
      }

      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
      const url = URL.createObjectURL(file);
      previewUrlRef.current = url;

      setPreviewUrl(url);
      setFileName(file.name);
      setText("");
      setError("");
      setFeedback("");
      setProgress(0);
      setStatus("recognizing");

      try {
        const recognized = await recognizeImage(file, language);
        if (!mountedRef.current) return;
        setText(recognized.trim());
        setStatus("done");
        trackEvent({ name: "image_to_text_recognized" });
      } catch {
        if (!mountedRef.current) return;
        setError(labels.errors.failed);
        setStatus("error");
      }
    },
    [labels, language]
  );

  useEffect(() => {
    runRef.current = (file) => void run(file);
  }, [run]);

  useEffect(() => {
    mountedRef.current = true;
    setOcrProgressHandler((value) => {
      if (!mountedRef.current) return;
      setProgress(Math.round(value * 100));
    });

    function onPaste(event: ClipboardEvent) {
      const file = Array.from(event.clipboardData?.files ?? []).find((item) =>
        item.type.startsWith("image/")
      );
      if (!file) return;
      event.preventDefault();
      runRef.current(file);
    }
    window.addEventListener("paste", onPaste);

    return () => {
      mountedRef.current = false;
      window.removeEventListener("paste", onPaste);
      setOcrProgressHandler(() => {});
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
      void releaseOcrWorker();
      if (feedbackTimer.current !== null) window.clearTimeout(feedbackTimer.current);
    };
  }, []);

  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    const file = Array.from(event.dataTransfer.files)[0];
    if (file) runRef.current(file);
  }

  function clear() {
    setText("");
    setFileName("");
    setStatus("idle");
    setError("");
    setFeedback("");
    setProgress(0);
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
    setPreviewUrl(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
    if (cameraInputRef.current) cameraInputRef.current.value = "";
    void releaseOcrWorker();
  }

  function flash(message: string) {
    setFeedback(message);
    if (feedbackTimer.current !== null) window.clearTimeout(feedbackTimer.current);
    feedbackTimer.current = window.setTimeout(() => {
      setFeedback("");
      feedbackTimer.current = null;
    }, 2600);
  }

  async function copy() {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      flash(labels.copied);
    } catch {
      flash(labels.copyFailed);
    }
  }

  const busy = status === "recognizing";

  return (
    <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
      <div className="flex min-w-0 flex-col gap-4">
        <div
          data-testid="itt-dropzone"
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          className={`flex min-h-64 flex-col items-center justify-center gap-4 rounded-2xl border-2 border-dashed p-6 text-center transition-colors ${
            dragging ? "border-primary bg-primary/10" : "border-border/70 bg-card/50"
          }`}
        >
          <span className="flex size-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <ImageIcon aria-hidden className="size-6" />
          </span>
          <div>
            <h2 data-testid="itt-drop-title" className="text-base font-semibold">
              {labels.dropTitle}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">{labels.dropHint}</p>
            <p className="mt-2 text-xs text-muted-foreground">{labels.formats}</p>
            <p className="mt-1 text-xs text-muted-foreground">{labels.languages}</p>
          </div>
          <div className="flex flex-wrap justify-center gap-2">
            <Button
              variant="outline"
              size="sm"
              data-testid="itt-choose"
              onClick={(event) => {
                event.stopPropagation();
                fileInputRef.current?.click();
              }}
            >
              <ImageIcon data-icon="inline-start" />
              {labels.chooseAction}
            </Button>
            <Button
              variant="outline"
              size="sm"
              data-testid="itt-camera"
              onClick={(event) => {
                event.stopPropagation();
                cameraInputRef.current?.click();
              }}
            >
              <CameraIcon data-icon="inline-start" />
              {labels.cameraAction}
            </Button>
          </div>
          <input
            ref={fileInputRef}
            data-testid="itt-file"
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) runRef.current(file);
            }}
          />
          <input
            ref={cameraInputRef}
            data-testid="itt-camera-file"
            type="file"
            accept="image/png,image/jpeg,image/webp"
            capture="environment"
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) runRef.current(file);
            }}
          />
        </div>

        <p className="text-xs leading-5 text-muted-foreground">{labels.firstLoad}</p>

        <div className="flex flex-col gap-2 rounded-xl border border-border/70 bg-card/40 p-3">
          <p className="text-xs font-medium text-muted-foreground">{labels.languageLabel}</p>
          <ToggleGroup
            variant="outline"
            size="sm"
            className="w-full"
            value={[language]}
            onValueChange={(values) => {
              const next = values[0];
              if (next) setLanguage(next as OcrLanguage);
            }}
          >
            {(["auto", "simplified", "traditional"] as const).map((option) => (
              <ToggleGroupItem
                key={option}
                value={option}
                data-testid={`itt-lang-${option}`}
              >
                {labels.languageOptions[option]}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          <p className="text-[11px] leading-4 text-muted-foreground">{labels.languageHint}</p>
        </div>

        <p data-testid="itt-privacy" className="text-xs leading-5 text-muted-foreground">
          {labels.privacyNote}
        </p>

        {previewUrl ? (
          <div className="rounded-2xl border border-border/70 bg-card/40 p-3">
            <p data-testid="itt-file-name" className="mb-2 truncate text-xs text-muted-foreground">
              {fileName}
            </p>
            {/* eslint-disable-next-line @next/next/no-img-element -- local object URL, not a remote image */}
            <img
              src={previewUrl}
              alt={fileName}
              data-testid="itt-preview"
              className="max-h-64 w-full rounded-xl border border-border/60 object-contain"
            />
          </div>
        ) : null}

        {busy ? (
          <div data-testid="itt-progress-wrap" className="flex flex-col gap-2">
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>{labels.progress}</span>
              <span data-testid="itt-progress-value">{progress}%</span>
            </div>
            <div
              role="progressbar"
              data-testid="itt-progress"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={progress}
              className="h-2 overflow-hidden rounded-full bg-muted"
            >
              <div className="h-full rounded-full bg-primary" style={{ width: `${progress}%` }} />
            </div>
          </div>
        ) : null}

        {error ? (
          <p data-testid="itt-error" role="alert" className="text-sm text-muted-foreground">
            {error}
          </p>
        ) : null}
      </div>

      <div className="flex min-w-0 flex-col gap-4 rounded-2xl border border-border/70 bg-card/60 p-4">
        <div className="flex items-center justify-between gap-3">
          <h2 data-testid="itt-result-title" className="text-sm font-semibold text-primary">
            {labels.resultTitle}
          </h2>
          <span data-testid="itt-count" className="text-[11px] text-muted-foreground">
            {text.length} {labels.characters}
          </span>
        </div>
        <p className="text-xs text-muted-foreground">{labels.resultHint}</p>
        <textarea
          data-testid="itt-text"
          aria-label={labels.resultTitle}
          value={text}
          onChange={(event) => setText(event.target.value)}
          rows={14}
          className="scrollbar-slim w-full min-w-0 resize-y rounded-xl border border-border/70 bg-background/70 p-3 font-mono text-sm leading-6 outline-none focus-visible:border-ring"
        />
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            data-testid="itt-copy"
            disabled={!text}
            onClick={() => void copy()}
          >
            <ClipboardIcon data-icon="inline-start" />
            {labels.copy}
          </Button>
          <Button
            variant="outline"
            size="sm"
            data-testid="itt-download"
            disabled={!text}
            onClick={() => downloadText(text, `starrudder-ocr-${Date.now()}.txt`)}
          >
            <DownloadIcon data-icon="inline-start" />
            {labels.download}
          </Button>
          <Button variant="ghost" size="sm" data-testid="itt-clear" onClick={clear}>
            <Trash2Icon data-icon="inline-start" />
            {labels.clear}
          </Button>
        </div>
        <p aria-live="polite" data-testid="itt-feedback" className="text-xs text-muted-foreground">
          {feedback}
        </p>
      </div>
    </div>
  );
}
