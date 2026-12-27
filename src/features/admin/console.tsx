"use client";

import { useLayoutEffect, useEffectEvent, useRef, useState, type FormEvent } from "react";
import { ChevronDown, RefreshCw, Search, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { trialLimit } from "@/config/plans";
import l from "./labels.json";
import { Dashboard } from "./dashboard";
import { CatalogRow } from "./catalog-row";
import { brand, Navigation, theme } from "./navigation";
import type { overview, records, View } from "./records";

type Labels = typeof l;
type Identity = { username: string; superAdmin: boolean; mustChange: boolean };
type Data = Awaited<ReturnType<typeof records>>;
type Filter = { view: View; query: string; page: number };
const initial: Filter = { view: "dashboard", query: "", page: 0 };
const panel = "rounded-2xl border bg-card shadow-xs";
const rowClass = "flex flex-wrap items-center gap-x-5 gap-y-2 p-4 text-sm sm:px-6";
const small = "text-xs leading-5 text-muted-foreground break-all";
const control = "h-11 rounded-xl";

export function AdminConsole() {
  const [identity, setIdentity] = useState<Identity>();
  const [summary, setSummary] = useState<{ stats: Awaited<ReturnType<typeof overview>>; updatedAt: number }>();
  const [data, setData] = useState<Data>();
  const [filter, setFilter] = useState(initial);
  const [pending, setPending] = useState(true);
  const [change, setChange] = useState(false);
  const [error, setError] = useState<keyof Labels>();
  const [notice, setNotice] = useState<keyof Labels>();
  const current = useRef<AbortController | null>(null);
  const expiry = useRef<number | undefined>(undefined);
  const channel = useRef<BroadcastChannel | null>(null);
  const scroll = useRef<HTMLElement>(null);
  const area = useRef<HTMLDivElement>(null);
  const date = (value: Date) => new Date(value).toLocaleString("zh-CN", { dateStyle: "medium", timeStyle: "short" });

  async function run(action: string, args: object = {}, next = filter) {
    current.current?.abort();
    const controller = new AbortController();
    current.current = controller;
    setPending(true);
    setError(undefined);
    setNotice(undefined);
    const timeout = setTimeout(() => controller.abort("timeout"), 20000);
    const post = async (payload: object) => {
      const response = await fetch("/api/admin", {
        method: "POST", cache: "no-store", signal: controller.signal,
        headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload),
      });
      return response.json();
    };
    try {
      let result = await post({ action, ...args });
      if (controller.signal.aborted) return;
      if (result.signedOut || (action === "login" && result.ok)) channel.current?.postMessage("changed");
      if (result.ok) {
        if (action !== "login") setNotice("created");
        result = await post({ action: "list", ...next });
      }
      if (controller.signal.aborted) return;
      if (result.signedOut || result.error === "expired") {
        clearTimeout(expiry.current);
        setIdentity(undefined);
        setSummary(undefined);
        if (location.pathname !== "/admin") history.replaceState(null, "", "/admin");
        setData(undefined);
        setChange(false);
        setFilter(initial);
        if (action === "password" && result.signedOut) setNotice("changed");
      } else if (result.error) {
        if (action === "list" || result.error === "denied") {
          setData(undefined);
          setSummary(undefined);
        }
        setError(result.error);
      } else {
        clearTimeout(expiry.current);
        expiry.current = window.setTimeout(() => location.reload(), result.identity.remainingMs);
        setIdentity(result.identity);
        if (filter !== next) scroll.current?.scrollTo(0, 0);
        setFilter(next);
        setData(result.rows ? result : undefined);
        setSummary(result.stats ? result : undefined);
        const path = next.view === "dashboard" && !result.identity.mustChange ? "/admin/dashboard" : "/admin";
        if (location.pathname !== path) history.replaceState(null, "", path);
      }
    } catch {
      if (!controller.signal.aborted) {
        setData(undefined);
        setSummary(undefined);
        setError("unavailable");
      }
    } finally {
      clearTimeout(timeout);
      if (controller.signal.reason === "timeout") {
        setData(undefined);
        setSummary(undefined);
        setError("unavailable");
      }
      if (current.current === controller) {
        setPending(false);
        if (area.current && !document.hidden) area.current.style.visibility = "";
      }
    }
  }

  const refresh = () => run("list", filter);
  const restoreList = useEffectEvent(refresh);
  useLayoutEffect(() => {
    document.documentElement.lang = "zh";
    const content = area.current;
    if (content) content.style.visibility = "hidden";
    try {
      channel.current = new BroadcastChannel("starrudder-admin");
      channel.current.onmessage = () => location.reload();
    } catch {
      // Visibility checks also work without cross-tab messaging.
    }
    function restore() {
      if (document.hidden) {
        if (area.current) area.current.style.visibility = "hidden";
      } else void restoreList();
    }
    const timer = setTimeout(restore, 0);
    document.addEventListener("visibilitychange", restore);
    return () => {
      clearTimeout(timer);
      clearTimeout(expiry.current);
      current.current?.abort();
      current.current = null;
      if (content) content.style.visibility = "hidden";
      channel.current?.close();
      channel.current = null;
      document.removeEventListener("visibilitychange", restore);
    };
  }, []);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = Object.fromEntries(new FormData(form));
    const action = form.name;
    if (action === "search") {
      const next = { ...filter, page: 0, query: String(fields.query).trim() };
      return void run("list", next, next);
    }
    if (action === "GRANT") {
      const date = new Date(String(fields.expiresAt));
      if (!(date.getTime() > Date.now())) return setError("future");
      fields.expiresAt = date.toISOString();
    }
    if (fields.grantId !== undefined) Object.assign(fields, { grantId: fields.grantId ? Number(fields.grantId) : null });
    if (action !== "login" && action !== "password" &&
        !window.confirm([l.confirm, l[action as keyof Labels], fields.username || fields.reference, fields.expiresAt].filter(Boolean).join("\n"))) return;
    void run(action, fields);
    form.reset();
  }
  const feedback = <>
    {error && <p role="alert" className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive">{l[error]}</p>}
    {notice && <p role="status" className="rounded-xl bg-primary/10 p-3 text-sm text-primary">{l[notice]}</p>}
  </>;
  const password = (name: string, label: string, fresh = false) => (
    <label className="grid gap-2 text-sm font-medium">{label}
      <Input className={control} type="password" name={name} autoComplete={fresh ? "new-password" : "current-password"} required minLength={14} maxLength={128} />
    </label>
  );
  const username = <label className="grid gap-2 text-sm font-medium">{l.username}
    <Input name="username" className={control} autoComplete="username" pattern="[a-zA-Z0-9_\-]{3,40}" required />
  </label>;
  const logout = <Button type="button" variant="outline" disabled={pending} onClick={() => run("logout")}>{l.logout}</Button>;
  const changing = identity && (identity.mustChange || change);

  if (!identity || changing) return (
    <main lang="zh" className="mesh-surface flex min-h-dvh flex-col p-4 sm:p-8">
      <div className="flex items-center justify-between">{brand}{theme}</div>
      <form key={changing ? "password" : "login"} name={changing ? "password" : "login"} onSubmit={submit}
        className={panel + " mx-auto my-auto grid w-full max-w-md gap-5 p-6 sm:p-9"}>
        <ShieldCheck aria-hidden className="size-12 rounded-2xl bg-primary/10 p-3 text-primary" />
        <h1 className="text-2xl font-bold">{changing ? l.change : l.login}</h1>
        <p className="text-sm leading-6 text-muted-foreground">{changing ? (identity.mustChange ? l.first + " " : "") + l.passwordRule : l.intro}</p>
        {changing ? password("current", l.current) : username}
        {password("password", changing ? l.next : l.password, !!changing)}
        {feedback}
        <Button className={control} type="submit" disabled={pending}>{pending ? l.loading : changing ? l.save : l.enter}</Button>
        {changing && (identity.mustChange ? logout : <Button type="button" variant="ghost" onClick={() => setChange(false)}>{l.back}</Button>)}
      </form>
    </main>
  );
  const root = identity.superAdmin;
  const placeholders: Partial<Record<View, string>> = {
    admins: l.username, audit: l.auditSearch, effects: "模板名称或标识", plans: "套餐名称或计费方式",
  };
  function go(view: View, query = "", page = 0) {
    const next = { view, query, page };
    void run("list", next, next);
  }
  function actionButton(action: "SIGN_OUT" | "ENABLE_ADMIN" | "DISABLE_ADMIN" | "REVOKE", reference: string, grantId?: number) {
    return <form name={action} onSubmit={submit}>
      <input type="hidden" name="reference" value={reference} />
      {grantId && <input type="hidden" name="grantId" value={grantId} />}
      <Button type="submit" disabled={pending} size="sm" variant="outline">{l[action]}</Button>
    </form>;
  }
  return (
    <div lang="zh" ref={area} className="grid h-dvh w-full grid-cols-[minmax(0,1fr)] grid-rows-[4rem_minmax(0,1fr)] overflow-hidden md:grid-cols-[13.5rem_minmax(0,1fr)] md:grid-rows-[4.5rem_minmax(0,1fr)] xl:grid-cols-[15rem_minmax(0,1fr)]">
      <Navigation username={identity.username} root={root} active={filter.view} pending={pending}
        select={go} change={() => setChange(true)} logout={() => run("logout")} />
      <main ref={scroll} className="flex min-h-0 min-w-0 flex-col gap-4 overflow-y-auto p-3 sm:gap-5 sm:p-6 lg:p-8">
        {feedback}
        {filter.view === "dashboard" && <Dashboard summary={summary} pending={pending} refresh={refresh} select={go} />}
        {filter.view === "admins" && root && <details className={panel + " p-5"}>
          <summary className="cursor-pointer font-semibold">{l.ADD_ADMIN}</summary>
          <form name="ADD_ADMIN" className="mt-4 grid items-end gap-3 md:grid-cols-3" onSubmit={submit}>
            {username}{password("password", l.initial, true)}
            <Button type="submit" disabled={pending} className={control}>{l.ADD_ADMIN}</Button>
            <p className={small + " md:col-span-3"}>{l.passwordRule}</p>
          </form>
        </details>}
        {filter.view !== "dashboard" && <section className={panel + " flex min-w-0 flex-1 flex-col divide-y"} aria-busy={pending}>
          <form key={filter.view + filter.query} name="search" onSubmit={submit} className="flex flex-wrap items-center gap-2 p-3 sm:px-5 sm:py-4">
            <Input type="search" name="query" defaultValue={filter.query} autoComplete="off" maxLength={254} aria-label={l.search}
              className="h-10 min-w-0 flex-1 sm:max-w-md" placeholder={placeholders[filter.view] ?? l.placeholder} />
            <Button type="submit" className="h-10" aria-label={l.search} disabled={pending}><Search aria-hidden /><span className="hidden sm:inline">{l.search}</span></Button>
            <Button type="button" variant="outline" className="ml-auto h-10" aria-label={l.refresh} disabled={pending} onClick={refresh}>
              <RefreshCw aria-hidden className={pending ? "motion-safe:animate-spin" : ""} />
            </Button>
          </form>
          {data?.rows.length === 0 && <p className="grid flex-1 place-items-center p-8 text-sm text-muted-foreground">{l.empty}</p>}
          {data?.rows.map((item, i) => {
            if (item.kind === "plan" || item.kind === "effect") return <CatalogRow key={i} item={item} />;
            if (item.kind === "admin") return <div className={rowClass} key={item.id}>
              <div className="min-w-0 flex-1 basis-52"><strong className="break-all">{item.username}</strong><p className={small}>{item.id}</p></div>
              <span>{item.superAdmin ? l.root : l.staff}</span>
              <span>{item.disabled ? l.disabled : item.mustChange ? l.pending : l.active}</span>
              {!item.superAdmin && actionButton(item.disabled ? "ENABLE_ADMIN" : "DISABLE_ADMIN", item.id)}
            </div>;
            if (item.kind === "audit") return <div key={item.id} className={rowClass}>
              <div className="min-w-0 flex-1 basis-60"><strong>{l[item.action]}</strong>
                <p className={small}>{l.actor} · {item.actorId}</p><p className={small}>{l.target} · {item.reference}</p>
              </div>
              {item.expiresAt && <span>{l.expires} · {date(item.expiresAt)}</span>}
              <time>{date(item.createdAt)}</time>
            </div>;
            if (item.kind === "grant" || item.kind === "usage") return <div className={rowClass} key={i}>
              <div className="min-w-0 flex-1 basis-52">
                <strong>{item.kind === "grant" ? l[item.source] + " #" + item.id : item.pro ? "SEO Pro #" + item.grantId : "免费版"}</strong>
                <p className={small}>{item.reference}</p>
              </div>
              {item.kind === "grant" && <span>{item.revokedAt ? l.revoked : new Date(item.expiresAt) <= new Date() ? l.ended : l.active} · {l.expires} {date(item.expiresAt)}</span>}
              <time>{date(item.createdAt)}</time>
            </div>;
            const grant = item.grants[0];
            return <details key={item.reference} className="group">
              <summary className={rowClass + " cursor-pointer list-none hover:bg-muted/50"}>
                <div className="min-w-0 flex-1 basis-60">
                  <strong className="break-all">{item.user?.email ?? l.guest}</strong>
                  <p className={small}>{item.reference}</p>
                </div>
                <span>{l.balance} · {Math.max(0, trialLimit - item.used)} / {trialLimit}</span>
                <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-bold text-primary">{grant ? "SEO Pro" : "免费版"}</span>
                <span className="inline-flex items-center gap-1 text-primary">{root ? l.manage : l.details}<ChevronDown aria-hidden size={16} className="group-open:rotate-180" /></span>
              </summary>
              <div className="grid gap-4 bg-muted/30 p-4 text-sm sm:px-6">
                {item.user && <p className="break-all">{l.joined} · {date(item.user.createdAt)} · {l.sessions} {item.user._count.sessions} · ID {item.user.id}</p>}
                {item.expiresAt && <p>{l.guest} · {l.expires} {date(item.expiresAt)}</p>}
                {grant && <p>SEO Pro · {l.expires} {date(grant.expiresAt)}</p>}
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" variant="outline" disabled={pending} onClick={() => go("usage", item.reference)}>{l.usage}</Button>
                  <Button size="sm" variant="outline" disabled={pending} onClick={() => go("grants", item.reference)}>{l.grants}</Button>
                  {root && grant && actionButton("REVOKE", item.reference, grant.id)}
                  {root && !!item.user?._count.sessions && actionButton("SIGN_OUT", item.reference)}
                </div>
                {root && <form className="flex flex-wrap items-end gap-2" name="GRANT" onSubmit={submit}>
                  <input type="hidden" name="reference" value={item.reference} />
                  <input type="hidden" name="grantId" value={grant?.id ?? ""} />
                  <label className="grid min-w-0 gap-1">{l.GRANT}
                    <Input type="datetime-local" name="expiresAt" required className="h-10" />
                  </label>
                  <Button type="submit" disabled={pending}>{l.save}</Button>
                </form>}
              </div>
            </details>;
          })}
          <div className="mt-auto flex items-center justify-between gap-2 border-t p-4 text-sm">
            <Button variant="outline" disabled={pending || !filter.page} onClick={() => go(filter.view, filter.query, filter.page - 1)}>{l.prev}</Button>
            {filter.page + 1}
            <Button variant="outline" disabled={pending || !data?.more} onClick={() => go(filter.view, filter.query, filter.page + 1)}>{l.more}</Button>
          </div>
        </section>}
      </main>
    </div>
  );
}
