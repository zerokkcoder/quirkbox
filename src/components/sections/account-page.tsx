import { Suspense } from "react";
import { connection } from "next/server";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { ArrowUpRight, BadgeCheck, Globe, History, Monitor, ScanSearch, ShieldCheck } from "lucide-react";
import { siteConfig, type Locale } from "@/config/site";
import { SiteShell } from "@/components/shared/site-shell";
import { Harbor } from "@/components/shared/harbor";
import { buttonVariants } from "@/components/ui/button";
import { getMessages } from "@/lib/i18n";
import { db } from "@/lib/db";
import { localizePath } from "@/i18n/navigation";
import { loginEnabled, session } from "@/features/account/server/auth";
import { trialLimit } from "@/config/plans";
import { accessFor, billingFor } from "@/features/seo-scan/lib/quota";
import { SiteAnalytics } from "@/features/billing/site-analytics";
import { SiteManager } from "@/features/billing/site-manager";
import { expiredSitePlans, hostingEnabled, sitePlans } from "@/features/billing/sites";
import { effects } from "@/features/effects/catalog";
import { checkoutEnabled } from "@/features/billing/checkout";
import { Purchases, type Search } from "@/features/billing/purchases";
import { WorkspaceNav } from "@/features/account/workspace-nav";
import { AccountActions } from "@/features/account/account-actions";

export function accountMetadata(locale: Locale, key: "login" | "dashboard") {
  return { title: getMessages(locale).account[key] + " | StarRudder", robots: { index: false, follow: false } };
}

type Props = { locale: Locale; section?: string[]; search?: Search; result?: boolean };

export async function AccountPage({ locale, login, ...props }: Props & { login?: boolean }) {
  if (login) return <Suspense fallback={null}><Login locale={locale} /></Suspense>;
  return <Suspense fallback={null}><Dashboard locale={locale} {...props} /></Suspense>;
}

async function Login({ locale }: { locale: Locale }) {
  await connection();
  const messages = getMessages(locale);
  return (
    <SiteShell locale={locale} messages={messages} pathname={localizePath(locale, "/login")}>
      <Harbor className="account-login mx-auto my-auto w-full max-w-5xl shadow-sm">
        <div className="grid min-h-80 items-center bg-card p-5 sm:p-9 md:min-h-[28rem] md:w-[48%] lg:p-12">
          {loginEnabled() ? <AccountActions locale={locale} labels={messages.account} legal={{ terms: messages.legal.terms.title, privacy: messages.legal.privacy.title }} /> : (
            <div className="grid gap-4">
              <h1 className="text-2xl font-bold">{messages.account.loginPaused}</h1>
              <Link className={buttonVariants()} href={localizePath(locale, "/tools")}>{messages.nav.tools}</Link>
            </div>
          )}
        </div>
      </Harbor>
    </SiteShell>
  );
}

const panel = "flex min-w-0 flex-col gap-3 rounded-2xl border bg-card p-4 sm:gap-4 shadow-[0_2px_5px_#10265405] sm:p-6";
const tabs = ["dashboard", "sites", "analytics", "billing", "orders", "licenses", "security"];

