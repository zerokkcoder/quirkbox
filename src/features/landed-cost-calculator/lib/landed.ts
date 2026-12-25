export type Currency = "USD" | "EUR" | "GBP" | "JPY" | "KRW" | "HKD" | "CNY";

export const currencies: Currency[] = ["USD", "EUR", "GBP", "JPY", "KRW", "HKD", "CNY"];

export type LandedInput = {
  price: number;
  currency: Currency;
  rate: number;
  discountPercent: number;
  shipping: number;
  shippingCurrency: Currency;
  shippingRate: number;
  taxPercent: number;
  quantity: number;
};

export type LandedResult = {
  goodsCny: number;
  shippingCny: number;
  taxCny: number;
  totalCny: number;
  eachCny: number;
};

function valid(value: number, min = 0): boolean {
  return Number.isFinite(value) && value >= min;
}

/**
 * Landed cost = discounted goods + international shipping, then tax on the
 * goods+shipping base. Every currency is converted through its CNY rate first.
 */
export function calculateLanded(input: LandedInput): LandedResult | null {
  const { price, currency, rate, discountPercent, shipping, shippingCurrency, shippingRate, taxPercent, quantity } = input;
  if (
    !valid(price) ||
    !valid(rate, Number.MIN_VALUE) ||
    !valid(discountPercent) ||
    discountPercent > 100 ||
    !valid(shipping) ||
    !valid(shippingRate, Number.MIN_VALUE) ||
    !valid(taxPercent) ||
    taxPercent > 1000 ||
    !Number.isSafeInteger(quantity) ||
    quantity < 1
  ) {
    return null;
  }

  const goodsCny = price * quantity * rate * (1 - discountPercent / 100);
  const shippingCny =
    shippingCurrency === currency ? shipping * rate : shipping * shippingRate;
  const taxBase = goodsCny + shippingCny;
  const taxCny = (taxBase * taxPercent) / 100;
  const totalCny = taxBase + taxCny;
  if (!Number.isFinite(totalCny)) return null;

  return {
    goodsCny,
    shippingCny,
    taxCny,
    totalCny,
    eachCny: totalCny / quantity,
  };
}

export function formatCny(value: number): string {
  if (!Number.isFinite(value)) return "—";
  return new Intl.NumberFormat("zh-CN", {
    style: "currency",
    currency: "CNY",
    maximumFractionDigits: 2,
  }).format(value);
}
