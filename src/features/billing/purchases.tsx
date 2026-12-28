import Link from "next/link";
import { ArrowUpRight, PackageOpen, ShieldCheck } from "lucide-react";
import { siteConfig, type Locale } from "@/config/site";
import { localizePath } from "@/i18n/navigation";
import { getMessages } from "@/lib/i18n";
import { effects } from "../effects/catalog";
import { grantsFor, orderFor, ordersFor } from "./orders";
import { CheckoutButton } from "./checkout-button";
import { checkoutEnabled, purchaseChoices, purchaseQuote } from "./checkout";
import { proBundle, transactionScope } from "./pancake";
import { OrderRefresh } from "./order-refresh";
import { grantedEffects, hostedGrant } from "./sites";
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
    ? await purchaseChoices(userId) : [];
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
    {offers.some(Boolean) && <div className="grid gap-3 rounded-xl border border-dashed bg-muted/30 p-4 sm:grid-cols-2">
      <strong className="text-sm sm:col-span-2">{merchant ? l.sandbox : l.liveCheckout}</strong>
      <p className="text-sm leading-6 text-muted-foreground sm:col-span-2">
        {l.purchaseNotice}{" "}
        <Link className="font-medium text-primary underline underline-offset-4" href={path("/terms#digital-products")}>{l.purchaseTerms}</Link>
      </p>
      {offers.map(choice => {
        if (!choice) return null;
        const { offer, kind } = choice;
        const name = "StarRudder";
        if (kind === "owned" || kind === "review") return <Link key={offer.sku} id={offer.sku} prefetch={false}
          className={link + " scroll-mt-24 justify-center rounded-lg border bg-card px-3 text-center"}
          href={path("/checkout/result") + "?order=" + choice.orderId}>
          {name} · {l[kind]}<ArrowUpRight aria-hidden className="size-4 shrink-0" />
        </Link>;
        const amountMinor = offer.amountMinor;
        const label = [name, ...(kind === "buy" ? [] : [l[kind]]), price({ currency: offer.currency, amountMinor }, locale),
          pricing.lifetime].join(" · ");
        return <div key={offer.sku} id={offer.sku} className="scroll-mt-24">
          <CheckoutButton quote={purchaseQuote(offer)} sku={offer.sku} locale={locale} problem={l.problem} label={label}
            confirmation={[kind === "checkRetry" && l.verifyRetry, l.confirmPurchase].filter(Boolean).join("\n\n")} />
          {(kind === "resume" || kind === "checkRetry") && <Link prefetch={false} className={link}
            href={path("/checkout/result") + "?order=" + choice.orderId}>{l.review}<ArrowUpRight aria-hidden className="size-4" /></Link>}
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
        const end = row.status === "PAID" && row.providerOrderId ? revokedEnd ?? row.entitlements[0]?.expiresAt : null;
        return <li key={row.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
        <div className="min-w-0 space-y-1">
          <strong className="break-all">{["days30", "days365"].includes(row.billingPeriod ?? "")
            ? row.sku === "pro-v1" ? "Pro · " + pricing.days30 : "Business · " + pricing.days365
            : row.sku === "all-access-v1" ? "StarRudder · " + pricing.lifetime : row.sku}</strong>
          {end && <div className="my-2 grid gap-1 rounded-lg bg-muted/60 p-3 text-xs leading-5">
            {row.billingPeriod !== "lifetime" && <p>{end <= now ? l.expiredAt : l.paidUntil} · {date.format(end)} UTC</p>}
            {!revokedEnd && end > now && row.entitlements[0]?.suspended && <p className="font-medium text-amber-700 dark:text-amber-300">{l.periodHeld}</p>}
          </div>}
          {row.payments.map(p => <p className="text-xs" key={p.periodNumber}>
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
        const preview = merchant && first.order.merchantId === merchant && [proBundle.sku, "business-v1", "all-access-v1"].includes(first.order.sku);
        return <li key={key} className="space-y-4 py-5">
          <div className="space-y-2 rounded-2xl border border-primary/15 bg-primary/5 p-4">
            <h3 className="flex flex-wrap items-center gap-2 font-semibold">
              <ShieldCheck aria-hidden className="size-5 text-primary" />
              {first.order.sku === proBundle.sku ? "Pro" : first.order.sku === "business-v1" ? "Business" : first.order.sku === "all-access-v1" ? "StarRudder" : first.order.sku}
              <span className="text-xs font-medium">{preview ? l.previewLicense : live ? l.activeLicense : l.hold}</span>
            </h3>
            {live &&
              <Link className={link} href={path("/dashboard/sites")}>{l.manageSites}</Link>}
            {preview && <p className="text-sm leading-relaxed">{l.previewScope}</p>}
            <p className="text-xs text-muted-foreground">
              {date.format(first.startsAt)}{first.order.billingPeriod === "lifetime" ? " · " + pricing.lifetime : first.expiresAt && <> – {date.format(first.expiresAt)}</>} UTC · {l.termsVersion} {first.order.termsVersion}
            </p>
            {!result && <Link prefetch={false} className={link + " break-all text-xs"} href={path("/checkout/result") + "?order=" + first.orderId}>
              {l.ref} · {first.orderId}
            </Link>}
          </div>
          <ul className="grid gap-2 sm:grid-cols-2">
            {[...new Set(files.flatMap(file => [file.resource, ...grantedEffects(file)]))].map(resource => <li key={resource} className="flex min-w-0 flex-wrap items-center justify-between gap-x-3 rounded-xl border px-3 py-2">
              <div className="min-w-0">
                <Link className={link} href={path("/effects/" + resource)}>{effects.find(e => e.slug === resource)?.name[locale] ?? resource}</Link>
                <p className="text-xs text-muted-foreground">v{first.version}</p>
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
