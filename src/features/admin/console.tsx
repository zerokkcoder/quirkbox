"use client";

import { useLayoutEffect, useEffectEvent, useRef, useState, type FormEvent } from "react";
import { ChevronDown, Plus, RefreshCw, Search, ShieldCheck, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { price } from "../billing/money";
import { trialLimit } from "@/config/plans";
import l from "./labels.json";
import { ActionDialog, type Operation } from "./action-dialog";
import { Dashboard, type Summary } from "./dashboard";
import { CatalogRow } from "./catalog-row";
import { brand, Navigation, theme } from "./navigation";
import { adminView, differences } from "./views";
import { downloadBlob } from "@/features/image-studio/lib/output";
import type { records, View } from "./records";

type Labels = typeof l;
type Identity = { username: string; superAdmin: boolean; mustChange: boolean };
type Data = Awaited<ReturnType<typeof records>>;
type Filter = { view: View; query: string; page: number };
const initial: Filter = { view: "dashboard", query: "", page: 0 };
const panel = "rounded-2xl border bg-card shadow-xs";
const rowClass = "flex flex-wrap items-center gap-x-5 gap-y-2 p-4 text-sm sm:px-6";
const small = "text-xs leading-5 text-muted-foreground break-all";
const control = "h-11 rounded-xl";
const orderFilters = ["对账差异", "异常通知", "续费待付款", "退款处理中", "退款失败", "拒付记录", "待结案"];
const deliveryStates: Record<string, string> = { queued: "待处理", sending: "投递中", preview: "仅预览",
  sent: "已提交邮件服务器", unconfirmed: "投递结果待核实", skipped: "已跳过" };

export function AdminConsole() {
  const [identity, setIdentity] = useState<Identity | null>();
  const [summary, setSummary] = useState<Summary>();
  const [data, setData] = useState<Data>();
  const [filter, setFilter] = useState(initial);
  const [pending, setPending] = useState(true);
  const [operation, setOperation] = useState<Operation>();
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
    const timeout = setTimeout(() => controller.abort("timeout"), action === "RESEND_RECEIPT" || action === "REFUND" || action === "RECONCILE" || action.endsWith("_PLAN") ? 180000 : 20000);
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
      if (action === "list" && result.error === "denied" && next.view !== "dashboard") {
        next = initial;
        result = await post({ action: "list", ...next });
        if (controller.signal.aborted) return;
      }
      if (result.signedOut || (action === "login" && result.ok)) channel.current?.postMessage("changed");
      if (result.ok || result.error === "syncFailed" || result.error === "publishFailed") {
        setOperation(undefined);
        if (result.error) setError(result.error);
        else if (action === "EXPORT_REVIEWS") {
          downloadBlob(new Blob(["\uFEFF", result.csv], { type: "text/csv;charset=utf-8" }), "对账差异-" + result.reference + ".csv");
          setNotice("exportReady");
        }
        else if (action === "EXPORT_EVIDENCE") {
          downloadBlob(new Blob(["\uFEFF", result.evidence], { type: "text/plain;charset=utf-8" }), "申诉证据-" + result.disputeRef + ".txt");
          setNotice("evidenceReady");
        }
        else if (result.notice) setNotice(result.notice);
        else if (action === "CHECK_PLAN") setNotice("checked");
        else if (action === "PUBLISH_PLAN") setNotice("PLAN_PUBLISHED");
        else if (action !== "login") setNotice("created");
        result = await post({ action: "list", ...next });
      }
      if (controller.signal.aborted) return;
      if (result.signedOut || result.error === "expired") {
        clearTimeout(expiry.current);
        setIdentity(null);
        setSummary(undefined);
        if (location.pathname !== "/admin" || location.search) history.replaceState(null, "", "/admin");
        setData(undefined);
        setOperation(undefined);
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
        if (next !== filter) setOperation(undefined);
        setFilter(next);
        setData(result.rows ? result : undefined);
        setSummary(result.stats ? result : undefined);
        const path = result.identity.mustChange ? "/admin" : next.view === "dashboard" ? "/admin/dashboard" : "/admin?view=" + next.view;
        if (location.pathname + location.search !== path) history.replaceState(null, "", path);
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
  const refreshDashboard = useEffectEvent(() => {
    if (identity?.superAdmin && !identity.mustChange && filter.view === "dashboard" && !document.hidden && !operation && !pending) void refresh();
  });
  const restoreList = useEffectEvent(() => {
    const view = adminView(location.search);
    const next = view === filter.view ? filter : { ...initial, view };
    return run("list", next, next);
  });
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
    const poll = setInterval(refreshDashboard, 60000);
    document.addEventListener("visibilitychange", restore);
    return () => {
      clearTimeout(timer);
      clearInterval(poll);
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
      if (date.toTimeString().slice(0, 5) !== String(fields.expiresAt).split("T")[1]) return setError("invalidTime");
      fields.expiresAt = date.toISOString();
    }
    if (fields.grantId !== undefined) Object.assign(fields, { grantId: fields.grantId ? Number(fields.grantId) : null });
    void run(action, fields);
    if (!operation) form.reset();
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
  const changing = identity?.mustChange;

  if (identity === undefined) return (
    <main lang="zh" className="grid min-h-dvh place-content-center gap-4 p-4 text-center">
      {pending ? <p role="status" className="text-sm text-muted-foreground">正在验证管理员会话…</p> : <>
        {feedback}
        <Button onClick={refresh}>重试</Button>
      </>}
    </main>
  );

  if (!identity || changing) return (
    <main lang="zh" className="mesh-surface flex min-h-dvh flex-col p-4 sm:p-8">
      <div className="flex items-center justify-between">{brand}{theme}</div>
      <form key={changing ? "password" : "login"} name={changing ? "password" : "login"} onSubmit={submit}
        className={panel + " mx-auto my-auto grid w-full max-w-md gap-5 p-6 sm:p-9"}>
        <ShieldCheck aria-hidden className="size-12 rounded-2xl bg-primary/10 p-3 text-primary" />
        <h1 className="text-2xl font-bold">{changing ? l.change : l.login}</h1>
        <p className="text-sm leading-6 text-muted-foreground">{changing ? l.first + " " + l.passwordRule : l.intro}</p>
        {changing ? password("current", l.current) : username}
        {password("password", changing ? l.next : l.password, !!changing)}
        {feedback}
        <Button className={control} type="submit" disabled={pending}>{pending ? l.loading : changing ? l.save : l.enter}</Button>
        {changing && logout}
      </form>
    </main>
  );
  const root = identity.superAdmin;
  const placeholders: Partial<Record<View, string>> = {
    orders: "订单号、域名、订阅号、支付号、退款申请号、工单号、邮箱或状态", admins: l.username, audit: l.auditSearch, effects: "模板名称或标识", plans: "套餐名称或计费方式",
  };
  function go(view: View, query = "", page = 0) {
    const next = { view, query, page };
    void run("list", next, next);
  }
  function open(value: Operation) {
    setError(undefined);
    setNotice(undefined);
    setOperation(value);
  }

  function actionButton(action: "RECONCILE" | "SIGN_OUT" | "ENABLE_ADMIN" | "DISABLE_ADMIN" | "REVOKE" | "GRANT", reference: string, label: string, grantId?: number) {
    return <Button disabled={pending} size="sm" className="h-9" variant={action === "GRANT" ? "default" : "outline"}
      aria-haspopup="dialog" onClick={() => open({ action, reference, label, grantId })}>{l[action]}</Button>;
  }
  return (
    <div lang="zh" ref={area} className="grid h-dvh w-full grid-cols-[minmax(0,1fr)] grid-rows-[4rem_minmax(0,1fr)] overflow-hidden md:grid-cols-[auto_minmax(0,1fr)] md:grid-rows-[4.5rem_minmax(0,1fr)]">
      <Navigation username={identity.username} root={root} active={filter.view} pending={pending}
        select={go} change={() => open({ action: "password" })} logout={() => run("logout")} />
      <main ref={scroll} className="flex min-h-0 min-w-0 flex-col gap-4 overflow-y-auto p-3 sm:gap-5 sm:p-6 lg:p-8">
        {!operation && feedback}
        {filter.view === "dashboard" && <Dashboard summary={summary} pending={pending} refresh={refresh} select={go} />}
        {filter.view !== "dashboard" && <section className={panel + " flex min-w-0 flex-1 flex-col divide-y"} aria-busy={pending}>
          <div className="flex flex-wrap items-center gap-2 p-3 sm:px-5 sm:py-4">
            <Button variant="outline" className="h-10" aria-haspopup="dialog" disabled={pending} onClick={() => open({ action: "search" })}>
              <Search aria-hidden />{l.search}
            </Button>
            {filter.query && <Button variant="secondary" className="max-w-full" disabled={pending} onClick={() => go(filter.view)} aria-label="清除查询">
              <span className="truncate">{filter.query}</span><X aria-hidden />
            </Button>}
            {filter.view === "orders" && !filter.query && orderFilters.map(label =>
              <Button key={label} variant="outline" disabled={pending} className="h-10" onClick={() => go("orders", label)}>{label}</Button>)}
            {root && filter.view === "orders" && filter.query === "对账差异" &&
              <Button disabled={pending} className="h-10" aria-haspopup="dialog" onClick={() => open({ action: "EXPORT_REVIEWS" })}>{l.EXPORT_REVIEWS}</Button>}
            {filter.view === "plans" && root && <Button className="h-10" disabled={pending} aria-haspopup="dialog" onClick={() => open({ action: "SAVE_PLAN" })}>
              <Plus aria-hidden />新增收费套餐
            </Button>}
            {filter.view === "admins" && root && <Button className="h-10" disabled={pending} aria-haspopup="dialog" onClick={() => open({ action: "ADD_ADMIN" })}>
              <Plus aria-hidden />{l.ADD_ADMIN}
            </Button>}
            <Button type="button" variant="outline" className="ml-auto h-10" aria-label={l.refresh} disabled={pending} onClick={refresh}>
              <RefreshCw aria-hidden className={pending ? "motion-safe:animate-spin" : ""} />
            </Button>
          </div>
          {data?.rows.length === 0 && <p className="grid flex-1 place-items-center p-8 text-sm text-muted-foreground">{l.empty}</p>}
          {data?.rows.map((item, i) => {
            if (item.kind === "plan" || item.kind === "effect") return <CatalogRow key={i} item={item}
              check={root && !pending ? plan => run("CHECK_PLAN", { reference: plan.id, revision: plan.revision }) : undefined}
              publish={root && !pending && item.kind === "plan" ? plan => open({ action: "PUBLISH_PLAN", plan, billing: item.billing }) : undefined}
              edit={root && item.kind === "plan" && item.editable && !pending ? () => open({
                action: "SAVE_PLAN", plan: item.plan, name: item.fixed ? item.name : undefined,
              }) : undefined} />;
            if (item.kind === "order") return <div key={item.id} className={rowClass}>
              <div className="min-w-0 flex-1 basis-60"><strong className="break-all">{item.sku} · {item.environment === "LIVE" ? "正式" : "沙箱"}</strong>
                <p className={small}>{item.id}</p><p className={small}>{item.user?.email ?? "已注销"}</p>
                {item.subscriptionId && <p className={small}>{item.subscriptionLabel} · {item.subscriptionId}</p>}
                {item.canReconcile && item.nextCheckAt && <p className={small}>下次自动核对 · {date(item.nextCheckAt)}</p>}
                {item.preview && <details className={small}>
                  <summary className="min-h-9 cursor-pointer py-2 text-primary">
                    购买确认邮件 · {deliveryStates[item.receiptStatus!]}
                    {item.receiptAt && " · " + date(item.receiptAt)}
                  </summary>
                  <div className="rounded-xl bg-muted/60 p-3">
                    <strong>{item.preview.subject}</strong>
                    <p className="mt-2 whitespace-pre-wrap">{item.preview.text}</p>
                    {root && item.canResend && <Button className="mt-3 h-10" variant="outline" disabled={pending} aria-haspopup="dialog"
                      onClick={() => open({ action: "RESEND_RECEIPT", reference: item.id, label: item.preview!.subject,
                        requestId: crypto.randomUUID(), live: item.environment === "LIVE", previewOnly: item.previewOnly })}>{l.RESEND_RECEIPT}</Button>}
                  </div>
                </details>}
                {item.sites.map(site => <p key={site.domain} className={small}>
                  {site.domain} · {site.paused ? "已暂停" : site.connectedAt ? "已连接" : site.revision ? "待连接" : site.verifiedAt ? "域名已验证" : "域名待验证"}{site.revision > 0 && " · v" + site.revision}
                </p>)}
                {item.payments.map(p => <div key={p.paymentRequestId} className={small}>
                  {p.periodNumber && <>第 {p.periodNumber} 期 · {p.periodStart && p.periodEnd && <>{date(p.periodStart)} 至 {date(p.periodEnd)} · </>}</>}
                  {{ SUCCEEDED: "收款成功", PENDING: "待确认", FAILED: "失败", CANCELLED: "已取消" }[p.status]} · {p.providerId ?? p.paymentRequestId}
                  {p.refundedMinor > 0 && <> · 已退 {price({ currency: item.currency, amountMinor: p.refundedMinor }, "zh")}</>}
                  {p.events.some(e => e.providerStatus === "review" && !e.processedAt) && <strong className="text-destructive"> · 通知待核对</strong>}
                  {p.events.some(e => e.eventType === "reconcile.review" && !e.processedAt) &&
                    <strong className="text-destructive"> · 对账差异待核对</strong>}
                  {p.disputes.map(d => <details key={d.providerId} className="mt-2 rounded-xl border border-amber-500/40 bg-amber-500/5 p-3">
                    <summary className="cursor-pointer font-medium text-foreground">拒付 · {d.decision ? "已结案" : d.held ? "本案已暂停权益" : "待结案"} · {d.amountMinor == null ? "金额待核对" :
                      price({ currency: item.currency, amountMinor: d.amountMinor }, "zh")} · {d.respondBy ? "申诉截止 " + date(d.respondBy) : "截止时间待核对"}</summary>
                    <p className="mt-2">案件号 · {d.providerId}</p>
                    <p>渠道状态 · {d.status === "UNKNOWN" ? "待核对" : d.status}</p>
                    {d.reportedAt && <p>平台更新 · {date(d.reportedAt)}</p>}
                    {d.decision && d.decidedAt && <p className="font-medium text-foreground">人工结案 · {l[d.decision as keyof Labels]} · {date(d.decidedAt)}</p>}
                    <p>请到 Waffo 核对案件并处理申诉。本笔收款已停用退款与权益重放。</p>
                    <details className="mt-2 rounded-lg bg-card p-3">
                      <summary className="cursor-pointer font-medium text-primary">订单与交付快照 · {date(d.createdAt)}</summary>
                      <p className="mt-2 whitespace-pre-wrap">{d.evidence ?? "该案件入库时未保存快照，请核对下方账期与收款记录。"}</p>
                    </details>
                    {root && item.reviewable && <div className="mt-2 flex flex-wrap gap-2">
                      {(["EXPORT_EVIDENCE", d.held ? "RELEASE_PERIOD" : "HOLD_PERIOD", "CLOSE_DISPUTE"] as const).map(action => {
                        if (action === "EXPORT_EVIDENCE" ? !d.evidence : d.decision || (action !== "CLOSE_DISPUTE" && !p.activePayment)) return null;
                        return <Button key={action} variant="outline" disabled={pending} className="h-10" aria-haspopup="dialog"
                          onClick={() => open({ action, reference: item.id, disputeRef: d.providerId, canRevoke: p.activePayment,
                            requestId: crypto.randomUUID(), updatedAt: d.updatedAt, label: item.sku + " · 第 " + p.periodNumber + " 期 · " + d.providerId })}>
                          {l[action]}</Button>;
                      })}
                    </div>}
                  </details>)}
                  {p.periodNumber && <details className="mt-1">
                    <summary className="cursor-pointer text-primary">本期权益（{p.grants.length}）</summary>
                    {p.grants.map(g => <p key={g.resource}>{g.resource} · {g.state}</p>)}
                  </details>}
                  {p.notices.map(n => <details key={n.id} className="mt-2">
                    <summary className="cursor-pointer font-medium text-primary">订阅提醒 · {date(n.at)} · {
                      deliveryStates[n.status]
                    }</summary>
                    <strong>{n.subject}</strong>
                    <p className="whitespace-pre-wrap">{n.text}</p>
                  </details>)}
                  {p.refunds.map(r => <details key={r.refundRequestId} className="mt-1">
                    <summary className="cursor-pointer font-medium">退款 {price({ currency: item.currency, amountMinor: r.amountMinor }, "zh")} ·
                      {{ SUCCEEDED: "已完成", PENDING: "处理中，待核对", FAILED: "失败", CANCELLED: "已取消" }[r.status]}</summary>
                    <p>{date(r.createdAt)} · 操作员 {r.operatorId === "sandbox-validation" ? "沙箱验收" : r.operatorId}</p>
                    <p>申请号 {r.refundRequestId}</p>
                    {r.providerId && <p>工单号 {r.providerId}</p>}
                    <p>原因 · {r.reason}</p>
                  </details>)}
                  {p.events.length > 0 && <details className="mt-1">
                    <summary className="cursor-pointer text-primary">对账、订阅与退款记录（{p.events.length}）</summary>
                    {p.events.map(e => <p key={e.id} className="mt-1 border-l-2 pl-2">
                      {date(e.receivedAt)} · {e.eventType.startsWith("chargeback.") ?
                        (e.eventType === "chargeback.filed" ? "拒付立案" : "拒付更新") + " · " + e.providerStatus :
                        e.providerStatus === "review" ? "异常通知" :
                        e.eventType === "reconcile.review" ? (e.processedAt ? "复核通过 · " : "待复核 · ") + differences[e.providerStatus] :
                        e.eventType === "subscription.payment_succeeded" ? "订阅扣款成功" :
                        e.eventType === "subscription.past_due" ? "续费扣款失败" :
                        e.eventType === "reconcile.past_due" ? "查单确认下期扣款失败" :
                        e.eventType === "subscription.recovered" ? "平台通知订阅恢复" :
                        e.eventType === "reconcile.closed" ? (e.providerStatus === "failed" ? "首扣失败，订单已关闭" : "已关闭未付款订单") :
                        e.eventType === "reconcile.checked" ? "已核对账期" :
                        e.eventType === "reconcile.refund" ? "查单补记退款" : e.eventType === "refund.failed" ? "退款失败" : "退款成功"}
                      {e.amountMinor !== null && <> · {price({ currency: item.currency, amountMinor: e.amountMinor }, "zh")}</>}
                      {e.eventType.startsWith("reconcile.") && e.eventType !== "reconcile.refund"
                        ? <> · {e.eventId.includes(":checkout:") ? "重新结账" :
                          e.eventId.includes(":scheduler:") ? "自动对账" : e.eventId.includes(":sandbox-validation:") ? "沙箱验收" : "操作员 " + e.eventId.split(":")[1]}</>
                        : <> · {e.eventId.split(":").at(-1)}</>}
                      {root && p.activePayment && p.canReplay && e.eventType === "subscription.payment_succeeded" && e.processedAt && e.providerStatus === "succeeded" &&
                        <Button variant="outline" disabled={pending} className="mt-2 flex h-10" aria-haspopup="dialog"
                          onClick={() => open({ action: "REPLAY_GRANTS", reference: item.id, eventId: e.id, requestId: crypto.randomUUID(),
                            label: "第 " + p.periodNumber + " 期 · 事件 #" + e.id + " · " + p.providerId })}>{l.REPLAY_GRANTS}</Button>}
                    </p>)}
                  </details>}
                </div>)}
              </div>
              <span>{price(item, "zh")} · {item.statusLabel}</span><time>{date(item.createdAt)}</time>
              {root && item.canReconcile && actionButton("RECONCILE", item.id, (item.environment === "LIVE" ? "正式" : "沙箱") + " · " + item.sku + " · " + price(item, "zh"))}
              {root && item.canReconcile && item.status === "PAID" && item.payments.slice(0, 1).map(p =>
                p.status === "SUCCEEDED" && p.providerId && p.periodNumber && !p.refundedMinor && !p.disputes.length &&
                !p.refunds.some(r => r.status === "PENDING" || r.status === "SUCCEEDED") &&
                <Button key={p.paymentRequestId} variant="outline" size="sm" className="h-9 text-destructive"
                  aria-haspopup="dialog" disabled={pending} onClick={() => open({ action: "REFUND", reference: p.paymentRequestId, live: item.environment === "LIVE",
                    label: item.sku + " · 第 " + p.periodNumber + " 期 · " + p.providerId, amount: (item.amountMinor / 100).toFixed(2) })}>{l.REFUND}</Button>)}
            </div>;
            if (item.kind === "admin") return <div className={rowClass} key={item.id}>
              <div className="min-w-0 flex-1 basis-52"><strong className="break-all">{item.username}</strong><p className={small}>{item.id}</p></div>
              <span>{item.superAdmin ? l.root : l.staff}</span>
              <span>{item.disabled ? l.disabled : item.mustChange ? l.pending : l.active}</span>
              {!item.superAdmin && actionButton(item.disabled ? "ENABLE_ADMIN" : "DISABLE_ADMIN", item.id, item.username)}
            </div>;
            if (item.kind === "audit") return <div key={item.id} className={rowClass}>
              <div className="min-w-0 flex-1 basis-60"><strong>{l[item.action]}{item.revision && " · 版本 " + item.revision}</strong>
                <p className={small}>{l.actor} · {item.actorId}</p><p className={small}>{l.target} · {item.reference}</p>
                  {item.reason && <p className={small}>原因 · {item.reason}</p>}
                  {item.disputeRef && <p className={small}>案件号 · {item.disputeRef}</p>}
                  {item.result && <p className={small}>结果 · {item.action === "REPLAY_GRANTS" ? "事件 #" + item.paymentEventId + " · " +
                    (item.result === "blocked" ? "未通过核验" : "补发 " + item.result + " 项权益") :
                    item.action === "EXPORT_REVIEWS" ? "生成 " + item.result + " 条记录" : item.disputeRef ? l[item.result as keyof Labels] : deliveryStates[item.result]}</p>}
              </div>
              {item.expiresAt && <span>{l.expires} · {date(item.expiresAt)}</span>}
              <time>{date(item.createdAt)}</time>
            </div>;
            if (item.kind === "grant" || item.kind === "usage") return <div className={rowClass} key={i}>
              <div className="min-w-0 flex-1 basis-52">
                <strong>{item.kind === "grant" ? l[item.source] + " #" + item.id : item.pro ? item.grantId ? "SEO Pro #" + item.grantId : "订阅期内不限次" : "免费版"}</strong>
                <p className={small}>{item.reference}</p>
              </div>
              {item.kind === "grant" && <span>{item.revokedAt ? l.revoked : new Date(item.expiresAt) <= new Date() ? l.ended : l.active} · {l.expires} {date(item.expiresAt)}</span>}
              <time>{date(item.createdAt)}</time>
            </div>;
            const grant = item.grants[0];
            const paid = item.subscriptionUntil;
            return <details key={item.reference} className="group">
              <summary className={rowClass + " cursor-pointer list-none hover:bg-muted/50"}>
                <div className="min-w-0 flex-1 basis-60">
                  <strong className="break-all">{item.user?.email ?? l.guest}</strong>
                  <p className={small}>{item.reference}</p>
                </div>
                <span>{l.balance} · {Math.max(0, trialLimit - item.used)} / {trialLimit}</span>
                <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-bold text-primary">{paid || grant ? "SEO Pro" : "免费版"}</span>
                <span className="inline-flex items-center gap-1 text-primary">{root ? l.manage : l.details}<ChevronDown aria-hidden size={16} className="group-open:rotate-180" /></span>
              </summary>
              <div className="grid gap-4 bg-muted/30 p-4 text-sm sm:px-6">
                {item.user && <p className="break-all">{l.joined} · {date(item.user.createdAt)} · {l.sessions} {item.user._count.sessions} · ID {item.user.id}</p>}
                {item.expiresAt && <p>{l.guest} · {l.expires} {date(item.expiresAt)}</p>}
                {paid && <p>订阅期内不限次 · {l.expires} {date(paid)}</p>}
                {grant && <p>SEO Pro · {l.expires} {date(grant.expiresAt)}</p>}
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" variant="outline" disabled={pending} onClick={() => go("usage", item.reference)}>{l.usage}</Button>
                  <Button size="sm" variant="outline" disabled={pending} onClick={() => go("grants", item.reference)}>{l.grants}</Button>
                  {root && actionButton("GRANT", item.reference, item.user?.email ?? l.guest, grant?.id)}
                  {root && grant && actionButton("REVOKE", item.reference, item.user?.email ?? l.guest, grant.id)}
                  {root && !!item.user?._count.sessions && actionButton("SIGN_OUT", item.reference, item.user.email)}
                </div>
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
      {operation && <ActionDialog operation={operation} pending={pending} submit={submit}
        close={() => { setOperation(undefined); setError(undefined); }}>
        {operation.action === "search" && <label className="grid gap-2 font-medium">
          {l[filter.view]}
          <Input type="search" name="query" className={control} autoComplete="off" maxLength={254}
            defaultValue={filter.query} placeholder={placeholders[filter.view] ?? l.placeholder} />
        </label>}
        {operation.action === "ADD_ADMIN" && <>
          {username}{password("password", l.initial, true)}
          <p className={small}>{l.passwordRule}</p>
        </>}
        {operation.action === "password" && <>
          {password("current", l.current)}{password("password", l.next, true)}
          <p className={small}>{l.passwordRule} 修改后需要重新登录。</p>
        </>}
        {feedback}
      </ActionDialog>}
    </div>
  );
}
