"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeftRightIcon, CopyIcon } from "lucide-react";
import { ShareToXButton } from "@/components/shared/share-to-x-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { siteConfig, type Locale } from "@/config/site";
import { convertAll, formatValue, isBelowAbsoluteZero } from "@/features/unit-converter/lib/convert";
import { evaluate } from "@/features/unit-converter/lib/expression";
import {
  categories,
  categoryIds,
  getCategory,
  type CategoryId,
} from "@/features/unit-converter/lib/types";
import { localizePath } from "@/i18n/navigation";
import { trackEvent } from "@/lib/analytics";
import type { Messages } from "@/lib/i18n";

type Labels = Messages["unitConverter"];
type UnitId = keyof Labels["units"];

function unitLabel(labels: Labels, id: string): string {
  return labels.units[id as UnitId] ?? id;
}

const controlClassName =
  "h-9 w-full min-w-0 rounded-lg border border-input bg-transparent px-2.5 text-sm transition-colors outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30";

export function UnitConverterTool({
  locale,
  labels,
  shareLabels,
}: {
  locale: Locale;
  labels: Labels;
  shareLabels: Messages["share"];
}) {
  const [category, setCategory] = useState<CategoryId>("length");
  const [expression, setExpression] = useState("1");
  const [from, setFrom] = useState("m");
  const [feedback, setFeedback] = useState("");
  const timerRef = useRef<number | null>(null);

  const active = getCategory(category);
  const shareUrl = `${siteConfig.url}${localizePath(locale, "/tools/unit-converter")}`;

  // Keep the source unit valid when the category changes.
  useEffect(() => {
    if (!active.units.some((unit) => unit.id === from)) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- derived from a user-driven category change
      setFrom(active.units.find((unit) => unit.featured)?.id ?? active.units[0].id);
    }
  }, [active, from]);

  useEffect(
    () => () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    },
    []
  );

  const value = useMemo(() => evaluate(expression), [expression]);
  const rows = useMemo(
    () => (value === null ? [] : convertAll(value, from, category)),
    [value, from, category]
  );
  const tooCold = value !== null && isBelowAbsoluteZero(value, from) && category === "temperature";
  const errorText =
    expression.trim() === ""
      ? labels.errorEmpty
      : value === null
        ? labels.errorInvalid
        : tooCold
          ? labels.errorAbsoluteZero
          : "";

  function showFeedback(message: string) {
    setFeedback(message);
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      setFeedback("");
      timerRef.current = null;
    }, 2600);
  }

  async function copyValue(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      showFeedback(labels.copied);
      trackEvent({ name: "unit_converted", metadata: { category, from } });
    } catch {
      showFeedback(labels.copyFailed);
    }
  }

  function changeCategory(next: string) {
    const id = next as CategoryId;
    if (!categoryIds.includes(id)) return;
    setCategory(id);
    const nextCategory = getCategory(id);
    setFrom(nextCategory.units.find((unit) => unit.featured)?.id ?? nextCategory.units[0].id);
  }

  function swapPrimary(next: string) {
    setFrom(next);
  }

  return (
    <div className="flex flex-col gap-6 rounded-2xl border border-border/70 bg-card/40 p-4 sm:p-5">
      <div className="flex flex-col gap-2">
        <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
          {labels.categoryLabel}
        </p>
        <ToggleGroup
          value={[category]}
          onValueChange={(values) => {
            if (values[0]) changeCategory(values[0]);
          }}
          variant="outline"
          className="flex flex-wrap justify-start gap-1.5"
          data-testid="uc-categories"
        >
          {categories.map((item) => (
            <ToggleGroupItem key={item.id} value={item.id} data-testid={`uc-cat-${item.id}`}>
              {labels.categories[item.id]}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>

      <div className="grid gap-3 sm:grid-cols-[1fr_auto_1fr] sm:items-end">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="uc-value" className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
            {labels.valueLabel}
          </label>
          <Input
            id="uc-value"
            value={expression}
            onChange={(event) => setExpression(event.target.value)}
            placeholder={labels.valuePlaceholder}
            spellCheck={false}
            autoComplete="off"
            className="font-mono"
            data-testid="uc-input"
          />
        </div>
        <div className="flex items-center justify-center gap-2 pb-1 text-muted-foreground">
          <ArrowLeftRightIcon className="size-4" aria-hidden />
          <span className="text-xs">{labels.fromLabel}</span>
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="uc-from" className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
            {labels.unitLabel}
          </label>
          <select
            id="uc-from"
            value={from}
            onChange={(event) => setFrom(event.target.value)}
            className={controlClassName}
            data-testid="uc-from"
          >
            {active.units.map((unit) => (
              <option key={unit.id} value={unit.id}>
                {unitLabel(labels, unit.id)}
              </option>
            ))}
          </select>
        </div>
      </div>

      <p className="text-xs text-muted-foreground" data-testid="uc-hint">
        {labels.expressionHint}
      </p>

      {errorText ? (
        <div
          className="rounded-lg border border-dashed border-border px-4 py-6 text-center text-sm text-muted-foreground"
          data-testid="uc-error"
        >
          {errorText}
        </div>
      ) : (
        <div className="flex flex-col gap-2" data-testid="uc-results">
          <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
            {labels.resultsLabel}
          </p>
          <ul className="grid gap-2 sm:grid-cols-2">
            {rows.map((row) => (
              <li
                key={row.unitId}
                className="flex items-center gap-3 rounded-lg border border-border/60 bg-card/60 px-3 py-2"
                data-testid={`uc-row-${row.unitId}`}
              >
                <div className="min-w-0 flex-1">
                  <p className="text-xs text-muted-foreground">{unitLabel(labels, row.unitId)}</p>
                  <code className="font-mono text-sm tabular-nums" data-testid={`uc-value-${row.unitId}`}>
                    {formatValue(row.value)}
                  </code>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label={labels.copy}
                  onClick={() => copyValue(`${formatValue(row.value)} ${unitLabel(labels, row.unitId)}`)}
                  data-testid={`uc-copy-${row.unitId}`}
                >
                  <CopyIcon />
                </Button>
              </li>
            ))}
          </ul>
          <p className="text-xs text-muted-foreground">{labels.swapHint}</p>
          <div className="flex flex-wrap gap-1.5">
            {(active.units.find((unit) => unit.id === from)?.featured
              ? active.units.filter((unit) => unit.featured && unit.id !== from)
              : active.units.filter((unit) => unit.featured).slice(0, 4)
            ).map((unit) => (
              <Button
                key={unit.id}
                variant="outline"
                size="sm"
                onClick={() => swapPrimary(unit.id)}
                data-testid={`uc-swap-${unit.id}`}
              >
                鈫?{unitLabel(labels, unit.id)}
              </Button>
            ))}
          </div>
        </div>
      )}

      <span role="status" className="min-w-0 truncate text-xs text-muted-foreground" data-testid="uc-feedback">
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
          tool="unit-converter"
          title={labels.title}
          description={labels.description}
          url={shareUrl}
        />
      </div>
    </div>
  );
}
