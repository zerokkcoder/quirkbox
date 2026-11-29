"use client";

import { useMemo, useState } from "react";
import { ShareToXButton } from "@/components/shared/share-to-x-button";
import { Button } from "@/components/ui/button";
import { siteConfig, type Locale } from "@/config/site";
import { analyzeResume } from "@/features/resume-ats-checker/lib/ats";
import { localizePath } from "@/i18n/navigation";
import { trackEvent } from "@/lib/analytics";
import type { Messages } from "@/lib/i18n";

type Labels = Messages["resumeAtsChecker"];

export function ResumeAtsCheckerTool({
  locale,
  labels,
  shareLabels,
}: {
  locale: Locale;
  labels: Labels;
  shareLabels: Messages["share"];
}) {
  const [resume, setResume] = useState("");
  const [jd, setJd] = useState("");
  const [showMissing, setShowMissing] = useState(true);
  const shareUrl = `${siteConfig.url}${localizePath(locale, "/tools/resume-ats-checker")}`;

  const result = useMemo(
    () => (resume.trim() && jd.trim() ? analyzeResume(resume, jd) : null),
    [resume, jd]
  );

  const coverageText = result ? `${Math.round(result.coverage * 100)}%` : "—";

  return (
    <div className="flex flex-col gap-6 rounded-2xl border border-border/70 bg-card/40 p-4 sm:p-5">
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="ats-resume" className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
            {labels.resumeLabel}
          </label>
          <textarea
            id="ats-resume"
            data-testid="ats-resume"
            value={resume}
            onChange={(e) => setResume(e.target.value)}
            placeholder={labels.resumePlaceholder}
            rows={10}
            spellCheck={false}
            className="w-full min-w-0 resize-y rounded-lg border border-input bg-transparent p-3 text-sm leading-6 outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30"
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="ats-jd" className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
            {labels.jdLabel}
          </label>
          <textarea
            id="ats-jd"
            data-testid="ats-jd"
            value={jd}
            onChange={(e) => setJd(e.target.value)}
            placeholder={labels.jdPlaceholder}
            rows={10}
            spellCheck={false}
            className="w-full min-w-0 resize-y rounded-lg border border-input bg-transparent p-3 text-sm leading-6 outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30"
          />
        </div>
      </div>

      {result ? (
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-2 rounded-xl border border-primary/30 bg-primary/5 px-4 py-3">
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs text-muted-foreground">{labels.coverageLabel}</span>
              <code className="font-mono text-2xl font-semibold text-primary tabular-nums" data-testid="ats-coverage">
                {coverageText}
              </code>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
              <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: coverageText }} data-testid="ats-bar" />
            </div>
            <p className="text-xs text-muted-foreground" data-testid="ats-summary">
              {labels.summary
                .replace("{matched}", String(result.matched.length))
                .replace("{total}", String(result.totalKeywords))
                .replace("{words}", String(result.resumeWords))}
            </p>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{labels.matchedLabel}</p>
                <span className="text-xs text-primary" data-testid="ats-matched-count">{result.matched.length}</span>
              </div>
              <div className="flex flex-wrap gap-1.5" data-testid="ats-matched">
                {result.matched.map((word) => (
                  <span key={word} className="rounded-md border border-primary/30 bg-primary/10 px-2 py-0.5 font-mono text-xs text-primary">
                    {word}
                  </span>
                ))}
              </div>
            </div>
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{labels.missingLabel}</p>
                <Button variant="ghost" size="sm" onClick={() => setShowMissing((v) => !v)} data-testid="ats-missing-toggle">
                  {showMissing ? labels.hide : labels.show}
                </Button>
              </div>
              {showMissing ? (
                <div className="flex flex-wrap gap-1.5" data-testid="ats-missing">
                  {result.missing.map((word) => (
                    <span key={word} className="rounded-md border border-destructive/30 bg-destructive/10 px-2 py-0.5 font-mono text-xs text-destructive">
                      {word}
                    </span>
                  ))}
                </div>
              ) : null}
            </div>
          </div>

          {result.repeated.length > 0 ? (
            <div className="flex flex-col gap-2 rounded-lg border border-border/60 px-3 py-2.5">
              <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{labels.repeatedLabel}</p>
              <div className="flex flex-wrap gap-1.5" data-testid="ats-repeated">
                {result.repeated.map(({ word, count }) => (
                  <span key={word} className="rounded-md bg-muted px-2 py-0.5 font-mono text-xs">
                    {word} ×{count}
                  </span>
                ))}
              </div>
              <p className="text-[11px] text-muted-foreground">{labels.repeatedHint}</p>
            </div>
          ) : null}

          <div className="flex justify-end">
            <Button variant="outline" size="sm" onClick={() => trackEvent({ name: "ats_checked", metadata: { coverage: result.coverage } })} data-testid="ats-track">
              {labels.recalculate}
            </Button>
          </div>
        </div>
      ) : (
        <div className="rounded-lg border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground" data-testid="ats-empty">
          {labels.errorEmpty}
        </div>
      )}

      <section className="flex flex-col gap-2 rounded-2xl border border-border/70 bg-card/40 px-5 py-4">
        <h2 className="text-sm font-semibold tracking-tight text-primary">{labels.howItWorksTitle}</h2>
        <p className="text-sm leading-6 text-muted-foreground">{labels.howItWorksBody}</p>
        <p className="text-xs text-muted-foreground">{labels.privacyNote}</p>
      </section>

      <div className="flex justify-end">
        <ShareToXButton labels={shareLabels} tool="resume-ats-checker" title={labels.title} description={labels.description} url={shareUrl} />
      </div>
    </div>
  );
}
