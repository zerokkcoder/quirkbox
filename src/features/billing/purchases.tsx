import Link from "next/link";
import { ArrowUpRight, PackageOpen, ShieldCheck } from "lucide-react";
import { siteConfig, type Locale } from "@/config/site";
import { localizePath } from "@/i18n/navigation";
import { getMessages } from "@/lib/i18n";
import { effects } from "../effects/catalog";
import { grantsFor, orderFor, ordersFor } from "./orders";
import { RenewalButton } from "./renewal-button";
import { CheckoutButton } from "./checkout-button";
import { checkoutAmount, checkoutEnabled, renewalQuote } from "./checkout";
import { proBundle, transactionOffer, transactionScope } from "./pancake";
import { OrderRefresh } from "./order-refresh";
import { hostedGrant } from "./sites";
import { price } from "./money";

export type Search = Promise<Record<string, string | string[] | undefined>>;

export async function Purchases({ locale, userId, licenses, result, search }: {
  locale: Locale; userId: string; licenses: boolean; result: boolean; search?: Search;
}) {
  const params = await search;
  const page = typeof params?.page === "string" && /^[1-9]\d{0,4}$/.test(params.page) ? Number(params.page) - 1 : 0;
  const { commerce: l, pricing } = getMessages(locale);
  const scope = transactionScope();
  const merchant = scope?.environment === "SANDBOX" ? scope.merchantId : null;
  const offers = !licenses && !result && !page && checkoutEnabled()
    ? await Promise.all([transactionOffer(), transactionOffer("business-v1")]) : [];
  const path = (value: string) => localizePath(locale, value);
  const order = result ? await orderFor(userId, params?.order) : null;
  const orders = result ? (order ? [order] : []) : licenses ? [] : await ordersFor(userId, page);
  const grants = licenses || order?.status === "PAID" ? await grantsFor(userId, order?.id) : [];
  const groups = Map.groupBy(grants, g => g.orderId + "/" + g.period);
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "UTC" });
  const now = new Date();
  const link = "inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-primary hover:underline";
  const list = path("/dashboard/orders");
  return <>
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="flex items-center gap-2 font-semibold"><PackageOpen className="size-5 text-primary" aria-hidden />
        {result ? l.result : licenses ? l.licenses : l.orders}</h2>
      <Link className={link} href={result || licenses ? list : path("/dashboard/licenses")}>
        {result || licenses ? l.orders : l.licenses}<ArrowUpRight aria-hidden className="size-4" />
      </Link>
    </div>
    {offers.some(o => o?.active) && <div className="grid gap-3 rounded-xl border border-dashed bg-muted/30 p-4 sm:grid-cols-2">
      <strong className="text-sm sm:col-span-2">{merchant ? l.sandbox : l.liveCheckout}</strong>
      <p className="text-sm leading-6 text-muted-foreground sm:col-span-2">
        {l.purchaseNotice}{" "}
        <Link className="font-medium text-primary underline underline-offset-4" href={path("/terms#digital-products")}>{l.purchaseTerms}</Link>
      </p>
      {offers.map(offer => {
        if (!offer?.active) return null;
        const amountMinor = checkoutAmount(offer, userId);
        const special = amountMinor !== offer.amountMinor;
        const label = [offer.sku === "pro-v1" ? "Pro" : "Business", price({ currency: offer.currency, amountMinor }, locale),
          offer.period === "monthly" ? pricing.monthly : pricing.annual].join(" · ");
        return <div key={offer.sku}>
          <CheckoutButton quote={renewalQuote(offer, userId)} sku={offer.sku} locale={locale} problem={l.problem} label={label}
            confirmation={special ? l.liveTestPrice + "\n\n" + l.confirmRenewal : l.confirmRenewal} />
          {special && <p className="mt-2 text-sm leading-6 font-medium">{l.liveTestPrice}</p>}
        </div>;
      })}
    </div>}
    {order?.status === "PENDING" && <OrderRefresh key={order.id} id={order.id} waiting={l.waiting} timeout={l.timeout} retry={l.retryStatus} />}
    {!orders.length && !grants.length && <div className="rounded-xl bg-muted/50 p-6 text-center">
      <p className="text-sm text-muted-foreground">{result ? l.missing : licenses ? l.none : l.empty}</p>
      {!result && siteConfig.effectsGallery && <Link className={link} href={path("/effects")}>{l.browse}</Link>}
    </div>}
    <ul className="divide-y text-sm">
      {orders.slice(0, 10).map(row => {
        const revokedEnd = row.payments.find(p => p.disputes.length && p.periodEnd && p.periodEnd > now)?.periodEnd;
        const end = row.status === "PAID" && row.subscriptionId ? revokedEnd ?? row.entitlements[0]?.expiresAt : null;
        const renewal = end && end > now && row.subscriptionStatus === "active";
        return <li key={row.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
        <div className="min-w-0 space-y-1">
          <strong className="break-all">{row.billingPeriod
            ? row.sku === "pro-v1" ? "Pro · " + pricing.monthly : "Business · " + pricing.annual
            : row.sku}</strong>
          {row.status === "PAID" && row.subscriptionStatus && !(end && end <= now && row.subscriptionStatus !== "past_due") &&
            <p className="text-xs font-medium text-primary">
            {l.subscription[row.subscriptionStatus as keyof typeof l.subscription]}
          </p>}
          {end && <div className="my-2 grid gap-1 rounded-lg bg-muted/60 p-3 text-xs leading-5">
            <p>{end <= now ? l.expiredAt : l.paidUntil} · {date.format(end)} UTC</p>
            {!revokedEnd && end > now && row.entitlements[0]?.suspended && <p className="font-medium text-amber-700 dark:text-amber-300">{l.periodHeld}</p>}
            {renewal && <p className="font-medium text-primary">{l.nextCharge} · {date.format(end)} UTC · {price(row, locale)}</p>}
            {row.subscriptionStatus === "past_due" && <p className="text-amber-700 dark:text-amber-300">{l.paymentDue}</p>}
            {end <= now && row.subscriptionStatus === "active" && <p>{l.awaitingRenewal}</p>}
          </div>}
          {row.payments.map(p => <p className="text-xs" key={p.periodNumber}>
            {p.periodNumber && <>{l.refundPeriod.replace("{n}", String(p.periodNumber))} · </>}
            {p.disputes.length > 0 && <span>{l.disputeRevoked} </span>}
            {p.refundedMinor > 0 && <>{l.REFUNDED} {price({ currency: row.currency, amountMinor: p.refundedMinor }, locale)}</>}
            {p.refunds.map((r, i) => <span key={i}> {l.REFUNDING} {price({ currency: row.currency, ...r }, locale)}</span>)}
          </p>)}
          <p className="break-all text-xs text-muted-foreground">{l.ref} · {row.id}</p>
          <time className="text-xs text-muted-foreground">{date.format(row.createdAt)} UTC</time>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <strong>{price(row, locale)}</strong>
          <span className="rounded-lg bg-primary/10 px-2 py-1 text-primary">{l[row.status]}</span>
          {scope && row.merchantId === scope.merchantId && row.subscriptionId && row.subscriptionStatus &&
            ["PAID", "REFUNDED"].includes(row.status) && ["active", "canceling", "past_due"].includes(row.subscriptionStatus) &&
            !(row.subscriptionStatus === "canceling" && end && end <= now) &&
            <RenewalButton id={row.id} renew={row.subscriptionStatus === "canceling"}
              label={row.subscriptionStatus === "canceling" ? l.resume : l.stop}
              confirmation={row.subscriptionStatus === "canceling" ? l.resumeConfirm : l.stopConfirm} problem={l.renewalError} />}
          {!result && <Link prefetch={false} className={link} href={path("/checkout/result") + "?order=" + row.id}>{l.result}</Link>}
        </div>
        {result && <div className="w-full border-t pt-3 text-muted-foreground">
          <p>{l.purchaseNotice}</p>
          <a className={link + " max-w-full flex-wrap"} href={"mailto:" + siteConfig.contact + "?subject=StarRudder%20" + encodeURIComponent(row.id)}>
            {l.support} · <span className="break-all">{siteConfig.contact}</span>
          </a>
        </div>}
      </li>;
      })}
      {Array.from(groups, ([key, files]) => {
        const first = files[0];
        const live = process.env.NODE_ENV === "production" && hostedGrant(first);
        const preview = merchant && first.order.merchantId === merchant && [proBundle.sku, "business-v1"].includes(first.order.sku);
        return <li key={key} className="space-y-4 py-5">
          <div className="space-y-2 rounded-2xl border border-primary/15 bg-primary/5 p-4">
            <h3 className="flex flex-wrap items-center gap-2 font-semibold">
              <ShieldCheck aria-hidden className="size-5 text-primary" />
              {first.order.sku === proBundle.sku ? "Pro" : first.order.sku === "business-v1" ? "Business" : first.order.sku}
              <span className="text-xs font-medium">{preview ? l.previewLicense : live ? l.activeLicense : l.hold}</span>
            </h3>
            {live &&
              <Link className={link} href={path("/dashboard/sites")}>{l.manageSites}</Link>}
            {preview && <p className="text-sm leading-relaxed">{l.previewScope}</p>}
            <p className="text-xs text-muted-foreground">
              {date.format(first.startsAt)}{first.expiresAt && <> – {date.format(first.expiresAt)}</>} UTC · {l.termsVersion} {first.order.termsVersion}
            </p>
            {!result && <Link prefetch={false} className={link + " break-all text-xs"} href={path("/checkout/result") + "?order=" + first.orderId}>
              {l.ref} · {first.orderId}
            </Link>}
          </div>
          <ul className="grid gap-2 sm:grid-cols-2">
            {files.map(file => <li key={file.id} className="flex min-w-0 flex-wrap items-center justify-between gap-x-3 rounded-xl border px-3 py-2">
              <div className="min-w-0">
                <strong className="break-all">{effects.find(e => e.slug === file.resource)?.name[locale] ?? file.resource}</strong>
                <p className="text-xs text-muted-foreground">v{file.version}</p>
              </div>
            </li>)}
          </ul>
        </li>;
      })}
    </ul>
    {!result && !licenses && (page > 0 || orders.length > 10) && <div className="flex justify-between">
      {page > 0 && <Link className={link} href={list + "?page=" + page}>{l.prev}</Link>}
      {orders.length > 10 && <Link className={link} href={list + "?page=" + (page + 2)}>{l.next}</Link>}
    </div>}
  </>;
}
