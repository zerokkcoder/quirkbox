import { Suspense } from "react";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { MailIcon } from "lucide-react";
import { siteConfig, type Locale } from "@/config/site";
import { SiteShell } from "@/components/shared/site-shell";
import { getMessages } from "@/lib/i18n";
import { db } from "@/lib/db";
import { localizePath } from "@/i18n/navigation";
import { session } from "@/features/account/server/auth";
import { accessFor } from "@/features/seo-scan/lib/quota";
import { AccountActions } from "@/features/account/account-actions";

export function accountMetadata(locale: Locale, key: "login" | "dashboard") {
  return { title: getMessages(locale).account[key] + " | StarRudder", robots: { index: false, follow: false } };
}

export async function AccountPage({ locale, login, section = [] }: { locale: Locale; login?: boolean; section?: string[] }) {
  const messages = getMessages(locale);
  const l = messages.account;
  const path = (value: string) => localizePath(locale, value);
  if (login) return (
    <SiteShell locale={locale} messages={messages} pathname={path("/login")}>
      <div className="mx-auto mt-4 grid max-w-md gap-5 rounded-3xl border bg-card p-6 shadow-sm sm:mt-12 sm:p-9">
        <div className="grid gap-2">
          <MailIcon aria-hidden className="mb-2 size-11 rounded-2xl bg-primary/10 p-2.5 text-primary" />
          <h1 className="text-2xl font-bold">{l.headline}</h1>
          <p className="text-sm leading-6 text-muted-foreground">{l.intro}</p>
        </div>
        <AccountActions locale={locale} labels={l} legal={{ terms: messages.legal.terms.title, privacy: messages.legal.privacy.title }} />
      </div>
    </SiteShell>
  );
  return <Suspense fallback={null}><Dashboard locale={locale} section={section} /></Suspense>;
}

async function Dashboard({locale, section}: {locale: Locale; section: string[]}) {
  const messages = getMessages(locale);
  const l = messages.account;
  const path = (value: string) => localizePath(locale, value);
  const tab = section[0] || "dashboard";
  if (section.length > 1 || !["dashboard", "security", "billing"].includes(tab) || section[0] === "dashboard") notFound();
  const url = path("/dashboard" + (section.length ? "/" + tab : ""));
  const active = await session((await cookies()).get("sr-session")?.value);
  if (!active) redirect(path("/login") + "?next=" + encodeURIComponent(url));
  const access = await accessFor({ userId: active.userId });
  const sessions = await db.session.count({ where: { userId: active.userId, expiresAt: { gt: new Date() } } });
  const date = (d: Date) => d.toLocaleDateString(locale, {timeZone:"UTC"});
  return (
    <SiteShell locale={locale} messages={messages} pathname={url}>
      <div className="mx-auto grid max-w-4xl gap-5">
        <div>
          <h1 className="text-3xl font-bold">{l.dashboard}</h1>
          <p className="mt-2 text-muted-foreground wrap-anywhere">{active.user.email}</p>
        </div>
        <nav aria-label={l.dashboard} className="flex gap-1 rounded-2xl border bg-card p-1.5 text-xs font-semibold sm:text-sm">
          {(["dashboard","billing","security"] as const).map(k => <Link key={k} prefetch={false}
            href={path(k === "dashboard" ? "/dashboard" : "/dashboard/" + k)}
            aria-current={tab === k ? "page" : undefined}
            className="grid min-h-11 flex-1 place-items-center rounded-xl px-1 text-center transition-colors hover:bg-muted aria-[current=page]:bg-primary aria-[current=page]:text-primary-foreground">{l[k]}</Link>)}
        </nav>
        <section className="grid min-w-0 gap-5 rounded-3xl border bg-card p-6 shadow-sm sm:p-8">
          {tab !== "security" && access && <>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl bg-primary/5 p-5">
                <p className="text-sm text-muted-foreground">{l.plan}</p>
                <p className="my-2 text-2xl font-bold text-primary">{access.pro ? "SEO Pro" : l.trial}</p>
                <p className="text-sm">{access.pro && access.proUntil ? l.active + " " + date(access.proUntil) : l.joined + " " + date(active.user.createdAt)}</p>
              </div>
              <div className="rounded-2xl bg-muted/60 p-5">
                <p className="text-sm text-muted-foreground">{l.remaining}</p>
                <p className="my-2 text-2xl font-bold tabular-nums" data-testid="account-quota">{access.remaining} / 3</p>
                <div className="flex gap-2">{[1,2,3].map(i=><span key={i} className={"h-2 flex-1 rounded-full " + (i <= access.remaining ? "bg-primary" : "bg-border")} />)}</div>
              </div>
            </div>
            <p className="text-sm leading-6 text-muted-foreground">{l.limits}</p>
            <div className="flex flex-wrap items-center gap-5 text-sm font-semibold text-primary">
              <Link href={path("/tools/seo-scan")}>{l.open} →</Link>
              <a href={"mailto:" + siteConfig.contact + "?subject=SEO%20Pro%20" + access.reference}>{l.contact}</a>
            </div>
          </>}
          {tab === "billing" && <div className="border-t pt-5"><h2 className="font-semibold">{l.orders}</h2><p className="mt-2 text-sm text-muted-foreground">{l.empty}</p></div>}
          {tab !== "billing" && <AccountActions locale={locale} labels={l} email={active.user.email} sessions={sessions} security={tab === "security"} />}
        </section>
      </div>
    </SiteShell>
  );
}
