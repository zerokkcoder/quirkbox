import Link from "next/link";
import { ArrowUpRight, PackageOpen } from "lucide-react";
import { siteConfig, type Locale } from "@/config/site";
import { localizePath } from "@/i18n/navigation";
import { getMessages } from "@/lib/i18n";
import { effects } from "../effects/catalog";
import { grantsFor, orderFor, ordersFor } from "./orders";
import { RenewalButton } from "./renewal-button";
import { TestCheckout } from "./test-checkout";
import { sandboxOffer, sandboxMerchant } from "./pancake";
import { OrderRefresh } from "./order-refresh";
import { price } from "./money";

export type Search = Promise<Record<string, string | string[] | undefined>>;

export async function Purchases({ locale, userId, downloads, result, search }: {
  locale: Locale; userId: string; downloads: boolean; result: boolean; search?: Search;
}) {
  const params = await search;
  const page = typeof params?.page === "string" && /^[1-9]\d{0,4}$/.test(params.page) ? Number(params.page) - 1 : 0;
  const { commerce: l, pricing } = getMessages(locale);
  const merchant = sandboxMerchant();
  const offers = !downloads && !result && !page && merchant
    ? await Promise.all([sandboxOffer(), sandboxOffer("business-v1")]) : [];
  const path = (value: string) => localizePath(locale, value);
  const order = result ? await orderFor(userId, params?.order) : null;
  const orders = result ? (order ? [order] : []) : downloads ? [] : await ordersFor(userId, page);
  const grants = downloads ? await grantsFor(userId) : [];
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "UTC" });
  const link = "inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-primary hover:underline";
  const list = path("/dashboard/orders");
  return <>
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="flex items-center gap-2 font-semibold"><PackageOpen className="size-5 text-primary" aria-hidden />
        {result ? l.result : downloads ? l.downloads : l.orders}</h2>
      <Link className={link} href={result || downloads ? list : path("/dashboard/downloads")}>
        {result || downloads ? l.orders : l.downloads}<ArrowUpRight aria-hidden className="size-4" />
      </Link>
    </div>
    {offers.some(o => o?.active) && <div className="grid gap-3 rounded-xl border border-dashed bg-muted/30 p-4 sm:grid-cols-2">
      <strong className="text-sm sm:col-span-2">{l.sandbox}</strong>
      {offers.map(offer => offer?.active && <TestCheckout key={offer.sku} sku={offer.sku} locale={locale} problem={l.problem}
        label={[offer.sku === "pro-v1" ? "Pro" : "Business", price(offer, locale), offer.period === "monthly" ? pricing.monthly : pricing.annual].join(" · ")} />)}
    </div>}
    {order?.status === "PENDING" && <OrderRefresh key={order.id} id={order.id} waiting={l.waiting} timeout={l.timeout} />}
    {!orders.length && !grants.length && <div className="rounded-xl bg-muted/50 p-6 text-center">
      <p className="text-sm text-muted-foreground">{result ? l.missing : downloads ? l.none : l.empty}</p>
      {!result && <Link className={link} href={path("/effects")}>{l.browse}</Link>}
    </div>}
    <ul className="divide-y text-sm">
      {orders.slice(0, 10).map(row => <li key={row.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
        <div className="min-w-0 space-y-1">
          <strong className="break-all">{row.billingPeriod
            ? row.sku === "pro-v1" ? "Pro · " + pricing.monthly : "Business · " + pricing.annual
            : row.sku}</strong>
          {row.status === "PAID" && row.subscriptionStatus && <p className="text-xs font-medium text-primary">
            {l.subscription[row.subscriptionStatus as keyof typeof l.subscription]}
          </p>}
          {row.status === "PAID" && row.entitlements[0]?.expiresAt && <p className="text-xs">
            {l.paidUntil} · {date.format(row.entitlements[0].expiresAt)} UTC
          </p>}
          {row.payments.map(p => <p className="text-xs" key={p.periodNumber}>
            {p.periodNumber && <>{l.refundPeriod.replace("{n}", String(p.periodNumber))} · </>}
            {p.refundedMinor > 0 && <>{l.REFUNDED} {price({ currency: row.currency, amountMinor: p.refundedMinor }, locale)}</>}
            {p.refunds.map((r, i) => <span key={i}> {l.REFUNDING} {price({ currency: row.currency, ...r }, locale)}</span>)}
          </p>)}
          <p className="break-all text-xs text-muted-foreground">{l.ref} · {row.id}</p>
          <time className="text-xs text-muted-foreground">{date.format(row.createdAt)} UTC</time>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <strong>{price(row, locale)}</strong>
          <span className="rounded-lg bg-primary/10 px-2 py-1 text-primary">{l[row.status]}</span>
          {merchant && row.merchantId === merchant && row.subscriptionId && row.subscriptionStatus &&
            ["PAID", "REFUNDED"].includes(row.status) && ["active", "canceling", "past_due"].includes(row.subscriptionStatus) &&
            <RenewalButton id={row.id} renew={row.subscriptionStatus === "canceling"}
              label={row.subscriptionStatus === "canceling" ? l.resume : l.stop}
              confirmation={row.subscriptionStatus === "canceling" ? l.resumeConfirm : l.stopConfirm} problem={l.renewalError} />}
          {result ? <a className={link} href={"mailto:" + siteConfig.contact + "?subject=StarRudder%20" + row.id}>{l.support}</a>
            : <Link prefetch={false} className={link} href={path("/checkout/result") + "?order=" + row.id}>{l.result}</Link>}
        </div>
      </li>)}
      {grants.map(grant => <li key={grant.id} className="space-y-2 py-4">
        <strong className="break-all">{effects.find(e => e.slug === grant.resource)?.name[locale] ?? grant.resource} · {grant.version}</strong>
        <p className="break-all text-xs text-muted-foreground">{l.ref} · {grant.orderId}</p>
        {merchant && grant.order.merchantId === merchant && ["pro-v1", "business-v1"].includes(grant.order.sku)
          ? <a className={link} download href={"/api/billing/downloads/" + grant.id}>{l.downloadPreview}</a>
          : <p>{l.hold}</p>}
      </li>)}
    </ul>
    {!result && !downloads && (page > 0 || orders.length > 10) && <div className="flex justify-between">
      {page > 0 && <Link className={link} href={list + "?page=" + page}>{l.prev}</Link>}
      {orders.length > 10 && <Link className={link} href={list + "?page=" + (page + 2)}>{l.next}</Link>}
    </div>}
  </>;
}