async function Dashboard({ locale, section = [], search, result = false }: Props) {
  const messages = getMessages(locale);
  const l = messages.account;
  const path = (value: string) => localizePath(locale, value);
  if (section.length === 1 && section[0] === "downloads") redirect(path("/dashboard/licenses"));
  const tab = section[0] || "dashboard";
  if (section.length > 1 || !tabs.includes(tab) || section[0] === "dashboard") notFound();
  const url = path(result ? "/checkout/result" : "/dashboard" + (section.length ? "/" + tab : ""));
  const active = await session((await cookies()).get("sr-session")?.value);
  if (!active) redirect(path("/login") + "?next=" + encodeURIComponent(result ? path("/dashboard/orders") : url));
  const { user, userId } = active;
  const commerce = tab === "orders" || tab === "licenses";
  const billing = tab === "billing" ? await billingFor(userId) : null;
  const access = tab === "dashboard" || tab === "security" ? await accessFor({ userId }) : billing?.access;
  const usage = (tab === "billing" || tab === "dashboard") && access ? await db.seoUsage.findMany({
    where: { reference: access.reference }, orderBy: { id: "desc" }, take: tab === "dashboard" ? 3 : 10,
  }) : [];
  const now = new Date();
  const sessions = tab === "security" ? await db.session.findMany({
    where: { userId, expiresAt: { gt: now } }, orderBy: { createdAt: "desc" },
  }) : [];
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "UTC" });
  const time = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" });

  const overview = tab === "dashboard";
  const w = messages.workspace;
  const labels = { dashboard: l.overview, sites: l.sites, analytics: w.analytics, billing: l.billing,
    licenses: messages.commerce.licenses, orders: messages.commerce.orders, security: l.security };
  const showUsage = overview || tab === "billing";
  const plans = showUsage || tab === "analytics" || tab === "sites" ? await sitePlans(userId) : [];
  const sites = plans.flatMap(plan => plan.sites);
  const limit = plans.some(plan => plan.limit === null) ? "∞" : plans.reduce((total, plan) => total + (plan.limit ?? 0), 0);
  const verified = sites.filter(site => site.verifiedAt).length;
  const history = tab === "sites" || (showUsage && !plans.length) ? await expiredSitePlans(userId) : [];
  const expired = !plans.length && history.length > 0;
  const planName = plans.length ? [...new Set(plans.map(plan => plan.name))].join(" + ") : expired ? w.inactive : l.trial;
  const link = "inline-flex min-h-10 items-center gap-1 text-sm font-semibold text-primary hover:underline";
  const connected = sites.filter(site => site.connectedAt && !site.paused).length;
  const stage = !sites.length ? 0 : verified < sites.length ? 1 : sites.some(site => !site.revision) ? 2 :
    connected < sites.length ? 3 : 4;
  const nextStep = !plans.length ? w.start : sites.some(site => site.paused) ? messages.sites.paused :
    [w.add, w.check, w.ready, w.waiting, w.complete][stage];
  const steps = [messages.sites.add, messages.sites.verify, w.choose, w.install];
  const query = await search;
  const suffix = result && typeof query?.order === "string" && /^[a-f0-9-]{36}$/.test(query.order)
    ? "?order=" + query.order : tab === "orders" && typeof query?.page === "string" && /^[1-9]\d{0,4}$/.test(query.page)
      ? "?page=" + query.page : "";

  return (
    <SiteShell locale={locale} messages={messages} pathname={url + suffix} accountEmail={user.email} flush>
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-4 px-4 py-4 sm:px-6 lg:flex-row lg:gap-6 lg:px-8 lg:py-7">
        <WorkspaceNav locale={locale} tab={tab} email={user.email} joined={l.joined + " · " + date.format(user.createdAt)}
          labels={labels} copy={w} busy={l.busy} />
        <div className="min-w-0 flex-1 space-y-5">
          {overview ? <Harbor className="account-hero px-5 py-5 sm:px-7 md:py-7">
            <div className="md:w-1/2">
              <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{w.overview}</h1>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">{w.intro}</p>
              {(plans.length > 0 || expired || siteConfig.effectsGallery) && <Link href={path(plans.length || expired ? "/dashboard/sites" : "/effects")} className={buttonVariants({ className: "mt-4 h-10 rounded-xl" })}>
                {expired ? w.history : plans.length ? w.manage : messages.commerce.browse}<ArrowUpRight aria-hidden />
              </Link>}
            </div>
          </Harbor> : <h1 className="text-2xl font-bold tracking-tight">{commerce ? l.orders : tab === "sites" ? w.workspace : labels[tab as keyof typeof labels]}</h1>}
          <div className="grid min-w-0 gap-4 md:grid-cols-2">
            {commerce && <section className={panel + " md:col-span-2"}>
              <Purchases userId={userId} locale={locale} licenses={tab === "licenses"} result={result} search={search} />
            </section>}
            {tab === "analytics" && <section className={panel + " md:col-span-2"}>
              <SiteAnalytics plans={plans} locale={locale} l={messages.siteStats} />
            </section>}
            {tab === "sites" && !expired && <section className={panel + " md:col-span-2"}>
              {!hostingEnabled() && <p role="status" className="mb-4 rounded-xl bg-muted p-4 text-sm">{messages.sites.hostingPaused}</p>}
              <SiteManager plans={plans} locale={locale} labels={messages.sites} />
            </section>}
            {tab === "sites" && history.length > 0 && <section className={panel + " md:col-span-2"}>
              <h2 className="flex items-center gap-2 font-semibold"><History className="size-5 text-primary" aria-hidden />{w.history}</h2>
              <p className="text-sm leading-6 text-muted-foreground">{w.historyHint}</p>
              {history.map(plan => <article key={plan.id} className="min-w-0 rounded-xl border p-4 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-semibold">{plan.name} {process.env.NODE_ENV !== "production" && " · " + w.test}</h3>
                  <span className="rounded-full bg-muted px-3 py-1 text-xs font-medium">{w.inactive}</span>
                </div>
                <p className="mt-2 text-xs text-muted-foreground">{w.expiredAt} {time.format(plan.expiresAt)} UTC</p>
                <ul className="my-3 divide-y rounded-lg bg-muted/50 px-3">
                  {plan.sites.map(site => {
                    const [release] = site.releases;
                    return <li key={site.domain} className="flex flex-wrap items-center justify-between gap-2 py-3">
                      <strong className="break-all font-medium">{site.domain}</strong>
                      <span className="text-xs text-muted-foreground">{release
                        ? (effects.find(e => e.slug === release.effect)?.name[locale] ?? release.effect) + " · v" + release.revision
                        : w.unpublished}</span>
                    </li>;
                  })}
                </ul>
                <div className="flex flex-wrap items-center gap-x-5">
                  <Link prefetch={false} href={path("/checkout/result") + "?order=" + plan.id} className={link}>{w.reviewOrder}<ArrowUpRight aria-hidden className="size-4" /></Link>
                  {expired && plan === history[0] &&
                    <Link prefetch={false} href={path(process.env.NODE_ENV === "production" ? "/pricing" : "/dashboard/orders")} className={link}>
                      {process.env.NODE_ENV === "production" ? messages.sites.plans : w.chooseAgain}<ArrowUpRight aria-hidden className="size-4" />
                    </Link>}
                </div>
              </article>)}
            </section>}
            {showUsage && <>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:col-span-2">
                <Link prefetch={false} href={path(expired ? "/dashboard/sites" : "/dashboard/licenses")} className={panel + " col-span-2 hover:border-primary/40 max-sm:gap-1 sm:col-span-1"}>
                  <h2 className="flex items-center gap-2 text-sm font-semibold"><BadgeCheck className="size-5 text-primary" aria-hidden />{w.hosting}</h2>
                  <p className="text-xl font-bold">{planName}</p>
                  {plans.length ? plans.map(plan => {
                    if (plan.limit === null) return <p key={plan.id}>{messages.sites.lifetime}</p>;
                    const days = Math.ceil((+plan.expiresAt - +now) / 86400000);
                    return <p key={plan.id} className="text-xs leading-5 text-muted-foreground">
                      {process.env.NODE_ENV !== "production" && <span className="block font-semibold text-amber-700 dark:text-amber-300">{w.test}</span>}
                      {plans.length > 1 && plan.name + " · "}{messages.sites.until} {time.format(plan.expiresAt)} UTC
                      <strong className={days <= 7 ? "block text-amber-800 dark:text-amber-300" : "block"}>
                        {days <= 1 ? w.lastDay : w.daysLeft.replace("{count}", String(days))}
                      </strong>
                    </p>;
                  }) : <p className="text-xs leading-5 text-muted-foreground">{expired ? history[0].name + " · " + date.format(history[0].expiresAt) + " UTC" : w.empty}</p>}
                </Link>
                <Link prefetch={false} href={path("/dashboard/sites")} className={panel + " hover:border-primary/40 max-sm:gap-2 max-sm:p-3"}>
                  <h2 className="flex items-center gap-2 text-sm font-semibold"><Globe className="size-5 text-teal-600 dark:text-teal-300" aria-hidden />{messages.sites.limit}</h2>
                  <p className="text-xl font-bold tabular-nums">{sites.length} <span className="text-base text-muted-foreground">/ {limit}</span></p>
                  <p className="text-xs leading-5 text-muted-foreground">{messages.sites.verified} {verified} · {messages.sites.connected} {connected}</p>
                </Link>
                <Link href={path("/tools/seo-scan")} className={panel + " hover:border-primary/40 max-sm:gap-2 max-sm:p-3"}>
                  <h2 className="flex items-center gap-2 text-sm font-semibold"><ScanSearch className="size-5 text-violet-600 dark:text-violet-300" aria-hidden />{w.quota}</h2>
                  {access ? <>
                    <p className="text-xl font-bold tabular-nums" data-testid="account-quota">{access.pro ? w.unlimited : access.remaining + " / " + trialLimit}</p>
                    <p className="text-xs leading-5 text-muted-foreground">{access.proUntil?.getUTCFullYear() === 9999 ? messages.sites.lifetime : access.proUntil ? l.active + " " + date.format(access.proUntil) + " UTC" : w.balance}</p>
                  </> : <p role="alert">{l.unavailable}</p>}
                </Link>
              </div>
              {overview && expired && <section className={panel}>
                <h2 className="font-semibold">{w.inactive}</h2>
                <p className="text-sm leading-6 text-muted-foreground">{w.historyHint}</p>
                {checkoutEnabled() && <Link prefetch={false} className={link} href={path("/dashboard/orders") + "#all-access-v1"}>
                  {w.buyAgain} · {history[0].name}<ArrowUpRight aria-hidden className="size-4" />
                </Link>}
                <Link className={link + " mt-auto"} href={path("/dashboard/sites")}>{w.history}<ArrowUpRight aria-hidden className="size-4" /></Link>
              </section>}
              {overview && !expired && <section className={panel}>
                <h2 className="font-semibold">{w.setup}</h2>
                <p className="text-sm leading-6 text-muted-foreground">{nextStep}</p>
                <ol className="grid gap-3 text-sm">
                  {steps.map((step, i) => <li key={step} className="flex items-center gap-3">
                    <span className={"grid size-7 shrink-0 place-items-center rounded-full text-xs font-semibold " +
                      (i === stage ? "bg-primary text-primary-foreground" : i < stage ? "bg-teal-500/15 text-teal-700 dark:text-teal-300" : "bg-muted")}>
                      {i < stage ? "✓" : i + 1}
                    </span>
                    <span>{step}</span>
                  </li>)}
                </ol>
                <Link className={link + " mt-auto"} href={path(!plans.length ? "/pricing" : "/dashboard/sites")}>
                  {!plans.length ? messages.sites.plans : stage >= 3 ? w.manage : steps[stage]}<ArrowUpRight aria-hidden className="size-4" />
                </Link>
              </section>}
              {access && <section className={panel}>
                <h2 className="flex items-center gap-2 font-semibold"><History aria-hidden className="size-5 text-primary" />{overview ? w.recent : l.history}</h2>
                {!overview && <p className="text-sm leading-6 text-muted-foreground">{l.historyInfo}</p>}
                {usage.length ? <ul className="scrollbar-slim max-h-72 divide-y overflow-auto text-sm">{usage.map(row => <li key={String(row.id)} className="flex flex-wrap items-center justify-between gap-2 py-3">
                  <time dateTime={row.createdAt.toISOString()}>{time.format(row.createdAt)} UTC</time>
                  <span className="rounded-lg bg-primary/10 px-2 py-1 text-xs font-semibold text-primary">{row.pro ? "SEO Pro" : l.freeScan}</span>
                </li>)}</ul> : <p className="rounded-xl bg-muted/50 p-5 text-center text-sm text-muted-foreground">{l.noUsage}</p>}
                <div className="mt-auto flex flex-wrap justify-between gap-2">
                  <Link className={link} href={path("/tools/seo-scan")}>{l.open}<ArrowUpRight aria-hidden className="size-4" /></Link>
                  {overview && <Link className={link} href={path("/dashboard/billing")}>{w.all}</Link>}
                </div>
              </section>}
              {!overview && <section className={panel}>
                <h2 className="font-semibold">{l.orders}</h2>
                {access && <p className="text-sm leading-6 text-muted-foreground">{access.pro ? l.proInfo : l.limits}</p>}
                {billing?.sources.length ? <div className="rounded-xl bg-muted/50 p-4 text-sm">
                  <h3 className="font-semibold">{l.seoSources}</h3>
                  <dl className="mt-2 divide-y">{billing.sources.map(({ source, expiresAt }, i) =>
                    <div key={i} className="flex flex-wrap items-center justify-between gap-1 py-2">
                      <dt className="font-medium">{source === "MANUAL" ? l.manualGrant : source === "LEGACY" ? l.legacyGrant : source}</dt>
                      <dd className="text-xs tabular-nums text-muted-foreground">
                        {source === "StarRudder" ? messages.sites.lifetime : <>{l.active} <time dateTime={expiresAt.toISOString()}>{time.format(expiresAt)} UTC</time></>}
                      </dd>
                    </div>)}</dl>
                  <p className="mt-2 text-xs text-muted-foreground">{l.savedScans.replace("{count}", String(billing.access.remaining))}</p>
                </div> : null}
                <div className="flex flex-wrap gap-2">
                  {(["orders", "licenses"] as const).map(key => <Link key={key} prefetch={false} className={buttonVariants({ variant: "outline", className: "h-11" })} href={path("/dashboard/" + key)}>{messages.commerce[key]}<ArrowUpRight /></Link>)}
                </div>
                <div className="flex flex-wrap justify-between gap-2">
                  <Link className={link} href={path("/pricing")}>{messages.sites.plans}</Link>
                  <a className={link} href={"mailto:" + siteConfig.contact}>{messages.commerce.support}</a>
                </div>
              </section>}
            </>}
            {tab === "security" && <section className={panel}>
              <h2 className="flex items-center gap-3 font-semibold"><Monitor aria-hidden className="size-10 rounded-xl bg-primary/10 p-2.5 text-primary" />{l.devices} · {sessions.length}</h2>
              <ul className="scrollbar-slim max-h-72 divide-y overflow-auto">{sessions.map((item, index) => <li key={index} className="py-3 text-sm">
                <p className="flex items-center gap-2 font-semibold">{item.digest === active.digest && <span aria-hidden className="size-2 rounded-full bg-teal-500" />}{item.digest === active.digest ? l.current : l.other}</p>
                <p className="mt-2 grid gap-1 text-xs leading-5 text-muted-foreground sm:text-sm">
                  <span>{l.signedAt} · {time.format(item.createdAt)} UTC</span>
                  <span>{l.expires} · {time.format(item.expiresAt)} UTC</span>
                </p>
              </li>)}</ul>
              <AccountActions locale={locale} labels={l} reference={access?.reference} sessions={sessions.length} />
            </section>}
            {tab === "security" && <section className={panel}>
              <h2 className="flex items-center gap-3 font-semibold"><ShieldCheck aria-hidden className="size-10 rounded-xl bg-teal-500/10 p-2.5 text-teal-700 dark:text-teal-300" />{l.security}</h2>
              <AccountActions locale={locale} labels={l} reference={access?.reference} email={user.email} />
            </section>}
          </div>
          {tab === "dashboard" && <div className="flex justify-end"><AccountActions locale={locale} labels={l} reference={access?.reference} /></div>}
        </div>
      </div>
    </SiteShell>
  );
}
