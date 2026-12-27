export function price(order: { currency: string; amountMinor: number }, locale: string) {
  const format = new Intl.NumberFormat(locale, { style: "currency", currency: order.currency, currencyDisplay: "code" });
  return format.format(order.amountMinor / 10 ** (format.resolvedOptions().maximumFractionDigits ?? 2));
}
