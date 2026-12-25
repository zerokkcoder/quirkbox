"use client";

import { useEffect, useMemo, useState } from "react";
import { ShareToXButton } from "@/components/shared/share-to-x-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { siteConfig, type Locale } from "@/config/site";
import { loadFx } from "@/features/landed-cost-calculator/lib/fx-cache";
import {
  calculateLanded,
  currencies,
  formatCny,
  type Currency,
} from "@/features/landed-cost-calculator/lib/landed";
import { localizePath } from "@/i18n/navigation";
import { trackEvent } from "@/lib/analytics";
import type { Messages } from "@/lib/i18n";

type Labels = Messages["landedCostCalculator"];

const selectClass =
  "h-9 w-full min-w-0 rounded-lg border border-input bg-transparent px-2.5 text-sm transition-colors outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30";

export function LandedCostCalculatorTool({
  locale,
  labels,
  shareLabels,
}: {
  locale: Locale;
  labels: Labels;
  shareLabels: Messages["share"];
}) {
  const [price, setPrice] = useState("100");
  const [currency, setCurrency] = useState<Currency>("USD");
  const [discount, setDiscount] = useState("0");
  const [shipping, setShipping] = useState("0");
  const [shippingCurrency, setShippingCurrency] = useState<Currency>("USD");
  const [tax, setTax] = useState("0");
  const [quantity, setQuantity] = useState("1");
  const [rates, setRates] = useState<Record<Currency, number> | null>(null);
  const [fxMeta, setFxMeta] = useState({ source: "", updatedAt: "" });
  const [manualRate, setManualRate] = useState("");
  const shareUrl = `${siteConfig.url}${localizePath(locale, "/tools/landed-cost-calculator")}`;

  useEffect(() => {
    let alive = true;
    const today = new Date().toISOString().slice(0, 10);
    loadFx({ today }).then((result) => {
      if (!alive) return;
      setRates(result.rates);
      setFxMeta({ source: result.source, updatedAt: result.updatedAt });
    });
    return () => {
      alive = false;
    };
  }, []);

  const num = (value: string) => (value.trim() === "" ? Number.NaN : Number(value));
  const rate = manualRate.trim() !== "" ? num(manualRate) : (rates?.[currency] ?? Number.NaN);
  const shippingRate = rates?.[shippingCurrency] ?? Number.NaN;

  const result = useMemo(
    () =>
      calculateLanded({
        price: num(price),
        currency,
        rate,
        discountPercent: num(discount),
        shipping: num(shipping),
        shippingCurrency,
        shippingRate,
        taxPercent: num(tax),
        quantity: num(quantity),
      }),
    [price, currency, rate, discount, shipping, shippingCurrency, shippingRate, tax, quantity]
  );

  const rateLabel = rates?.[currency]?.toFixed(currency === "JPY" || currency === "KRW" ? 5 : 3) ?? "…";

  return (
    <div className="flex flex-col gap-6 rounded-2xl border border-border/70 bg-card/40 p-4 sm:p-5">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="lc-currency" className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
            {labels.currencyLabel}
          </label>
          <select id="lc-currency" value={currency} onChange={(e) => {
            setCurrency(e.target.value as Currency);
            setManualRate("");
          }} className={selectClass} data-testid="lc-currency">
            {currencies.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="lc-price" className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
            {labels.priceLabel}
          </label>
          <Input id="lc-price" data-testid="lc-price" type="number" min={0} step="any" value={price} onChange={(e) => setPrice(e.target.value)} className="font-mono tabular-nums" />
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="lc-discount" className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
            {labels.discountLabel}
          </label>
          <Input id="lc-discount" data-testid="lc-discount" type="number" min={0} max={100} step="any" value={discount} onChange={(e) => setDiscount(e.target.value)} className="font-mono tabular-nums" />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="lc-tax" className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
            {labels.taxLabel}
          </label>
          <Input id="lc-tax" data-testid="lc-tax" type="number" min={0} step="any" value={tax} onChange={(e) => setTax(e.target.value)} className="font-mono tabular-nums" />
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="lc-shipping" className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
            {labels.shippingLabel}
          </label>
          <Input id="lc-shipping" data-testid="lc-shipping" type="number" min={0} step="any" value={shipping} onChange={(e) => setShipping(e.target.value)} className="font-mono tabular-nums" />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="lc-shipping-currency" className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
            {labels.shippingCurrencyLabel}
          </label>
          <select id="lc-shipping-currency" value={shippingCurrency} onChange={(e) => setShippingCurrency(e.target.value as Currency)} className={selectClass} data-testid="lc-shipping-currency">
            {currencies.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="lc-quantity" className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
            {labels.quantityLabel}
          </label>
          <Input id="lc-quantity" data-testid="lc-quantity" type="number" min={1} step={1} value={quantity} onChange={(e) => setQuantity(e.target.value)} className="font-mono tabular-nums" />
        </div>
      </div>

      <div className="flex flex-col gap-1.5 rounded-lg border border-border/60 px-3 py-2.5">
        <div className="flex items-center justify-between gap-3">
          <span className="text-xs text-muted-foreground">
            {labels.rateLabel} {currency} → CNY
          </span>
          <code className="font-mono text-sm text-primary tabular-nums" data-testid="lc-rate">{rateLabel}</code>
        </div>
        <Input
          data-testid="lc-manual-rate"
          type="number"
          min={0}
          step="any"
          value={manualRate}
          onChange={(e) => setManualRate(e.target.value)}
          placeholder={labels.manualRatePlaceholder}
          className="h-8 font-mono text-xs"
        />
        <p className="text-[11px] text-muted-foreground" data-testid="lc-fx-status">
          {fxMeta.source === "fallback" ? labels.fxFallback : labels.fxLive.replace("{date}", fxMeta.updatedAt)}
        </p>
      </div>

      {result ? (
        <div className="flex flex-col gap-2 rounded-xl border border-primary/30 bg-primary/5 px-4 py-3">
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs text-muted-foreground">{labels.totalLabel}</span>
            <code className="font-mono text-2xl font-semibold text-primary tabular-nums" data-testid="lc-total">{formatCny(result.totalCny)}</code>
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs text-muted-foreground">{labels.eachLabel}</span>
            <code className="font-mono text-sm tabular-nums" data-testid="lc-each">{formatCny(result.eachCny)}</code>
          </div>
          <div className="grid grid-cols-3 gap-2 border-t border-border/60 pt-2 text-xs">
            <div><p className="text-muted-foreground">{labels.goodsLabel}</p><p className="font-mono tabular-nums" data-testid="lc-goods">{formatCny(result.goodsCny)}</p></div>
            <div><p className="text-muted-foreground">{labels.shippingCostLabel}</p><p className="font-mono tabular-nums" data-testid="lc-shipping-cost">{formatCny(result.shippingCny)}</p></div>
            <div><p className="text-muted-foreground">{labels.taxCostLabel}</p><p className="font-mono tabular-nums" data-testid="lc-tax-cost">{formatCny(result.taxCny)}</p></div>
          </div>
          <div className="flex justify-end">
            <Button variant="ghost" size="sm" onClick={() => trackEvent({ name: "landed_calculated", metadata: { currency } })} data-testid="lc-track">
              {labels.recalculate}
            </Button>
          </div>
        </div>
      ) : (
        <div className="rounded-lg border border-dashed border-border px-4 py-6 text-center text-sm text-muted-foreground" data-testid="lc-error">
          {labels.errorInvalid}
        </div>
      )}

      <section className="flex flex-col gap-2 rounded-2xl border border-border/70 bg-card/40 px-5 py-4">
        <h2 className="text-sm font-semibold tracking-tight text-primary">{labels.howItWorksTitle}</h2>
        <p className="text-sm leading-6 text-muted-foreground">{labels.howItWorksBody}</p>
        <p className="text-xs text-muted-foreground">{labels.privacyNote}</p>
      </section>

      <div className="flex justify-end">
        <ShareToXButton labels={shareLabels} tool="landed-cost-calculator" title={labels.title} description={labels.description} url={shareUrl} />
      </div>
    </div>
  );
}
