"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Locale } from "@/config/site";
import type { Messages } from "@/lib/i18n";
import { localizePath } from "@/i18n/navigation";
import type { Purpose } from "./server/auth";

type Props = {
  labels: Messages["account"];
  locale: Locale;
  legal?: { terms: string; privacy: string };
  email?: string;
  security?: boolean;
  sessions?: number;
};

export function AccountActions({ labels: l, locale, legal, email, security, sessions }: Props) {
  const [purpose, setPurpose] = useState<Purpose | null>(legal ? "login" : null);
  const [address, setAddress] = useState("");
  const [accept, setAccept] = useState(false);
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState("");
  const [seconds, setSeconds] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const path = (url: string) => localizePath(locale, url);
  const removing = purpose === "delete";

  useEffect(() => {
    if (!seconds) return;
    const timer = setTimeout(() => setSeconds(seconds - 1), 1000);
    return () => clearTimeout(timer);
  }, [seconds]);

  function reset(next: Purpose | null) {
    setPurpose(next);
    setSent(false);
    setCode("");
    setError("");
  }

  async function submit(action: "request-code" | "verify" | "logout", all = false) {
    setBusy(true);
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
        setSeconds(60);
        setCode("");
        return;
      }
      if (action === "logout" || removing) return location.replace(path("/"));
      // The legacy trial cookie is restricted to the scan endpoint.
      const quota = await fetch("/api/seo-scan", { cache: "no-store" }).catch(() => null);
      if (!quota?.ok || !(await quota.json())?.signedIn) return setError("merge");
      const next = new URLSearchParams(location.search).get("next") || "";
      location.replace(/^\/(zh\/)?(dashboard(\/(billing|security))?|tools\/[a-z0-9-]+)$/.test(next) ? next : path("/dashboard"));
    } catch {
      setError("unavailable");
    } finally {
      setBusy(false);
    }
  }

  return <div className="grid min-w-0 gap-4 text-sm">
    {!purpose && <>
      {security && <p>{l.devices} · {sessions}</p>}
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" disabled={busy} onClick={() => submit("logout")}>{l.logout}</Button>
        {security && <Button variant="outline" disabled={busy} onClick={() => submit("logout", true)}>{l.all}</Button>}
      </div>
      {security && <div className="flex flex-wrap gap-2 border-t pt-5">
        <Button disabled={busy} onClick={() => reset("change")}>{l.change}</Button>
        <Button disabled={busy} variant="destructive" onClick={() => reset("delete")}>{l.remove}</Button>
      </div>}
    </>}
    {purpose && error !== "merge" && <form className="grid min-w-0 gap-4" onSubmit={event => {
      event.preventDefault();
      void submit(sent ? "verify" : "request-code");
    }}>
      {!legal && <p className={removing ? "text-destructive" : "text-muted-foreground"}>{removing ? l.danger : l.changeInfo}</p>}
      {sent ? <>
        <p role="status" className="wrap-anywhere">{l.sent} <strong>{removing ? email : address}</strong> · {l.valid}</p>
        <label className="grid gap-2 font-medium">{l.code}
          <Input autoFocus required readOnly={busy} autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{6}" maxLength={6}
            value={code} onChange={e => setCode(e.target.value)} className="h-12 text-center font-mono text-xl tracking-[.4em] md:text-xl" />
        </label>
      </> : !removing && <label className="grid gap-2 font-medium">{legal ? l.email : l.newEmail}
        <Input type="email" required readOnly={busy} maxLength={254} autoComplete="email" className="h-11"
          value={address} onChange={e => setAddress(e.target.value)} />
      </label>}
      {legal && !sent && <label className="flex items-start gap-2 leading-6">
        <input type="checkbox" required disabled={busy} className="mt-1 size-4 shrink-0 accent-primary" checked={accept} onChange={e => setAccept(e.target.checked)} />
        <span>{l.agree} <a className="text-primary underline" href={path("/terms")} target="_blank" rel="noopener">{legal.terms}</a> {l.and} <a className="text-primary underline" href={path("/privacy")} target="_blank" rel="noopener">{legal.privacy}</a></span>
      </label>}
      <Button type="submit" className="h-11" variant={removing ? "destructive" : "default"} disabled={busy}>
        {busy ? l.busy : !sent ? l.send : removing ? l.deleteConfirm : legal ? l.verify : l.confirm}
      </Button>
      <div className="flex flex-wrap justify-between gap-2">
        {sent && <Button type="button" variant="ghost" disabled={busy || seconds > 0} onClick={() => submit("request-code")}>{l.resend} {seconds || ""}</Button>}
        {(sent || !legal) && <Button type="button" variant="ghost" disabled={busy} onClick={() => reset(legal ? "login" : null)}>{legal ? l.edit : l.cancel}</Button>}
      </div>
    </form>}
    {error && <div role="alert" className="text-destructive">
      {error === "reauth" ? l.recent : l[error as keyof typeof l] || l.unavailable}{" "}
      {["reauth","expired"].includes(error) && <a className="underline" href={path("/login") + "?next=" + path("/dashboard/security")}>{l.reauth}</a>}
      {error === "merge" && <a className="underline" href={path("/tools/seo-scan")}>{l.open}</a>}
    </div>}
  </div>;
}
