"use client";

import { useMemo, useRef, useState } from "react";
import { CopyIcon } from "lucide-react";
import { ShareToXButton } from "@/components/shared/share-to-x-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { siteConfig, type Locale } from "@/config/site";
import {
  formatNumber,
  formatPercent,
  modes,
  percentChange,
  percentOf,
  reversePercent,
  stackDiscounts,
  tipAmount,
  type Mode,
} from "@/features/percentage-calculator/lib/percent";
import { localizePath } from "@/i18n/navigation";
import { trackEvent } from "@/lib/analytics";
import type { Messages } from "@/lib/i18n";

type Labels = Messages["percentageCalculator"];

function NumberField({
  id,
  testId,
  label,
  value,
  onChange,
  placeholder,
  step = "any",
}: {
  id: string;
  testId: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  step?: string;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
        {label}
      </label>
      <Input
        id={id}
        data-testid={testId}
        type="number"
        step={step}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className="font-mono tabular-nums"
      />
    </div>
  );
}

export function PercentageCalculatorTool({
  locale,
  labels,
  shareLabels,
}: {
  locale: Locale;
  labels: Labels;
  shareLabels: Messages["share"];
}) {
  const [mode, setMode] = useState<Mode>("of");
  const [a, setA] = useState("25");
  const [b, setB] = useState("200");
  const [c, setC] = useState("15");
  const [feedback, setFeedback] = useState("");
  const timerRef = useRef<number | null>(null);
  const shareUrl = `${siteConfig.url}${localizePath(locale, "/tools/percentage-calculator")}`;

  const num = (value: string) => (value.trim() === "" ? Number.NaN : Number(value));

  const defaults: Record<Mode, [string, string, string]> = {
    of: ["25", "200", "15"],
    change: ["100", "125", "15"],
    reverse: ["30", "20", "15"],
    discount: ["100", "20", "10"],
    tip: ["100", "15", "1"],
  };

  function changeMode(next: string) {
    if (!modes.includes(next as Mode)) return;
    setMode(next as Mode);
    const [na, nb, nc] = defaults[next as Mode];
    setA(na);
    setB(nb);
    setC(nc);
  }

  const result = useMemo(() => {
    const x = num(a);
    const y = num(b);
    const p = num(c);
    switch (mode) {
      case "of": {
        const value = percentOf(x, y);
        return value === null ? null : [{ key: "percent", label: labels.resultPercent, value: formatPercent(value) }];
      }
      case "change": {
        const value = percentChange(x, y);
        return value === null ? null : [{ key: "percent", label: labels.resultPercent, value: formatPercent(value) }];
      }
      case "reverse": {
        const value = reversePercent(y, x);
        return value === null ? null : [{ key: "original", label: labels.resultOriginal, value: formatNumber(value) }];
      }
      case "discount": {
        const value = stackDiscounts(x, [y, p]);
        return value === null
          ? null
          : [
              { key: "final", label: labels.resultFinal, value: formatNumber(value) },
              { key: "saved", label: labels.resultSaved, value: formatNumber(x - value) },
            ];
      }
      case "tip": {
        const tip = tipAmount(x, y, Number.isFinite(p) && p > 0 ? Math.floor(p) : 1);
        return tip === null
          ? null
          : [
              { key: "tip", label: labels.resultTip, value: formatNumber(tip.tip) },
              { key: "total", label: labels.resultTotal, value: formatNumber(tip.total) },
              { key: "perPerson", label: labels.resultPerPerson, value: formatNumber(tip.perPerson) },
            ];
      }
    }
  }, [mode, a, b, c, labels]);

  function showFeedback(message: string) {
    setFeedback(message);
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      setFeedback("");
      timerRef.current = null;
    }, 2600);
  }

  async function copyPrimary() {
    if (!result || result.length === 0) return;
    try {
      await navigator.clipboard.writeText(result[0].value);
      showFeedback(labels.copied);
      trackEvent({ name: "percent_calculated", metadata: { mode } });
    } catch {
      showFeedback(labels.copyFailed);
    }
  }

  const labelsFor = (m: Mode) => labels.modes[m];

  return (
    <div className="flex flex-col gap-6 rounded-2xl border border-border/70 bg-card/40 p-4 sm:p-5">
      <ToggleGroup
        value={[mode]}
        onValueChange={(values) => {
          if (values[0]) changeMode(values[0]);
        }}
        variant="outline"
        className="flex flex-wrap justify-start gap-1.5"
        data-testid="pc-modes"
      >
        {modes.map((m) => (
          <ToggleGroupItem key={m} value={m} data-testid={`pc-mode-${m}`}>
            {labelsFor(m)}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>

      <div className="grid gap-3 sm:grid-cols-3">
        {mode === "of" ? (
          <>
            <NumberField id="pc-a" testId="pc-a" label={labels.partLabel} value={a} onChange={setA} />
            <NumberField id="pc-b" testId="pc-b" label={labels.wholeLabel} value={b} onChange={setB} />
          </>
        ) : mode === "change" ? (
          <>
            <NumberField id="pc-a" testId="pc-a" label={labels.fromLabel} value={a} onChange={setA} />
            <NumberField id="pc-b" testId="pc-b" label={labels.toLabel} value={b} onChange={setB} />
          </>
        ) : mode === "reverse" ? (
          <>
            <NumberField id="pc-a" testId="pc-a" label={labels.resultLabel} value={a} onChange={setA} />
            <NumberField id="pc-b" testId="pc-b" label={labels.percentLabel} value={b} onChange={setB} placeholder="20" />
          </>
        ) : mode === "discount" ? (
          <>
            <NumberField id="pc-a" testId="pc-a" label={labels.priceLabel} value={a} onChange={setA} />
            <NumberField id="pc-b" testId="pc-b" label={labels.discount1Label} value={b} onChange={setB} placeholder="20" />
            <NumberField id="pc-c" testId="pc-c" label={labels.discount2Label} value={c} onChange={setC} placeholder="10" />
          </>
        ) : (
          <>
            <NumberField id="pc-a" testId="pc-a" label={labels.billLabel} value={a} onChange={setA} />
            <NumberField id="pc-b" testId="pc-b" label={labels.tipPercentLabel} value={b} onChange={setB} placeholder="15" />
            <NumberField id="pc-c" testId="pc-c" label={labels.peopleLabel} value={c} onChange={setC} placeholder="1" />
          </>
        )}
      </div>

      {result ? (
        <div className="flex flex-col gap-2 rounded-xl border border-primary/30 bg-primary/5 px-4 py-3">
          {result.map((row) => (
            <div key={row.label} className="flex items-center justify-between gap-3">
              <span className="text-xs text-muted-foreground">{row.label}</span>
              <code className="font-mono text-lg font-semibold text-primary tabular-nums" data-testid={`pc-result-${row.label}`}>
                {row.value}
              </code>
            </div>
          ))}
          <div className="flex justify-end">
            <Button variant="ghost" size="sm" onClick={copyPrimary} data-testid="pc-copy">
              <CopyIcon />
              {labels.copy}
            </Button>
          </div>
        </div>
      ) : (
        <div className="rounded-lg border border-dashed border-border px-4 py-6 text-center text-sm text-muted-foreground" data-testid="pc-error">
          {labels.errorInvalid}
        </div>
      )}

      <span role="status" className="min-w-0 truncate text-xs text-muted-foreground" data-testid="pc-feedback">
        {feedback}
      </span>

      <section className="flex flex-col gap-2 rounded-2xl border border-border/70 bg-card/40 px-5 py-4">
        <h2 className="text-sm font-semibold tracking-tight text-primary">{labels.howItWorksTitle}</h2>
        <p className="text-sm leading-6 text-muted-foreground">{labels.howItWorksBody}</p>
        <p className="text-xs text-muted-foreground">{labels.privacyNote}</p>
      </section>

      <div className="flex justify-end">
        <ShareToXButton
          labels={shareLabels}
          tool="percentage-calculator"
          title={labels.title}
          description={labels.description}
          url={shareUrl}
        />
      </div>
    </div>
  );
}
