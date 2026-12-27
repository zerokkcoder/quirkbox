import { Activity, ArrowUpRight, BadgeCheck, ChevronRight, Monitor, RefreshCw, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import l from "./labels.json";
import type { monitoring, overview, View } from "./records";

export type Summary = { stats: Awaited<ReturnType<typeof overview>>; alerts?: Awaited<ReturnType<typeof monitoring>>; updatedAt: number };

const checks = [
  ["权益缺失", "已收款，缺少本期授权或账期信息"],
  ["订单积压", "创建已满 30 分钟，仍待付款"],
  ["对账差异", "平台与本地记录仍有差异"],
  ["异常通知", "有待核对的支付通知"],
  ["近期支付失败", "近 24 小时有失败的收款记录"],
  ["近期退款失败", "近 24 小时有失败的退款记录"],
  ["续费待付款", "订阅处于逾期未付状态"],
  ["待结案", "存在未登记处理结果的拒付案件"],
] as const;
const services = [["signature", "签名缺失或无效"], ["callback", "其他支付回调失败"], ["embed", "托管脚本服务异常"]] as const;

const metrics = [
  { key: "users", icon: Users, tone: "bg-primary/10 text-primary", note: "全部已注册的前台账号", view: "users" },
  { key: "sessions", icon: Monitor, tone: "bg-teal-500/10 text-teal-700 dark:text-teal-300", note: "未过期的会员登录会话，同一用户可有多个会话", view: "users" },
  { key: "pro", icon: BadgeCheck, tone: "bg-amber-500/10 text-amber-700 dark:text-amber-300", note: "拥有有效 SEO Pro 授权的注册用户", view: "grants" },
  { key: "scans", icon: Activity, tone: "bg-violet-500/10 text-violet-700 dark:text-violet-300", note: "游客和会员成功完成的联网扫描", view: "usage" },
] as const;

export function Dashboard({ summary, pending, refresh, select }: {
  summary?: Summary;
  pending: boolean;
  refresh: () => void;
  select: (view: View, query?: string) => void;
}) {
  const alerts = summary?.alerts;
  return (
    <section className="grid gap-5" aria-busy={pending}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-xl font-bold">运营概览</h2>
          {summary && <p className="mt-1 text-xs text-muted-foreground">
            更新于 {new Date(summary.updatedAt).toLocaleString("zh-CN")}
          </p>}
        </div>
        <Button variant="outline" onClick={refresh} disabled={pending}>
          <RefreshCw aria-hidden className={pending ? "motion-safe:animate-spin" : ""} />{l.refresh}
        </Button>
      </div>
      {summary && <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map(({ key, tone, icon: Icon, note, view }) => (
          <button key={key} onClick={() => select(view)} disabled={pending}
            className="group flex min-w-0 cursor-pointer flex-col rounded-2xl border bg-card p-5 text-left shadow-xs transition-colors hover:border-primary/50 focus-visible:outline-2 focus-visible:outline-primary">
            <span className="flex w-full items-center gap-3 text-sm font-semibold">
              <Icon aria-hidden className={"size-10 rounded-xl p-2 " + tone} />{l[key]}
              <ArrowUpRight aria-hidden className="ml-auto size-4 text-muted-foreground group-hover:text-primary" />
            </span>
            <strong className="my-4 break-all text-3xl tabular-nums">{summary.stats[key].toLocaleString("zh-CN")}</strong>
            <span className="text-xs leading-5 text-muted-foreground">{note}</span>
          </button>
        ))}
      </div>}
      {alerts && <div className="grid min-w-0 items-start gap-5 xl:grid-cols-[2fr_1fr]">
        <section className="min-w-0 rounded-2xl border bg-card shadow-xs">
          <div className="p-5">
            <h3 className="font-semibold">订单预警</h3>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">含沙箱与正式订单，每项按订单去重。页面可见时每分钟更新。</p>
          </div>
          <div className="grid sm:grid-cols-2">
            {checks.map(([label, note]) => {
              const count = alerts.orders[label] ?? 0;
              return <button key={label} disabled={pending} onClick={() => select("orders", label)}
                className="flex min-w-0 cursor-pointer items-center gap-3 border-t px-5 py-4 text-left transition-colors hover:bg-muted/50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary sm:even:border-l">
                <span className="flex-1">
                  <span className="block text-sm font-medium">{label}</span>
                  <span className="mt-1 block text-xs leading-5 text-muted-foreground">{note}</span>
                </span>
                <strong className={"min-w-8 rounded-lg px-2 py-1 text-center tabular-nums " + (count
                  ? "bg-amber-500/15 text-amber-800 dark:text-amber-300" : "bg-muted text-muted-foreground")}>{count}</strong>
                <ChevronRight aria-hidden className="size-4 text-muted-foreground" />
              </button>;
            })}
          </div>
        </section>
        <section className="min-w-0 rounded-2xl border bg-card p-5 shadow-xs">
          <h3 className="font-semibold">服务异常</h3>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">自 {new Date(alerts.start).toLocaleString("zh-CN")} 起，按请求计数</p>
          <dl className="mt-3 divide-y">
            {services.map(([kind, label]) => <div key={kind} className="flex items-center justify-between gap-2 py-3 text-sm">
              <dt>{label}</dt>
              <dd className={"font-semibold tabular-nums " + (alerts.failures[kind] ? "text-destructive" : "text-muted-foreground")}>{alerts.failures[kind] ?? 0}</dd>
            </div>)}
          </dl>
          <p className="mt-2 rounded-xl bg-muted/60 p-3 text-xs leading-5 text-muted-foreground">回调失败时核对 Waffo 投递记录。托管服务返回 503 时检查服务器日志及脚本文件。</p>
        </section>
      </div>}
    </section>
  );
}
