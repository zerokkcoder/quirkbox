import { Activity, ArrowUpRight, BadgeCheck, Monitor, RefreshCw, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import l from "./labels.json";
import type { overview, View } from "./records";

const metrics = [
  { key: "users", icon: Users, tone: "bg-primary/10 text-primary", note: "全部已注册的前台账号", view: "users" },
  { key: "sessions", icon: Monitor, tone: "bg-teal-500/10 text-teal-700 dark:text-teal-300", note: "未过期的会员登录会话，同一用户可有多个会话", view: "users" },
  { key: "pro", icon: BadgeCheck, tone: "bg-amber-500/10 text-amber-700 dark:text-amber-300", note: "拥有有效 SEO Pro 授权的注册用户", view: "grants" },
  { key: "scans", icon: Activity, tone: "bg-violet-500/10 text-violet-700 dark:text-violet-300", note: "游客和会员成功完成的联网扫描", view: "usage" },
] as const;

export function Dashboard({ summary, pending, refresh, select }: {
  summary?: { stats: Awaited<ReturnType<typeof overview>>; updatedAt: number };
  pending: boolean;
  refresh: () => void;
  select: (view: View) => void;
}) {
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
    </section>
  );
}
