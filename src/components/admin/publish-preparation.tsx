"use client";

import { useRef, useState } from "react";
import {
  ArrowLeftIcon,
  CircleCheckIcon,
  CircleAlertIcon,
  CopyIcon,
  SendIcon,
} from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { checkArticle } from "@/features/publishing/lib/checks";
import type { PublishRecordView } from "@/features/publishing/lib/records";
import { markdownToWeChatHtml } from "@/features/publishing/lib/wechat-html";
import { buildXArticleText } from "@/features/publishing/lib/x-text";
import type { Messages } from "@/lib/i18n";

type Labels = Messages["admin"];
type Platform = "wechat" | "x";

type Article = {
  id: number;
  title: string;
  summary: string;
  content: string;
  slug: string;
  status: string;
  categoryName: string;
  updatedAt: string;
};

type Props = {
  labels: Labels;
  article: Article;
  records: PublishRecordView[];
  siteUrl: string;
  wechatConfigured: boolean;
};

function formatTime(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("sv-SE", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
}

export function PublishPreparation({
  labels,
  article,
  records: initialRecords,
  siteUrl,
  wechatConfigured,
}: Props) {
  const [selected, setSelected] = useState<Platform[]>(["wechat", "x"]);
  const [previewPlatform, setPreviewPlatform] = useState<Platform>("wechat");
  const [copied, setCopied] = useState(false);
  const [records, setRecords] = useState<PublishRecordView[]>(initialRecords);
  const [publishing, setPublishing] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const previewRef = useRef<HTMLDivElement>(null);

  const issues = checkArticle(article, {
    platforms: selected,
    wechatConfigured,
    siteUrl,
  });
  const blocking = issues.filter((issue) => issue.level === "block");
  const xText = buildXArticleText({
    title: article.title,
    content: article.content,
  });
  const wechatHtml = markdownToWeChatHtml(article.content);
  const previewTabs = (["wechat", "x"] as Platform[]).filter((platform) =>
    selected.includes(platform)
  );
  const activePreview = previewTabs.includes(previewPlatform)
    ? previewPlatform
    : previewTabs[0] ?? "wechat";

  const platformLabel = (platform: string) =>
    platform === "wechat" ? labels.wechatDraft : labels.xPost;
  const statusLabel = (status: string) =>
    status === "success"
      ? labels.publishStatusSuccess
      : status === "failed"
        ? labels.publishStatusFailed
        : labels.publishStatusPending;

  function togglePlatform(platform: Platform) {
    setSelected((current) =>
      current.includes(platform)
        ? current.filter((item) => item !== platform)
        : [...current, platform]
    );
  }

  async function copyPreview() {
    const text = previewRef.current?.innerText ?? "";
    if (!text) return;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const textarea = document.createElement("textarea");
        textarea.value = text;
        textarea.style.position = "fixed";
        textarea.style.opacity = "0";
        document.body.appendChild(textarea);
        textarea.select();
        const ok = document.execCommand("copy");
        textarea.remove();
        if (!ok) throw new Error("copy failed");
      }
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      setError(labels.copyFailed);
    }
  }

  async function publish(targets: Platform[], recordId?: number) {
    if (targets.length === 0) {
      setError(labels.publishNoPlatform);
      return;
    }
    // X drafts are prepared locally; only WeChat is sent to the publish API.
    const apiTargets = targets.filter((platform) => platform === "wechat");
    if (apiTargets.length === 0) return;
    if (recordId === undefined && blocking.length > 0) {
      setError(labels.publishBlocked);
      return;
    }
    setPublishing(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/api/admin/articles/${article.id}/publish`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          platforms: apiTargets,
          ...(recordId ? { recordId } : {}),
        }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        results?: { platform: string; status: string; error?: string }[];
        records?: PublishRecordView[];
        error?: string;
      };
      if (!response.ok) {
        setError(labels.publishFailed.replace("{error}", data.error ?? ""));
        return;
      }
      if (data.records) setRecords(data.records);
      const results = data.results ?? [];
      const succeeded = results.filter((result) => result.status === "success");
      const failed = results.filter((result) => result.status === "failed");
      if (succeeded.length > 0) {
        setNotice(
          succeeded
            .map((result) =>
              labels.publishSuccess.replace("{platform}", platformLabel(result.platform))
            )
            .join("；")
        );
      }
      if (failed.length > 0) {
        setError(
          failed
            .map((result) =>
              labels.publishFailed.replace("{error}", result.error ?? "")
            )
            .join("；")
        );
      }
    } catch {
      setError(labels.publishFailed.replace("{error}", "Network error"));
    } finally {
      setPublishing(false);
    }
  }

  return (
    <main className="flex min-h-dvh flex-col gap-4 overflow-y-auto p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link href="/admin" className={buttonVariants({ variant: "outline" })}>
            <ArrowLeftIcon />
            {labels.backToList}
          </Link>
          <div className="flex flex-col">
            <h1 className="font-heading text-2xl font-semibold tracking-tight">
              {labels.publishPreparation}
            </h1>
            <p className="max-w-xl truncate text-sm text-muted-foreground" title={article.title}>
              {article.title}
            </p>
          </div>
        </div>
        <Button
          onClick={() => publish(selected)}
          disabled={publishing || !selected.includes("wechat") || blocking.length > 0}
        >
          <SendIcon />
          {publishing ? labels.publishStatusPending : labels.wechatDraft}
        </Button>
      </div>

      {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
      {notice ? <p role="status" className="text-sm text-primary">{notice}</p> : null}

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <div className="flex flex-col gap-4">
          <section className="grid gap-3 rounded-xl border border-border/70 bg-card p-5">
            <h2 className="font-heading text-lg font-semibold">{labels.publishCheck}</h2>
            {issues.length === 0 ? (
              <p className="flex items-center gap-2 text-sm text-primary">
                <CircleCheckIcon className="size-4" />
                OK
              </p>
            ) : (
              <ul className="grid gap-2">
                {issues.map((issue) => (
                  <li
                    key={issue.code}
                    role={issue.level === "block" ? "alert" : undefined}
                    className={`flex items-start gap-2 text-sm ${
                      issue.level === "block" ? "text-destructive" : "text-muted-foreground"
                    }`}
                  >
                    <CircleAlertIcon className="mt-0.5 size-4 shrink-0" />
                    {issue.message}
                  </li>
                ))}
              </ul>
            )}
            <dl className="grid gap-1 border-t border-border/60 pt-3 text-xs text-muted-foreground">
              <div className="flex gap-2">
                <dt className="shrink-0">{labels.articleTitle}</dt>
                <dd>→ {labels.wechatDraft} / {labels.xPost}</dd>
              </div>
              <div className="flex gap-2">
                <dt className="shrink-0">{labels.articleSummary}</dt>
                <dd>→ {labels.wechatDraft}</dd>
              </div>
              <div className="flex gap-2">
                <dt className="shrink-0">{labels.articleContent}</dt>
                <dd>→ {labels.wechatDraft}</dd>
              </div>
              <div className="flex gap-2">
                <dt className="shrink-0">{labels.sourceLink}</dt>
                <dd>→ {labels.wechatDraft}</dd>
              </div>
            </dl>
          </section>

          <section className="grid gap-3 rounded-xl border border-border/70 bg-card p-5">
            <h2 className="font-heading text-lg font-semibold">{labels.publishPlatforms}</h2>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={selected.includes("wechat")}
                onChange={() => togglePlatform("wechat")}
                className="size-4 accent-primary"
              />
              {labels.wechatDraft}
              {!wechatConfigured ? (
                <span className="text-xs text-destructive">
                  {issues.find((issue) => issue.code === "wechat_not_configured")?.message}
                </span>
              ) : null}
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={selected.includes("x")}
                onChange={() => togglePlatform("x")}
                className="size-4 accent-primary"
              />
              {labels.xManualDraft}
            </label>
            <p className="text-xs text-muted-foreground">{labels.xDraftHint}</p>

          </section>

          <section className="grid gap-3 rounded-xl border border-border/70 bg-card p-5">
            <h2 className="font-heading text-lg font-semibold">{labels.publishRecords}</h2>
            {records.length === 0 ? (
              <p className="text-sm text-muted-foreground">{labels.publishNoRecords}</p>
            ) : (
              <ul className="grid gap-2">
                {records.map((record) => (
                  <li
                    key={record.id}
                    className="flex items-center justify-between gap-3 rounded-lg border border-border/70 p-3"
                  >
                    <div className="flex min-w-0 flex-col gap-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge
                          variant={
                            record.status === "success"
                              ? "secondary"
                              : record.status === "failed"
                                ? "destructive"
                                : "outline"
                          }
                        >
                          {platformLabel(record.platform)} · {statusLabel(record.status)}
                        </Badge>
                        <span className="text-xs text-muted-foreground">
                          {formatTime(record.createdAt)}
                        </span>
                      </div>
                      <span className="text-xs text-muted-foreground">
                        {labels.publishAttempts.replace("{count}", String(record.attempts))}
                      </span>
                      {record.lastError ? (
                        <span className="break-words text-xs text-destructive" title={record.lastError}>
                          {record.lastError}
                        </span>
                      ) : null}
                    </div>
                    {record.platform === "wechat" ? (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={publishing}
                        onClick={() => publish([record.platform as Platform], record.id)}
                      >
                        {record.status === "failed" ? labels.retryPublish : labels.publishAgain}
                      </Button>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <div className="flex flex-col gap-4">
          <section className="grid gap-3 rounded-xl border border-border/70 bg-card p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <h2 className="font-heading text-lg font-semibold">{labels.publishPreview}</h2>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={copyPreview}
                  disabled={previewTabs.length === 0}
                >
                  <CopyIcon />
                  {copied ? labels.copied : labels.copyPreview}
                </Button>
              </div>
              {previewTabs.length > 1 ? (
                <div className="flex gap-1 rounded-lg bg-muted p-1">
                  {previewTabs.map((platform) => (
                    <button
                      key={platform}
                      type="button"
                      onClick={() => {
                        setPreviewPlatform(platform);
                        setCopied(false);
                      }}
                      className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                        activePreview === platform
                          ? "bg-card text-foreground shadow-sm"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {platform === "wechat" ? labels.wechatDraft : labels.xPost}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
            {previewTabs.length === 0 ? (
              <p className="text-sm text-muted-foreground">{labels.publishNoPlatform}</p>
            ) : activePreview === "wechat" ? (
              <div
                ref={previewRef}
                className="wechat-preview max-h-[620px] overflow-y-auto rounded-lg border border-[#d7e8dc] bg-[#fffdf8] p-5"
                dangerouslySetInnerHTML={{ __html: wechatHtml }}
              />
            ) : (
              <div className="flex flex-col gap-3">
                <p className="text-xs text-muted-foreground">{labels.xDraftHint}</p>
                <a
                  href="https://x.com/compose/articles"
                  target="_blank"
                  rel="noopener noreferrer"
                  className={buttonVariants({ variant: "outline", size: "sm" })}
                >
                  {labels.openXDrafts}
                </a>
                <div className="rounded-lg border border-border/70 p-3">
                  <div ref={previewRef} className="whitespace-pre-wrap text-sm">
                    {xText}
                  </div>
                </div>
              </div>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}
