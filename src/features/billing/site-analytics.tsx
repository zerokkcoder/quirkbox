import Link from "next/link";
import type { Locale } from "@/config/site";
import { localizePath } from "@/i18n/navigation";
import { db } from "@/lib/db";
import type { Messages } from "@/lib/i18n";
import { effects } from "@/features/effects/catalog";
import type { sitePlans } from "./sites";

export async function SiteAnalytics({ plans, locale, l }: {
  plans: Awaited<ReturnType<typeof sitePlans>>; locale: Locale; l: Messages["siteStats"];
}) {
  const business = plans.filter(plan => plan.name === "Business");
  const sites = business.flatMap(plan => plan.sites);
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const days = Array.from({ length: 30 }, (_, i) => new Date(today.getTime() - (29 - i) * 86400000));
  const rows = sites.length ? await db.effectDailyView.findMany({
    where: { siteKey: { in: sites.map(site => site.key) }, day: { gte: days[0], lte: today } },
  }) : [];
  const sum = (items: typeof rows) => items.reduce((n, row) => n + row.views, 0);
  const counts = days.map(day => sum(rows.filter(row => +row.day === +day)));
  const peak = Math.max(1, ...counts);
  const date = new Intl.DateTimeFormat(locale, { month: "short", day: "numeric", timeZone: "UTC" });
  const number = new Intl.NumberFormat(locale);
  return <>
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="font-semibold">{l.title}</h2>
      <Link className="py-2 text-sm font-semibold text-primary hover:underline"
        href={localizePath(locale, business.length ? "/dashboard/sites" : "/pricing")}>{business.length ? l.manage : l.plans}</Link>
    </div>
    <p className="text-sm leading-6 text-muted-foreground">{l.note}</p>
    {rows.length ? <div className="rounded-xl bg-muted/50 p-4">
      <strong className="text-3xl tabular-nums">{number.format(sum(rows))}</strong>
      <div aria-hidden className="mt-5 flex h-32 items-end gap-1 border-b">
        {counts.map((count, i) => <div key={i} title={date.format(days[i]) + " · " + number.format(count)}
          className={"min-h-1 flex-1 rounded-t-sm " + (count ? "bg-primary" : "bg-border")}
          style={{ height: count / peak * 100 + "%" }} />)}
      </div>
      <div className="mt-2 flex justify-between text-xs text-muted-foreground">{[0, 14, 29].map(i => <span key={i}>{date.format(days[i])}</span>)}</div>
      <details className="mt-4 text-sm"><summary className="cursor-pointer font-medium">{l.daily}</summary>
        <dl className="mt-2 grid gap-x-6 sm:grid-cols-2">{days.map((day, i) =>
          <div key={i} className="flex justify-between border-t py-2"><dt>{date.format(day)}</dt><dd>{number.format(counts[i])}</dd></div>)}</dl>
      </details>
    </div> : <p className="rounded-xl bg-muted/50 p-5 text-sm">{!business.length ? l.upgrade :
      !sites.length ? l.none : sites.some(site => site.analytics) ? l.empty : l.off}</p>}
    {!!sites.length && <h3 className="font-semibold">{l.sites}</h3>}
    {sites.map(site => {
      const items = rows.filter(row => row.siteKey === site.key);
      return <div key={site.key} className="rounded-xl border p-4 text-sm">
        <div className="flex items-center justify-between gap-3">
          <strong className="break-all">{site.domain}</strong><strong>{number.format(sum(items))}</strong>
        </div>
        <p className="my-1 text-xs text-muted-foreground">{site.analytics ? items.length ? l.enabled : l.empty : l.off}</p>
        {effects.map(effect => {
          const count = sum(items.filter(row => row.effect === effect.slug));
          return count > 0 && <div key={effect.slug} className="mt-3 flex justify-between border-t pt-2">
            <span>{effect.name[locale]}</span><span>{number.format(count)}</span>
          </div>;
        })}
      </div>;
    })}
  </>;
}
