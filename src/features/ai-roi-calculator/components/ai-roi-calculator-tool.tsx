"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { ChevronDownIcon, CopyIcon, RotateCcwIcon } from "lucide-react";
import { ShareToXButton } from "@/components/shared/share-to-x-button";
import { Button } from "@/components/ui/button";
import {
  Collapsible,
  CollapsiblePanel,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { siteConfig, type Locale } from "@/config/site";
import { calculateAIRoi } from "@/features/ai-roi-calculator/lib/model";
import { stateToParams } from "@/features/ai-roi-calculator/lib/settings";
import {
  applyPreset,
  defaultPreset,
  presetIds,
  type AIRoiState,
} from "@/features/ai-roi-calculator/lib/types";
import { localizePath } from "@/i18n/navigation";
import { trackEvent } from "@/lib/analytics";
import type { Messages } from "@/lib/i18n";
import { replaceSearchState } from "@/lib/url-state";
import { useDebouncedCallback } from "@/lib/use-debounced";

type Labels = Messages["aiRoiCalculator"];
type Step = "cost" | "benefit" | "timing";
type SelectablePreset = (typeof presetIds)[number];

function numberFormat(locale: Locale) {
  return locale === "zh-Hant" ? "zh-Hant" : "en-US";
}

function formatMoney(value: number, locale: Locale): string {
  return new Intl.NumberFormat(numberFormat(locale), {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(value);
}

function formatPercent(value: number): string {
  return `${value.toFixed(value >= 100 ? 0 : 1)}%`;
}

function formatHours(value: number): string {
  return `${Number(value.toFixed(1))}h`;
}

function MoneyInput({
  id,
  testId,
  value,
  onChange,
  step = 100,
}: {
  id: string;
  testId: string;
  value: number;
  onChange: (value: number) => void;
  step?: number;
}) {
  return (
    <div className="relative">
      <span className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-xs text-muted-foreground">
        $
      </span>
      <Input
        id={id}
        data-testid={testId}
        type="number"
        min={0}
        step={step}
        value={value}
        className="pl-6"
        onChange={(event) => onChange(Math.max(0, Number(event.target.value) || 0))}
      />
    </div>
  );
}

function SliderField({
  id,
  testId,
  label,
  hint,
  value,
  min,
  max,
  step,
  display,
  onChange,
}: {
  id: string;
  testId: string;
  label: string;
  hint: string;
  value: number;
  min: number;
  max: number;
  step: number;
  display: string;
  onChange: (value: number) => void;
}) {
  return (
    <Field>
      <div className="flex items-center justify-between gap-3">
        <FieldLabel htmlFor={id}>{label}</FieldLabel>
        <span data-testid={`${testId}-value`} className="text-xs font-semibold text-primary">
          {display}
        </span>
      </div>
      <input
        id={id}
        data-testid={testId}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="h-2 w-full cursor-pointer accent-primary"
      />
      <FieldDescription>{hint}</FieldDescription>
    </Field>
  );
}

function MetricCard({
  testId,
  label,
  value,
  hint,
}: {
  testId: string;
  label: string;
  value: string;
  hint: string;
}) {
  return (
    <div data-testid={testId} className="rounded-xl border border-border/70 bg-card/70 p-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 font-heading text-xl font-semibold tracking-tight tabular-nums">{value}</p>
      <p className="mt-1 text-[11px] leading-4 text-muted-foreground">{hint}</p>
    </div>
  );
}

export function AIRoiCalculatorTool({
  locale,
  labels,
  shareLabels,
  initialState,
}: {
  locale: Locale;
  labels: Labels;
  shareLabels: Messages["share"];
  initialState: AIRoiState;
}) {
  const pathname = usePathname();
  const [state, setState] = useState<AIRoiState>(initialState);
  const [feedback, setFeedback] = useState("");
  const [activeStep, setActiveStep] = useState<Step>("cost");
  const costRef = useRef<HTMLDivElement>(null);
  const benefitRef = useRef<HTMLDivElement>(null);
  const timingRef = useRef<HTMLDivElement>(null);
  const feedbackTimer = useRef<number | null>(null);

  const result = useMemo(() => calculateAIRoi(state), [state]);
  const shareUrl = `${siteConfig.url}${localizePath(locale, "/tools/ai-roi-calculator")}`;

  // Keep the URL shareable without calling history.replaceState on every keystroke.
  const syncUrl = useDebouncedCallback((next: AIRoiState) => {
    replaceSearchState(pathname, new URLSearchParams(window.location.search), stateToParams(next));
  });

  useEffect(() => {
    return () => {
      if (feedbackTimer.current !== null) window.clearTimeout(feedbackTimer.current);
    };
  }, []);

  function updateState(patch: Partial<AIRoiState>) {
    const next = { ...state, ...patch, preset: "custom" as const };
    setState(next);
    syncUrl(next);
  }

  function selectPreset(preset: SelectablePreset) {
    const next = applyPreset(state, preset);
    setState(next);
    syncUrl(next);
    trackEvent({ name: "ai_roi_preset", metadata: { preset } });
  }

  function resetToPreset() {
    const preset = presetIds.includes(state.preset as SelectablePreset)
      ? (state.preset as SelectablePreset)
      : defaultPreset;
    const next = applyPreset(state, preset);
    setState(next);
    syncUrl(next);
  }

  function focusStep(step: Step) {
    setActiveStep(step);
    const target =
      step === "cost" ? costRef.current : step === "benefit" ? benefitRef.current : timingRef.current;
    target?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function flash(message: string) {
    setFeedback(message);
    if (feedbackTimer.current !== null) window.clearTimeout(feedbackTimer.current);
    feedbackTimer.current = window.setTimeout(() => {
      setFeedback("");
      feedbackTimer.current = null;
    }, 2600);
  }

  async function copySummary() {
    const copy = labels.copy;
    const payback =
      result.paybackMonths === null
        ? labels.results.never
        : `${result.paybackMonths.toFixed(1)} ${labels.results.months}`;
    const text = [
      copy.title,
      `${copy.horizon}: ${state.horizonYears} ${copy.years}`,
      `${copy.people}: ${state.users}`,
      `${copy.savedHours}: ${formatHours(state.hoursSavedPerWeek)}`,
      `${copy.adoption}: ${state.adoption}%`,
      `${copy.npv}: ${formatMoney(result.npv, locale)}`,
      `${copy.roi}: ${formatPercent(result.roi)}`,
      `${copy.payback}: ${payback}`,
      copy.disclaimer,
    ].join("\n");

    try {
      await navigator.clipboard.writeText(text);
      flash(labels.actions.copied);
    } catch {
      flash(labels.actions.copyFailed);
    }
  }

  const paybackText =
    result.paybackMonths === null
      ? labels.results.never
      : `${result.paybackMonths.toFixed(1)} ${labels.results.months}`;
  const breakdownTotal =
    result.breakdown.labor + result.breakdown.revenue + result.breakdown.errorReduction;
  const breakdownShare = (value: number) => (breakdownTotal > 0 ? (value / breakdownTotal) * 100 : 0);
  const steps: { id: Step; label: string }[] = [
    { id: "cost", label: labels.guide.step1 },
    { id: "benefit", label: labels.guide.step2 },
    { id: "timing", label: labels.guide.step3 },
  ];

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(320px,0.85fr)] lg:items-start">
      <div className="flex min-w-0 flex-col gap-5">
        <div className="rounded-2xl border border-border/70 bg-card/50 p-4">
          <ToggleGroup
            data-testid="roi-presets"
            className="w-full flex-wrap gap-2"
            variant="outline"
            value={presetIds.includes(state.preset as SelectablePreset) ? [state.preset] : []}
            onValueChange={(values) => {
              const next = values[0];
              if (next) selectPreset(next as SelectablePreset);
            }}
          >
            {presetIds.map((preset) => (
              <ToggleGroupItem key={preset} value={preset} data-testid={`roi-preset-${preset}`}>
                {labels.presets[preset]}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          <p className="mt-2 text-xs text-muted-foreground">{labels.guide.hint}</p>
          <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label={labels.guide.hint}>
            {steps.map((step) => (
              <button
                key={step.id}
                type="button"
                data-testid={`roi-step-${step.id}`}
                aria-current={activeStep === step.id ? "step" : undefined}
                onClick={() => focusStep(step.id)}
                className={`rounded-full border px-3 py-1 text-xs transition-colors ${
                  activeStep === step.id
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border/70 text-muted-foreground hover:text-foreground"
                }`}
              >
                {step.label}
              </button>
            ))}
          </div>
        </div>

        <div ref={costRef} className="scroll-mt-24 rounded-2xl border border-primary/25 bg-primary/5 p-4">
          <h2 className="mb-4 text-sm font-semibold text-primary">{labels.sections.cost}</h2>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="roi-users">{labels.fields.users}</FieldLabel>
              <Input
                id="roi-users"
                data-testid="roi-users"
                type="number"
                min={1}
                step={1}
                value={state.users}
                onChange={(event) => updateState({ users: Number(event.target.value) || 1 })}
              />
              <FieldDescription>{labels.fields.usersHint}</FieldDescription>
            </Field>
            <SliderField
              id="roi-subscription"
              testId="roi-subscription"
              label={labels.fields.monthlyPlatformCost}
              hint={labels.fields.monthlyPlatformCostHint}
              value={state.monthlyPlatformCost}
              min={0}
              max={20000}
              step={100}
              display={formatMoney(state.monthlyPlatformCost, locale)}
              onChange={(value) => updateState({ monthlyPlatformCost: value })}
            />
            <Field>
              <FieldLabel htmlFor="roi-implementation">{labels.fields.implementationCost}</FieldLabel>
              <MoneyInput
                id="roi-implementation"
                testId="roi-implementation"
                value={state.implementationCost}
                onChange={(value) => updateState({ implementationCost: value })}
              />
              <FieldDescription>{labels.fields.implementationCostHint}</FieldDescription>
            </Field>
          </FieldGroup>
        </div>

        <div ref={benefitRef} className="scroll-mt-24 rounded-2xl border border-primary/25 bg-primary/5 p-4">
          <h2 className="mb-4 text-sm font-semibold text-primary">{labels.sections.benefit}</h2>
          <FieldGroup>
            <SliderField
              id="roi-hours"
              testId="roi-hours"
              label={labels.fields.hoursSavedPerWeek}
              hint={labels.fields.hoursSavedPerWeekHint}
              value={state.hoursSavedPerWeek}
              min={0}
              max={20}
              step={0.5}
              display={formatHours(state.hoursSavedPerWeek)}
              onChange={(value) => updateState({ hoursSavedPerWeek: value })}
            />
            <SliderField
              id="roi-adoption"
              testId="roi-adoption"
              label={labels.fields.adoption}
              hint={labels.fields.adoptionHint}
              value={state.adoption}
              min={0}
              max={100}
              step={5}
              display={formatPercent(state.adoption)}
              onChange={(value) => updateState({ adoption: value })}
            />
          </FieldGroup>
        </div>

        <div ref={timingRef} className="scroll-mt-24 rounded-2xl border border-border/70 bg-card/50 p-4">
          <h2 className="mb-4 text-sm font-semibold text-primary">{labels.sections.timing}</h2>
          <Collapsible>
            <CollapsibleTrigger data-testid="roi-advanced-toggle">
              <span className="flex items-center gap-2">{labels.actions.fineTune}</span>
              <ChevronDownIcon
                data-icon="inline-end"
                className="transition-transform group-data-panel-open/collapsible-trigger:rotate-180"
              />
            </CollapsibleTrigger>
            <CollapsiblePanel>
              <FieldGroup className="pt-4">
                <Field>
                  <FieldLabel htmlFor="roi-hourly-rate">{labels.fields.hourlyRate}</FieldLabel>
                  <MoneyInput
                    id="roi-hourly-rate"
                    testId="roi-hourly-rate"
                    value={state.hourlyRate}
                    step={5}
                    onChange={(value) => updateState({ hourlyRate: value })}
                  />
                  <FieldDescription>{labels.fields.hourlyRateHint}</FieldDescription>
                </Field>
                <Field>
                  <FieldLabel htmlFor="roi-value-capture">{labels.fields.valueCapture}</FieldLabel>
                  <Input
                    id="roi-value-capture"
                    data-testid="roi-value-capture"
                    type="number"
                    min={0}
                    max={100}
                    step={5}
                    value={state.valueCapture}
                    onChange={(event) => updateState({ valueCapture: Number(event.target.value) || 0 })}
                  />
                  <FieldDescription>{labels.fields.valueCaptureHint}</FieldDescription>
                </Field>
                <Field>
                  <FieldLabel htmlFor="roi-maintenance">{labels.fields.monthlyMaintenanceCost}</FieldLabel>
                  <MoneyInput
                    id="roi-maintenance"
                    testId="roi-maintenance"
                    value={state.monthlyMaintenanceCost}
                    onChange={(value) => updateState({ monthlyMaintenanceCost: value })}
                  />
                  <FieldDescription>{labels.fields.monthlyMaintenanceCostHint}</FieldDescription>
                </Field>
                <Field>
                  <FieldLabel htmlFor="roi-revenue">{labels.fields.monthlyRevenueGain}</FieldLabel>
                  <MoneyInput
                    id="roi-revenue"
                    testId="roi-revenue"
                    value={state.monthlyRevenueGain}
                    onChange={(value) => updateState({ monthlyRevenueGain: value })}
                  />
                  <FieldDescription>{labels.fields.monthlyRevenueGainHint}</FieldDescription>
                </Field>
                <Field>
                  <FieldLabel htmlFor="roi-error-savings">{labels.fields.monthlyErrorSavings}</FieldLabel>
                  <MoneyInput
                    id="roi-error-savings"
                    testId="roi-error-savings"
                    value={state.monthlyErrorSavings}
                    onChange={(value) => updateState({ monthlyErrorSavings: value })}
                  />
                  <FieldDescription>{labels.fields.monthlyErrorSavingsHint}</FieldDescription>
                </Field>
                <Field>
                  <FieldLabel htmlFor="roi-ramp">{labels.fields.rampUpMonths}</FieldLabel>
                  <Input
                    id="roi-ramp"
                    data-testid="roi-ramp"
                    type="number"
                    min={0}
                    max={36}
                    step={1}
                    value={state.rampUpMonths}
                    onChange={(event) => updateState({ rampUpMonths: Number(event.target.value) || 0 })}
                  />
                  <FieldDescription>{labels.fields.rampUpMonthsHint}</FieldDescription>
                </Field>
                <Field>
                  <FieldLabel htmlFor="roi-horizon">{labels.fields.horizonYears}</FieldLabel>
                  <Input
                    id="roi-horizon"
                    data-testid="roi-horizon"
                    type="number"
                    min={1}
                    max={10}
                    step={1}
                    value={state.horizonYears}
                    onChange={(event) => updateState({ horizonYears: Number(event.target.value) || 1 })}
                  />
                  <FieldDescription>{labels.fields.horizonYearsHint}</FieldDescription>
                </Field>
                <Field>
                  <FieldLabel htmlFor="roi-discount">{labels.fields.discountRate}</FieldLabel>
                  <Input
                    id="roi-discount"
                    data-testid="roi-discount"
                    type="number"
                    min={0}
                    max={50}
                    step={1}
                    value={state.discountRate}
                    onChange={(event) => updateState({ discountRate: Number(event.target.value) || 0 })}
                  />
                  <FieldDescription>{labels.fields.discountRateHint}</FieldDescription>
                </Field>
                <Field>
                  <FieldLabel htmlFor="roi-revenue-total">{labels.fields.annualRevenue}</FieldLabel>
                  <MoneyInput
                    id="roi-revenue-total"
                    testId="roi-revenue-total"
                    value={state.annualRevenue}
                    onChange={(value) => updateState({ annualRevenue: value })}
                  />
                  <FieldDescription>{labels.fields.annualRevenueHint}</FieldDescription>
                </Field>
              </FieldGroup>
            </CollapsiblePanel>
          </Collapsible>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" data-testid="roi-reset" onClick={resetToPreset}>
            <RotateCcwIcon data-icon="inline-start" />
            {labels.actions.reset}
          </Button>
        </div>
      </div>

      <aside className="h-fit min-w-0 lg:sticky lg:top-[var(--tool-sticky-top)]">
        <div className="flex flex-col gap-4 rounded-2xl border border-border/70 bg-card/60 p-4">
          <h2 data-testid="roi-results-title" className="text-sm font-semibold text-primary">
            {labels.results.title}
          </h2>
          <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3">
            <MetricCard
              testId="roi-npv"
              label={labels.results.npv}
              value={formatMoney(result.npv, locale)}
              hint={labels.results.npvHint}
            />
            <MetricCard
              testId="roi-roi"
              label={labels.results.roi}
              value={formatPercent(result.roi)}
              hint={labels.results.roiHint}
            />
            <MetricCard
              testId="roi-payback"
              label={labels.results.payback}
              value={paybackText}
              hint={labels.results.paybackHint}
            />
          </div>

          <div className="grid grid-cols-2 gap-3 text-sm">
            <div data-testid="roi-net-benefit">
              <p className="text-xs text-muted-foreground">{labels.results.netBenefit}</p>
              <p className="font-medium tabular-nums">{formatMoney(result.netBenefit, locale)}</p>
            </div>
            <div data-testid="roi-total-costs">
              <p className="text-xs text-muted-foreground">{labels.results.totalCosts}</p>
              <p className="font-medium tabular-nums">{formatMoney(result.totalCosts, locale)}</p>
            </div>
            <div data-testid="roi-breakeven-hours">
              <p className="text-xs text-muted-foreground">{labels.results.breakevenHours}</p>
              <p className="font-medium tabular-nums">
                {result.breakevenHoursPerWeek === null
                  ? "—"
                  : formatHours(result.breakevenHoursPerWeek)}
              </p>
            </div>
            <div data-testid="roi-investment-share">
              <p className="text-xs text-muted-foreground">{labels.results.investmentShare}</p>
              <p className="font-medium tabular-nums">
                {result.investmentShareOfRevenue === null
                  ? "—"
                  : formatPercent(result.investmentShareOfRevenue)}
              </p>
            </div>
          </div>

          <div>
            <h3 className="mb-2 text-xs font-semibold text-primary">{labels.results.breakdown}</h3>
            <div className="flex flex-col gap-2">
              {[
                { key: "labor", label: labels.results.labor, value: result.breakdown.labor },
                { key: "revenue", label: labels.results.revenue, value: result.breakdown.revenue },
                {
                  key: "errorReduction",
                  label: labels.results.errorReduction,
                  value: result.breakdown.errorReduction,
                },
              ].map((item) => (
                <div key={item.key} data-testid={`roi-breakdown-${item.key}`}>
                  <div className="flex justify-between gap-3 text-xs">
                    <span className="text-muted-foreground">{item.label}</span>
                    <span className="tabular-nums">{formatMoney(item.value, locale)}</span>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-primary/70"
                      style={{ width: `${breakdownShare(item.value)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table data-testid="roi-years" className="w-full text-left text-xs tabular-nums">
              <thead className="text-muted-foreground">
                <tr>
                  <th className="py-1 pr-2 font-medium">{labels.results.year}</th>
                  <th className="py-1 pr-2 font-medium">{labels.results.benefits}</th>
                  <th className="py-1 pr-2 font-medium">{labels.results.costs}</th>
                  <th className="py-1 font-medium">{labels.results.net}</th>
                </tr>
              </thead>
              <tbody>
                {result.years.map((row) => (
                  <tr key={row.year} className="border-t border-border/60">
                    <td className="py-1 pr-2">{row.year}</td>
                    <td className="py-1 pr-2">{formatMoney(row.benefits, locale)}</td>
                    <td className="py-1 pr-2">{formatMoney(row.costs, locale)}</td>
                    <td className="py-1">{formatMoney(row.net, locale)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" data-testid="roi-copy" onClick={() => void copySummary()}>
              <CopyIcon data-icon="inline-start" />
              {labels.actions.copySummary}
            </Button>
            <ShareToXButton
              labels={shareLabels}
              tool="ai-roi-calculator"
              title={labels.title}
              description={labels.intro}
              url={shareUrl}
              size="sm"
            />
          </div>
          <p aria-live="polite" data-testid="roi-feedback" className="text-xs text-muted-foreground">
            {feedback || labels.results.note}
          </p>
        </div>
      </aside>
    </div>
  );
}
