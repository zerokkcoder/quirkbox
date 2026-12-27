"use client";

import { useEffect, useId, useState } from "react";
import { useRouter } from "next/navigation";
import { useLinkStatus } from "next/link";
import { ArrowRight, LoaderCircle, LogOut, MailCheck, MailIcon, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { siteConfig, type Locale } from "@/config/site";
import type { Messages } from "@/lib/i18n";
import { localizePath } from "@/i18n/navigation";
import { clearAccountHistory, loginDestination, sessionChannel } from "./session-sync";
import type { Purpose } from "./server/auth";

type Props = {
  labels: Messages["account"];
  locale: Locale;
  legal?: { terms: string; privacy: string };
  email?: string;
  reference?: string;
  sessions?: number;
};

export function AccountLinkStatus({ label }: { label: string }) {
  const { pending } = useLinkStatus();
  return pending && <span role="status" className="absolute inset-x-0 bottom-0 h-0.5 bg-primary motion-safe:animate-pulse">
    <span className="sr-only">{label}</span>
  </span>;
}

export function AccountActions({ labels: l, locale, legal, email, reference, sessions }: Props) {
  const router = useRouter();
  const errorId = useId();
  const [signedOutOthers, setSignedOutOthers] = useState(false);
  const [purpose, setPurpose] = useState<Purpose | null>(legal ? "login" : null);
  const [address, setAddress] = useState("");
  const [accept, setAccept] = useState(false);
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState("");
  const [seconds, setSeconds] = useState(0);
  const [resendAt, setResendAt] = useState(0);
  const [pending, setPending] = useState("");
  const busy = Boolean(pending);
  const [error, setError] = useState("");
  const path = (url: string) => localizePath(locale, url);
  const HeadingIcon = sent ? MailCheck : MailIcon;
  const removing = purpose === "delete";

  useEffect(() => {
    if (!sent || !resendAt) return;
    const tick = () => {
      const left = Math.max(0, Math.ceil((resendAt - Date.now()) / 1000));
      setSeconds(left);
      if (!left) clearInterval(timer);
    };
    const timer = setInterval(tick, 1000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [sent, resendAt]);

  function reset(next: Purpose | null) {
    setPurpose(next);
    setSent(false);
    setCode("");
    setError("");
  }

  async function submit(action: "request-code" | "verify" | "logout" | "logout-others", all = false) {
    setSignedOutOthers(false);
    setPending(all ? "logout-all" : action);
    setError("");
    try {
      const response = await fetch("/api/auth/" + action, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: address, purpose, locale, accept, code, all }),
      });
      const data = await response.json();
      if (!response.ok) return setError(data.error || "unavailable");
      if (action === "request-code") {
        setSent(true);
        setResendAt(Date.now() + 60000);
        setSeconds(60);
        setCode("");
        return;
      }
      if (action === "logout-others") {
        setSignedOutOthers(true);
        router.refresh();
        return;
      }
      if (action === "logout" || removing) {
        clearAccountHistory(reference);
        sessionChannel()?.postMessage("changed");
        return location.replace(path("/"));
      }
      // The trial cookie is restricted to the scan endpoint.
      const quota = await fetch("/api/seo-scan", { cache: "no-store" }).catch(() => null);
      sessionChannel()?.postMessage("changed");
      if (!quota?.ok || !(await quota.json())?.signedIn) return setError("merge");
      location.replace(loginDestination(new URLSearchParams(location.search).get("next"), path("/dashboard")));
    } catch {
      setError("unavailable");
    } finally {
      setPending("");
    }
  }

  const feedback = error && <div role="alert" id={errorId} className="rounded-xl bg-destructive/10 p-3 leading-6 text-destructive">
    {error === "reauth" ? l.recent : l[error as keyof typeof l] || l.unavailable}{" "}
    {["reauth","expired"].includes(error) && <a className="underline" href={path("/login") + "?next=" + path("/dashboard/security")}>{l.reauth}</a>}
    {error === "merge" && <a className="underline" href={path("/tools/seo-scan")}>{l.open}</a>}
    {["unsettled", "renewing", "ending"].includes(error) && <div className="mt-1 flex flex-wrap gap-x-5">
      <a className="inline-flex min-h-11 items-center underline" href={path("/dashboard/orders")}>{l.orders}</a>
      <a className="inline-flex min-h-11 items-center underline" href={"mailto:" + siteConfig.contact}>{l.support}</a>
    </div>}
  </div>;
  const submitLabel = !sent ? l.send : removing ? l.deleteConfirm : legal ? l.verify : l.confirm;
  const spinner = <LoaderCircle aria-hidden className="motion-safe:animate-spin" />;

  return <div className="grid min-w-0 gap-5 text-sm">
    {legal && <div className="grid gap-3">
      <HeadingIcon aria-hidden className="size-11 rounded-xl bg-primary/10 p-2.5 text-primary" />
      <h1 className="text-2xl font-bold tracking-tight lg:text-3xl">{sent ? l.checkInbox : l.headline}</h1>
      {!sent && <p className="leading-6 text-muted-foreground">{l.intro}</p>}
    </div>}
    {!purpose && (email ? <>
      <div className="grid justify-items-start gap-2">
        <p className="font-semibold wrap-anywhere">{email}</p>
        <p className="leading-6 text-muted-foreground">{l.changeInfo}</p>
        <Button variant="outline" className="mt-1 min-h-11 w-full cursor-pointer sm:w-fit" onClick={() => reset("change")}>
          <MailIcon aria-hidden />{l.change}
        </Button>
      </div>
      <div className="grid justify-items-start gap-3 border-t pt-4">
        <p className="leading-6 text-muted-foreground">{l.danger}</p>
        <Button className="min-h-11 w-full cursor-pointer sm:w-fit" variant="destructive" onClick={() => reset("delete")}>
          <Trash2 aria-hidden />{l.remove}
        </Button>
      </div>
    </> : <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
      <Button className="min-h-11 cursor-pointer" variant={sessions ? "outline" : "ghost"} disabled={busy} onClick={() => submit("logout")}>
        {pending === "logout" ? spinner : <LogOut aria-hidden />}{l.logout}
      </Button>
      {sessions !== undefined && sessions > 1 && <Button className="min-h-11 cursor-pointer" variant="outline" disabled={busy} onClick={() => submit("logout-others")}>
        {pending === "logout-others" && spinner}{l.logoutOthers}
      </Button>}
      {sessions !== undefined && <Button className="min-h-11 cursor-pointer" variant="outline" disabled={busy} onClick={() => submit("logout", true)}>{pending === "logout-all" && spinner}{l.all}</Button>}
    </div>)}
    {signedOutOthers && sessions === 1 && <p role="status" className="text-sm text-primary">{l.othersDone}</p>}
    {purpose && error !== "merge" && <form aria-busy={busy} className="grid min-w-0 gap-4" onSubmit={event => {
      event.preventDefault();
      void submit(sent ? "verify" : "request-code");
    }}>
      {!legal && <h3 className="font-semibold">{removing ? l.remove : l.change}</h3>}
      {!legal && <p className={removing ? "text-destructive" : "text-muted-foreground"}>{removing ? l.danger : l.changeInfo}</p>}
      {sent ? <>
        <p role="status" className="wrap-anywhere rounded-xl bg-primary/5 p-3 leading-6 text-muted-foreground">{l.sent} <strong className="text-foreground">{removing ? email : address}</strong><br />{l.valid}</p>
        <label className="grid gap-2 font-medium">{l.code}
          <Input key={resendAt} autoFocus required aria-describedby={error ? errorId : undefined} aria-invalid={error === "wrong"} readOnly={busy} autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{6}" maxLength={6}
            value={code} onChange={e => { setCode(e.target.value); setError(""); }} className="h-12 text-center font-mono text-xl tracking-[.4em] md:text-xl" />
        </label>
      </> : !removing && <label className="grid gap-2 font-medium">{legal ? l.email : l.newEmail}
        <Input autoFocus={!legal} aria-describedby={error ? errorId : undefined} type="email" required readOnly={busy} maxLength={254} autoComplete="email" placeholder="name@example.com" className="h-12 rounded-xl bg-background/60 px-3"
          value={address} onChange={e => { setAddress(e.target.value); setError(""); }} />
      </label>}
      {legal && !sent && <label className="flex cursor-pointer items-start gap-2.5 leading-6">
        <input type="checkbox" required disabled={busy} className="mt-0.5 size-5 shrink-0 cursor-pointer accent-primary" checked={accept} onChange={e => setAccept(e.target.checked)} />
        <span>{l.agree} <a className="text-primary underline underline-offset-4" href={path("/terms")} target="_blank" rel="noopener">{legal.terms}</a> {l.and} <a className="text-primary underline underline-offset-4" href={path("/privacy")} target="_blank" rel="noopener">{legal.privacy}</a></span>
      </label>}
      {feedback}
      <Button type="submit" className="h-12 cursor-pointer rounded-xl text-base font-semibold" variant={removing ? "destructive" : "default"} disabled={busy}>
        {busy && (!sent || pending === "verify") ? <>{spinner}{l.busy}</> : submitLabel}
        {!busy && !removing && <ArrowRight aria-hidden />}
      </Button>
      {(sent || !legal) && <div className="flex flex-wrap justify-between gap-2">
        {sent && <Button type="button" className="min-h-11 cursor-pointer px-1 text-primary" variant="ghost" disabled={busy || seconds > 0} onClick={() => submit("request-code")}>{pending === "request-code" && spinner}{l.resend}{seconds > 0 && <span className="tabular-nums">({seconds}s)</span>}</Button>}
        <Button type="button" className="min-h-11 cursor-pointer px-1 text-primary" variant="ghost" disabled={busy} onClick={() => reset(legal ? "login" : null)}>{legal ? l.edit : l.cancel}</Button>
      </div>}
    </form>}
    {(!purpose || error === "merge") && feedback}
  </div>;
}
