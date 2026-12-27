import { Suspense } from "react";
import { connection } from "next/server";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { ArrowUpRight, BadgeCheck, ChartNoAxesColumn, CircleUserRound, History, PanelsTopLeft, Globe, Mail, Monitor, PackageOpen, ScanSearch, ShieldCheck } from "lucide-react";
import { siteConfig, type Locale } from "@/config/site";
import { SiteShell } from "@/components/shared/site-shell";
import { Harbor } from "@/components/shared/harbor";
import { buttonVariants } from "@/components/ui/button";
import { getMessages } from "@/lib/i18n";
import { db } from "@/lib/db";
import { localizePath } from "@/i18n/navigation";
import { loginEnabled, session } from "@/features/account/server/auth";
import { trialLimit } from "@/config/plans";
import { accessFor } from "@/features/seo-scan/lib/quota";
import { SiteManager } from "@/features/billing/site-manager";
import { sitePlans } from "@/features/billing/sites";
import { Purchases, type Search } from "@/features/billing/purchases";
import { AccountActions, AccountLinkStatus } from "@/features/account/account-actions";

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
const tabs = { dashboard: CircleUserRound, sites: PanelsTopLeft, billing: ChartNoAxesColumn, orders: PackageOpen, licenses: Globe, security: ShieldCheck };

