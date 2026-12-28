"use client";

import Link from "next/link";
import { downloadBlob } from "@/features/image-studio/lib/output";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { Globe, Plus } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { effects } from "@/features/effects/catalog";
import { PreviewButton } from "@/features/effects/preview-button";
import { siteConfig, type Locale } from "@/config/site";
import { localizePath } from "@/i18n/navigation";
import type { Messages } from "@/lib/i18n";
import type { sitePlans } from "./sites";
import { parseRules, releaseRules, type Rules } from "./release-rules";

type Labels = Messages["sites"];
type Plans = Awaited<ReturnType<typeof sitePlans>>;

function CopyValue({ value, l }: { value: string; l: Labels }) {
  const [label, setLabel] = useState(l.copy);
  return <div className="flex min-w-0 flex-wrap items-center justify-between gap-2 rounded-lg border bg-background px-3 py-1">
    <code className="min-w-0 select-all break-all text-xs">{value}</code>
    <Button variant="ghost" size="sm" onClick={async () => {
      try { await navigator.clipboard.writeText(value); setLabel(l.copied); }
      catch { setLabel(l.manual); }
    }}><span className="whitespace-normal" aria-live="polite">{label}</span></Button>
  </div>;
}

type Site = Plans[number]["sites"][number];
type Action = "add" | "verify" | "remove" | "publish" | "pause" | "resume" | "enableAnalytics" | "disableAnalytics";

function SiteStatus({ site, l }: { site: Site; l: Labels }) {
  const [now, setNow] = useState<Date>();
  const live = site.releases[0];
  useEffect(() => {
    if (!live?.startsAt && !live?.endsAt) return;
    const tick = () => setNow(new Date());
    const first = setTimeout(tick, 0);
    const timer = setInterval(tick, 15000);
    return () => { clearTimeout(first); clearInterval(timer); };
  }, [live]);
  if (site.paused) return l.paused;
  if (now && live?.endsAt && now >= live.endsAt) return l.ended;
  if (now && live?.startsAt && now < live.startsAt) return l.scheduled;
  return site.connectedAt ? l.connected : site.revision ? l.waiting : site.verifiedAt ? l.verified : l.pending;
}

