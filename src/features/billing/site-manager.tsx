"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Globe, Plus } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Locale } from "@/config/site";
import { localizePath } from "@/i18n/navigation";
import type { Messages } from "@/lib/i18n";
import type { sitePlans } from "./sites";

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

function PlanSites({ plan, locale, l }: { plan: Plans[number]; locale: Locale; l: Labels }) {
  const router = useRouter();
  const [busy, start] = useTransition();
  const [notice, setNotice] = useState("");
  function change(action: "add" | "verify" | "remove", value: string) {
    if (action === "remove" && !window.confirm(l.confirm)) return;
    setNotice("");
    start(async () => {
      try {
        const response = await fetch("/api/me/sites", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ orderId: plan.id, action, [action === "add" ? "domain" : "key"]: value }),
        });
        setNotice(response.ok ? l.done : response.status === 400 ? l.invalid :
          response.status === 409 ? l.conflict : response.status === 422 ? l.missing : l.problem);
        if (response.ok || response.status === 409) router.refresh();
      } catch { setNotice(l.problem); }
    });
  }
  return <div className="grid min-w-0 gap-4 rounded-2xl border p-4 text-sm sm:p-5">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h3 className="text-base font-semibold">{plan.name} · {l.limit} {plan.sites.length}/{plan.limit}</h3>
      <span className="text-xs text-muted-foreground">{l.until} {new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "UTC" }).format(plan.expiresAt)} UTC</span>
    </div>
    {plan.sites.length < plan.limit && <form key={plan.sites.length} onSubmit={e => {
      e.preventDefault();
      change("add", String(new FormData(e.currentTarget).get("domain")));
    }} className="grid gap-2">
      <label htmlFor={plan.id} className="font-medium">{l.domain}</label>
      <div className="flex flex-wrap gap-2">
        <Input id={plan.id} name="domain" autoCapitalize="none" spellCheck={false} inputMode="url" required
          className="h-11 min-w-0 flex-[1_1_15rem]" placeholder="example.com" maxLength={256} />
        <Button disabled={busy} className="h-11"><Plus aria-hidden />{l.add}</Button>
      </div>
      <p className="text-xs text-muted-foreground">{l.hint}</p>
    </form>}
    {plan.sites.map(site => <div key={site.key} className="grid min-w-0 gap-3 rounded-xl bg-muted/50 p-3 sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <strong className="break-all">{site.domain}</strong>
        <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-primary">{site.verifiedAt ? l.verified : l.pending}</span>
      </div>
      {site.verifiedAt ? <><p>{l.key}</p><CopyValue l={l} value={site.key} /></> : <>
        <p className="leading-6 text-muted-foreground">{l.dns}</p>
        <CopyValue l={l} value={"_starrudder." + site.domain} />
        <CopyValue l={l} value={"starrudder=" + site.key} />
      </>}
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