async function Dashboard({ locale, section = [], search, result = false }: Props) {
  const messages = getMessages(locale);
  const l = messages.account;
  const path = (value: string) => localizePath(locale, value);
  if (section.length === 1 && section[0] === "downloads") redirect(path("/dashboard/licenses"));
  const tab = section[0] || "dashboard";
  if (section.length > 1 || !Object.hasOwn(tabs, tab) || section[0] === "dashboard") notFound();
  const url = path(result ? "/checkout/result" : "/dashboard" + (section.length ? "/" + tab : ""));
  const active = await session((await cookies()).get("sr-session")?.value);
  if (!active) redirect(path("/login") + "?next=" + encodeURIComponent(result ? path("/dashboard/orders") : url));
  const { user, userId } = active;
  const commerce = tab === "orders" || tab === "licenses";
  const access = commerce || tab === "sites" ? null : await accessFor({ userId });
  const usage = tab === "billing" && access ? await db.seoUsage.findMany({
    where: { reference: access.reference }, orderBy: { id: "desc" }, take: 10,
  }) : [];
  const sessions = tab === "security" ? await db.session.findMany({
    where: { userId, expiresAt: { gt: new Date() } }, orderBy: { createdAt: "desc" },
  }) : [];
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "UTC" });
  const time = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" });

  return (
    <SiteShell locale={locale} messages={messages} pathname={url} accountEmail={user.email}>
      <Harbor className="account-hero flex min-h-40 items-center px-5 py-5 sm:px-9 md:min-h-56 lg:min-h-64 lg:px-12">
        <div className="min-w-0 md:w-1/2">
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl lg:text-[2.75rem]">{l.dashboard}</h1>
          <div className="mt-3 mb-3 flex min-w-0 items-center gap-2 sm:gap-3 md:mt-6 md:mb-0">
            <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary font-bold text-primary-foreground sm:size-12 sm:text-xl">
              {user.email[0].toUpperCase()}
            </span>
            <div className="min-w-0">
              <p className="break-all text-sm font-semibold sm:text-base">{user.email}</p>
              <p className="mt-1 text-xs text-muted-foreground sm:text-sm">{l.joined} · {date.format(user.createdAt)}</p>
            </div>
          </div>
        </div>
      </Harbor>
      <nav aria-label={l.dashboard} className="mt-4 mb-5 flex flex-wrap items-center gap-1 border-b sm:mt-7 md:gap-6">
        {(["dashboard", "sites", "billing", "orders", "licenses", "security"] as const).map(k => {
          const Icon = tabs[k];
          return <Link key={k} prefetch={false} href={path(k === "dashboard" ? "/dashboard" : "/dashboard/" + k)}
            aria-current={tab === k ? "page" : undefined}
            className="relative flex min-h-12 flex-auto items-center justify-center gap-1 border-b-2 border-transparent px-0.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 aria-[current=page]:border-primary aria-[current=page]:text-primary sm:flex-none sm:gap-2 sm:text-sm">
            <Icon aria-hidden className="hidden size-4 md:block" />{k === "dashboard" ? l.overview : k === "orders" || k === "licenses" ? messages.commerce[k] : l[k]}
            <AccountLinkStatus label={l.busy} />
          </Link>;
        })}
      </nav>
      <div className="grid min-w-0 gap-4 md:grid-cols-2">
        {commerce && <section className={panel + " md:col-span-2"}>
          <Purchases userId={userId} locale={locale} licenses={tab === "licenses"} result={result} search={search} />
        </section>}
        {tab === "sites" && <section className={panel + " md:col-span-2"}>
          <SiteManager plans={await sitePlans(userId)} locale={locale} labels={messages.sites} />
        </section>}
        {!commerce && tab !== "sites" && tab !== "security" && (access ? <>
          <section className={panel}>
            <h2 className="flex items-center gap-3 font-semibold">
              <ScanSearch aria-hidden className="size-10 rounded-xl bg-teal-500/10 p-2.5 text-teal-700 dark:text-teal-300" />{l.remaining}
            </h2>
            <div className="flex items-center gap-5">
              <p className="shrink-0 text-2xl font-bold tabular-nums" data-testid="account-quota">{access.remaining} <span className="text-base text-muted-foreground">/ {trialLimit}</span></p>
              <div aria-hidden className="flex max-w-64 flex-1 gap-1.5">{Array.from({ length: trialLimit }, (_, i) =>
                <span key={i} className={"h-2 flex-1 rounded-full " + (i < access.remaining ? "bg-primary" : "bg-border")} />)}</div>
            </div>
            <p className="text-sm leading-6 text-muted-foreground">{access.pro ? l.proInfo : l.limits}</p>
            <Link className={buttonVariants({ className: "mt-auto h-11 px-4 sm:w-fit" })} href={path("/tools/seo-scan")}>{l.open}<ArrowUpRight aria-hidden /></Link>
          </section>
          <section className={panel}>
            <h2 className="flex items-center gap-3 font-semibold">
              <BadgeCheck aria-hidden className="size-10 rounded-xl bg-primary/10 p-2.5 text-primary" />{l.plan}
            </h2>
            <p className="text-2xl font-bold tracking-tight">{access.pro ? "SEO Pro" : l.trial}</p>
            <p className="text-sm leading-6 text-muted-foreground">{access.pro && access.proUntil ? l.active + " " + time.format(access.proUntil) + " UTC" : l.freeInfo}</p>
            <Link className="w-fit text-sm font-semibold text-primary hover:underline" href={path("/pricing")}>{messages.pricing.title} <ArrowUpRight aria-hidden className="inline size-4" /></Link>
            <a className={buttonVariants({ variant: "outline", className: "mt-auto h-11 cursor-pointer sm:w-fit" })} href={"mailto:" + siteConfig.contact + "?subject=SEO%20Pro%20" + access.reference}>
              <Mail aria-hidden />{l.contact}
            </a>
          </section>
        </> : <p role="alert">{l.unavailable}</p>)}
        {tab === "billing" && <>
          {access && <section className={panel}>
            <h2 className="flex items-center gap-3 font-semibold"><History aria-hidden className="size-5 text-primary" />{l.history}</h2>
            <p className="text-sm leading-6 text-muted-foreground">{l.historyInfo}</p>
            {usage.length ? <ul className="scrollbar-slim max-h-72 divide-y overflow-auto text-sm">{usage.map(row => <li key={String(row.id)} className="flex flex-wrap items-center justify-between gap-2 py-3">
              <time dateTime={row.createdAt.toISOString()}>{time.format(row.createdAt)} UTC</time>
              <span className="rounded-lg bg-primary/10 px-2 py-1 text-xs font-semibold text-primary">{row.pro ? "SEO Pro" : l.freeScan}</span>
            </li>)}</ul> : <p className="text-sm text-muted-foreground">{l.noUsage}</p>}
          </section>}
          <section className={panel + " self-start"}>
            <h2 className="flex items-center gap-3 font-semibold"><PackageOpen aria-hidden className="size-5 text-primary" />{l.orders}</h2>
            <div className="flex flex-wrap gap-3">
              {(["orders", "licenses"] as const).map(key => <Link key={key} prefetch={false} className={buttonVariants({ variant: "outline", className: "h-11" })} href={path("/dashboard/" + key)}>{messages.commerce[key]}<ArrowUpRight /></Link>)}
            </div>
          </section>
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
      {tab === "dashboard" && <div className="mt-4 self-start"><AccountActions locale={locale} labels={l} reference={access?.reference} /></div>}
    </SiteShell>
  );
}