function Installation({ site, allowed, locale, l, busy, change }: {
  site: Site; allowed: string[]; locale: Locale; l: Labels; busy: boolean;
  change: (action: Action, key: string, effect?: string, rules?: Rules) => void;
}) {
  const router = useRouter();
  const [checking, check] = useTransition();
  const [checked, setChecked] = useState(false);
  const [downloadError, setDownloadError] = useState(false);
  const [live, previous] = site.releases;
  const options = effects.filter(item => allowed.includes(item.slug));
  const [slug, setSlug] = useState(live?.effect);
  const [rules, setRules] = useState(() => releaseRules(live));
  const parsed = parseRules(rules);
  const unchanged = parsed && slug === live?.effect &&
    JSON.stringify(releaseRules(parsed)) === JSON.stringify(releaseRules(live));
  const selected = options.find(item => item.slug === slug) ?? options[0];
  const restore = options.find(item => item.slug === previous?.effect);
  const origin = process.env.NODE_ENV === "production" ? new URL(siteConfig.url).origin : "http://localhost:4000";
  const snippet = `<script defer src="${origin}/embed/v1.js" data-site="${site.key}" referrerpolicy="no-referrer"></script>`;
  if (!selected) return <p>{l.problem}</p>;
  return <>
    <div className="flex min-w-0 flex-wrap items-end gap-2">
      <label className="grid min-w-0 flex-1 basis-44 gap-1.5 font-medium">{l.choose}
        <select className="h-10 min-w-0 rounded-xl border bg-background px-3" value={selected.slug}
          onChange={e => setSlug(e.target.value)}>
          {options.map(item => <option value={item.slug} key={item.slug}>{item.name[locale]}</option>)}
        </select>
      </label>
      <PreviewButton item={selected} locale={locale}>{l.preview}</PreviewButton>
      <Button className="h-10" disabled={busy || !parsed || !!unchanged}
        onClick={() => change("publish", site.key, selected.slug, rules)}>{l.publish}</Button>
    </div>
    <details className="min-w-0 rounded-xl border bg-background p-3">
      <summary className="cursor-pointer font-medium break-all">{l.rules} · {rules.path || l.allPages}
        {(rules.start || rules.end) && <span className="ml-2 text-xs text-primary">{l.timed}</span>}
      </summary>
      <div className="mt-4 grid min-w-0 gap-3">
        <label className="grid min-w-0 gap-1">{l.path}
          <Input placeholder="/blog" maxLength={240} autoCapitalize="none" spellCheck={false} value={rules.path}
            onChange={e => setRules({ ...rules, path: e.target.value })} />
        </label>
        <p className="text-xs leading-5 text-muted-foreground">{l.pathHint}</p>
        <div className="grid min-w-0 gap-3 lg:grid-cols-2">
          {(["start", "end"] as const).map(field => <label key={field} className="grid min-w-0 gap-1">{l[field]}
            <Input type="datetime-local" className="min-w-0 w-full" value={rules[field]}
              onChange={e => setRules({ ...rules, [field]: e.target.value })} />
          </label>)}
        </div>
        <label className="grid min-w-0 gap-1">{l.zone}
          <select className="h-10 rounded-xl border bg-background px-3" value={rules.utcOffset}
            onChange={e => setRules({ ...rules, utcOffset: Number(e.target.value) })}>
            {Array.from({ length: 105 }, (_, i) => (i - 48) * 15).map(offset =>
              <option key={offset} value={offset}>UTC{offset < 0 ? "−" : "+"}{String(Math.floor(Math.abs(offset) / 60)).padStart(2, "0")}:{String(Math.abs(offset) % 60).padStart(2, "0")}</option>)}
          </select>
        </label>
        <p className="text-xs leading-5 text-muted-foreground">{l.scheduleHint}</p>
      </div>
    </details>
    {!parsed && <p role="alert" className="text-destructive">{l.badRules}</p>}
    {live && <>
      <div className="flex flex-wrap items-center gap-2">
        <strong className="mr-auto">{l.live} · v{live.revision} · {effects.find(e => e.slug === live.effect)?.name[locale]}</strong>
        <Button variant="outline" disabled={busy} onClick={async () => {
          setDownloadError(false);
          try {
            const response = await fetch("/api/billing/downloads", { method: "POST",
              headers: { "Content-Type": "application/json" }, body: JSON.stringify({ site: site.key }) });
            if (!response.ok) throw Error();
            downloadBlob(await response.blob(), live.effect + "-site.js");
          } catch { setDownloadError(true); }
        }}>{l.selfHost}</Button>
        {downloadError && <span role="alert">{l.problem}</span>}
        {restore && <Button variant="outline" disabled={busy} onClick={() => change("publish", site.key, restore.slug, releaseRules(previous))}>
          {l.rollback} v{previous.revision} · {restore.name[locale]}
        </Button>}
        <Button variant="outline" disabled={busy} onClick={() => change(site.paused ? "resume" : "pause", site.key)}>
          {site.paused ? l.resume : l.pause}
        </Button>
      </div>
      <p className="text-xs leading-5 text-muted-foreground">{l.delay}</p>
      {!site.paused && <>
        <p className="leading-6">{l.embed} {process.env.NODE_ENV !== "production" && l.testing}</p>
        <CopyValue l={l} value={snippet} />
        <Link className="w-fit font-medium text-primary hover:underline" href={localizePath(locale, "/docs#hosted")}>{l.hostedGuide}</Link>
        {site.connectedAt ? <p className="text-xs text-muted-foreground">{l.first} · {new Intl.DateTimeFormat(locale,
          { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" }).format(site.connectedAt)} UTC</p> :
          <div className="flex flex-wrap items-center gap-3">
            <Button disabled={checking || busy} onClick={() => check(() => { setChecked(true); router.refresh(); })}>
              {checking ? l.busy : l.check}
            </Button>
            {checked && !checking && <p role="status" className="text-xs text-muted-foreground">{l.missingConnection}</p>}
          </div>}
      </>}
    </>}
    <details><summary className="cursor-pointer text-xs text-muted-foreground">{l.key}</summary><CopyValue l={l} value={site.key} /></details>
  </>;
}

function PlanSites({ plan, locale, l }: { plan: Plans[number]; locale: Locale; l: Labels }) {
  const router = useRouter();
  const [busy, start] = useTransition();
  const [notice, setNotice] = useState("");
  function change(action: Action, value: string, effect?: string, rules?: Rules) {
    if (action === "remove" && !window.confirm(l.confirm)) return;
    setNotice("");
    start(async () => {
      try {
        const response = await fetch("/api/me/sites", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ orderId: plan.id, action, effect, rules, revision: plan.sites.find(s => s.key === value)?.revision, [action === "add" ? "domain" : "key"]: value }),
        });
        setNotice(response.ok ? l.done : response.status === 400 ? (rules ? l.badRules : l.invalid) :
          response.status === 409 ? l.conflict : response.status === 422 ? l.missing : l.problem);
        if (response.ok || response.status === 409) router.refresh();
      } catch { setNotice(l.problem); }
    });
  }
  return <div className="grid min-w-0 gap-4 rounded-2xl border p-4 text-sm sm:p-5">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h3 className="text-base font-semibold">{plan.name} · {l.limit} {plan.sites.length}/{plan.limit ?? "∞"}</h3>
      <Link prefetch={false} className="inline-flex min-h-10 items-center font-medium text-primary hover:underline"
        href={localizePath(locale, "/checkout/result") + "?order=" + plan.id}>{l.managePlan}</Link>
    </div>
    <span className="text-xs text-muted-foreground">{plan.limit === null ? l.lifetime : <>{l.until} {new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" }).format(plan.expiresAt)} UTC</>}</span>
    {(plan.limit === null || plan.sites.length < plan.limit) && <form key={plan.sites.length} onSubmit={e => {
      e.preventDefault();
      change("add", String(new FormData(e.currentTarget).get("domain")));
    }} className="grid gap-2">
      <label htmlFor={plan.id} className="font-medium">{l.domain}</label>
      <div className="flex flex-wrap gap-2">
        <Input id={plan.id} name="domain" autoCapitalize="none" spellCheck={false} inputMode="url" required
          className="h-11 min-w-0 flex-[1_1_15rem]" placeholder="example.com" maxLength={256} />
        <Button type="submit" disabled={busy} className="h-11"><Plus aria-hidden />{l.add}</Button>
      </div>
      <p className="text-xs text-muted-foreground">{l.hint}</p>
    </form>}
    {plan.sites.map(site => <div key={site.key} className="grid min-w-0 gap-3 rounded-xl bg-muted/50 p-3 sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <strong className="break-all">{site.domain}</strong>
        <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-primary"><SiteStatus site={site} l={l} /></span>
      </div>
      {site.verifiedAt ? <Installation key={site.revision} site={site} allowed={plan.effects} locale={locale} l={l} busy={busy} change={change} /> : <>
        <p className="leading-6 text-muted-foreground">{l.dns}</p>
        <CopyValue l={l} value={"_starrudder." + site.domain} />
        <CopyValue l={l} value={"starrudder=" + site.key} />
      </>}
      {site.verifiedAt && plan.name !== "Pro" && <div className="grid min-w-0 gap-2 rounded-xl border bg-background p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link href={localizePath(locale, "/dashboard/analytics")} className="font-medium hover:underline">{l.analytics}</Link>
          <Button role="switch" aria-label={l.analytics} aria-checked={site.analytics} variant={site.analytics ? "default" : "outline"}
            disabled={busy} onClick={() => change(site.analytics ? "disableAnalytics" : "enableAnalytics", site.key)}>
            {site.analytics ? l.on : l.off}
          </Button>
        </div>
        <p className="text-xs leading-5 text-muted-foreground">{l.consent}</p>
        {site.analytics && <details className="min-w-0 text-xs">
          <summary className="cursor-pointer font-medium">{l.connectConsent}</summary>
          <p className="my-2 leading-5">{l.consentHelp}</p>
          <CopyValue value={`document.querySelector('script[data-site="${site.key}"]')?.starRudderEffect?.setConsent(true)`} l={l} />
        </details>}
      </div>}
      <div className="flex flex-wrap justify-end gap-2">
        <Button disabled={busy} variant="ghost" onClick={() => change("remove", site.key)}>{l.remove}</Button>
        {!site.verifiedAt && <Button disabled={busy} onClick={() => change("verify", site.key)}>{l.verify}</Button>}
      </div>
    </div>)}
    <div role="status" className="text-sm empty:hidden">{busy ? l.busy : notice}</div>
  </div>;
}

export function SiteManager({ plans, locale, labels: l }: { plans: Plans; locale: Locale; labels: Labels }) {
  return <>
    <h2 className="flex items-center gap-2 font-semibold"><Globe className="size-5 text-primary" aria-hidden />{l.title}</h2>
    <p className="text-sm leading-6 text-muted-foreground">{plans.length ? l.intro : l.empty}</p>
    {plans.length ? plans.map(plan => <PlanSites key={plan.id} plan={plan} locale={locale} l={l} />) :
      <Link href={localizePath(locale, "/pricing")} className={buttonVariants({ className: "h-11 self-start" })}>{l.plans}</Link>}
  </>;
}
