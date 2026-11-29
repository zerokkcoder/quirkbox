export type Mode = "of" | "change" | "reverse" | "discount" | "tip";

export const modes: Mode[] = ["of", "change", "reverse", "discount", "tip"];

/** X is what percent of Y? */
export function percentOf(part: number, whole: number): number | null {
  if (!Number.isFinite(part) || !Number.isFinite(whole) || whole === 0) return null;
  return (part / whole) * 100;
}

/** Percentage change from a to b. */
export function percentChange(from: number, to: number): number | null {
  if (!Number.isFinite(from) || !Number.isFinite(to) || from === 0) return null;
  return ((to - from) / from) * 100;
}

/** Given a percentage and a result, what was the original value? */
export function reversePercent(percent: number, result: number): number | null {
  if (!Number.isFinite(percent) || !Number.isFinite(result) || percent === 0) return null;
  return result / (percent / 100);
}

/** What is p% of a value? */
export function percentAmount(value: number, percent: number): number | null {
  if (!Number.isFinite(value) || !Number.isFinite(percent)) return null;
  return (value * percent) / 100;
}

/** Final price after stacking discounts, e.g. 20% then 10%. */
export function stackDiscounts(price: number, discounts: number[]): number | null {
  if (!Number.isFinite(price) || price < 0) return null;
  if (discounts.some((d) => !Number.isFinite(d) || d < 0 || d > 100)) return null;
  return discounts.reduce((total, d) => total * (1 - d / 100), price);
}

/** Tip and total for a bill at a given tip percentage. */
export function tipAmount(bill: number, tipPercent: number, people = 1): {
  tip: number;
  total: number;
  perPerson: number;
} | null {
  if (!Number.isFinite(bill) || bill < 0 || !Number.isFinite(tipPercent) || tipPercent < 0) return null;
  if (!Number.isInteger(people) || people < 1) return null;
  const tip = (bill * tipPercent) / 100;
  const total = bill + tip;
  return { tip, total, perPerson: total / people };
}

export function formatPercent(value: number): string {
  if (!Number.isFinite(value)) return "—";
  const digits = Math.abs(value) < 10 ? 2 : Math.abs(value) < 100 ? 1 : 0;
  return `${Number(value.toFixed(digits))}%`;
}

export function formatNumber(value: number): string {
  if (!Number.isFinite(value)) return "—";
  return Number(value.toPrecision(12)).toString();
}
