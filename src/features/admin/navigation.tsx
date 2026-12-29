import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Globe, BadgeCheck, ReceiptText, BarChart3, Boxes, Sparkles, ChartNoAxesCombined, ChevronRight, ClipboardList, KeyRound, LayoutDashboard, LogOut, Menu, MessageSquareText, PanelLeftClose, PanelLeftOpen, ShieldCheck, UserRound, Users, X } from "lucide-react";
import { BrandMark } from "@/components/shared/brand-mark";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { Button } from "@/components/ui/button";
import { timeZoneLabel } from "./time";
import l from "./labels.json";
import type { View } from "./records";

export const theme = <ThemeToggle labels={{ label: "主题", light: "浅色", dark: "深色", system: "跟随系统" }} />;

export const brand = <Link href="/zh" aria-label="星舵工坊" className="inline-flex items-center gap-3 font-semibold">
  <span className="grid size-9 place-items-center rounded-xl bg-blue-600 text-white"><BrandMark size={24} /></span>
  <span className="group-data-[compact=true]/rail:hidden">星舵工坊</span>
</Link>;

const groups = [
  { title: "", views: ["dashboard"] },
  { title: "用户与权益", views: ["users", "guests", "grants", "usage", "visits", "feedback"] },
  { title: "商品目录", views: ["effects", "plans"] },
  { title: "系统管理", views: ["audit", "orders", "sites", "admins"] },
] as const;
const icons = { sites: Globe, dashboard: LayoutDashboard, orders: ReceiptText, effects: Sparkles, plans: Boxes, users: Users, guests: UserRound, grants: BadgeCheck, usage: ChartNoAxesCombined, visits: BarChart3, feedback: MessageSquareText, audit: ClipboardList, admins: ShieldCheck };

export function Navigation({ username, root, active, pending, select, change, logout }: {
  username: string;
  root: boolean;
  active: View;
  pending: boolean;
  select: (view: View) => void;
  change: () => void;
  logout: () => void;
}) {
  const [compact, setCompact] = useState(false);
  const toggleLabel = compact ? "展开侧栏" : "收起侧栏";
  const drawer = useRef<HTMLDialogElement>(null);
  const close = () => drawer.current?.close();

  useEffect(() => {
    const desktop = matchMedia("(min-width: 48rem)");
    desktop.addEventListener("change", close);
    return () => desktop.removeEventListener("change", close);
  }, []);

  const menu = (
    <div className="scrollbar-hidden flex h-full flex-col overflow-y-auto bg-linear-to-b from-[#16294b] to-[#0b162d] text-slate-100">
      <div className="flex min-h-18 items-center justify-between border-b border-white/10 px-5">
        {brand}
        <button className="grid size-10 place-items-center md:hidden" onClick={close} aria-label="关闭菜单"><X size={20} /></button>
      </div>
      <nav aria-label="后台菜单" className="flex-1 space-y-5 px-3 py-4 group-data-[compact=true]/rail:space-y-3">
        {groups.filter(group => root || group.views[0] !== "audit").map(group => <div key={group.title} className="grid gap-1">
          {group.title && <p className="mb-2 px-3 text-xs tracking-wider text-slate-400 group-data-[compact=true]/rail:hidden">{group.title}</p>}
          {group.views.map(view => {
            const Icon = icons[view];
            return <button key={view} title={l[view]} aria-label={l[view]} aria-current={active === view ? "page" : undefined} disabled={pending}
              onClick={() => { close(); select(view); }}
              className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl px-3 group-data-[compact=true]/rail:justify-center text-sm font-medium text-slate-200 transition-colors hover:bg-white/10 focus-visible:outline-2 disabled:cursor-wait aria-[current=page]:bg-blue-600 aria-[current=page]:text-white">
              <Icon aria-hidden className="shrink-0" size={18} /><span className="group-data-[compact=true]/rail:hidden">{l[view]}</span>
            </button>;
          })}
        </div>)}
      </nav>
      <div className={process.env.NODE_ENV === "development" ? "border-t border-white/10 p-4 pb-14" : "border-t border-white/10 p-4"}>
        <div className="mb-3 flex items-center gap-3 px-1" title={username}>
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-blue-400/20 font-semibold text-blue-100">{username[0].toUpperCase()}</span>
          <div className="min-w-0 group-data-[compact=true]/rail:hidden"><p className="truncate text-sm font-semibold" title={username}>{username}</p>
            <p className="mt-0.5 text-xs text-slate-400">{root ? l.root : l.staff}</p>
          </div>
        </div>
        <div className="flex gap-1 group-data-[compact=true]/rail:flex-col">
          <button className="flex min-h-10 flex-1 cursor-pointer items-center justify-center gap-1 rounded-lg text-xs hover:bg-white/10" disabled={pending}
            title={l.change} aria-label={l.change} onClick={() => { close(); change(); }}><KeyRound aria-hidden size={16} /><span className="group-data-[compact=true]/rail:hidden">{l.change}</span></button>
          <button className="flex min-h-10 flex-1 cursor-pointer items-center justify-center gap-1 rounded-lg text-xs hover:bg-white/10" disabled={pending}
            title={l.logout} aria-label={l.logout} onClick={() => { close(); logout(); }}><LogOut aria-hidden size={16} /><span className="group-data-[compact=true]/rail:hidden">{l.logout}</span></button>
        </div>
      </div>
    </div>
  );

  return <>
    <aside id="admin-sidebar" data-compact={compact} className="group/rail row-span-2 hidden min-h-0 w-54 overflow-hidden md:block xl:w-60 data-[compact=true]:w-19 motion-safe:transition-[width]">{menu}</aside>
    <dialog ref={drawer} aria-label="后台菜单" className="m-0 h-dvh max-h-none w-64 max-w-[90vw] backdrop:bg-slate-950/50"
      onClick={event => { if (event.target === event.currentTarget) close(); }}>{menu}</dialog>
    <header className="flex min-w-0 items-center gap-2 border-b bg-card px-3 sm:px-6 lg:px-8">
      <Button size="icon" variant="ghost" className="size-10 md:hidden" aria-label="打开菜单" aria-haspopup="dialog"
        onClick={() => drawer.current?.showModal()}><Menu /></Button>
      <Button size="icon" variant="ghost" className="hidden size-10 md:inline-flex" aria-label={toggleLabel} title={toggleLabel}
        aria-controls="admin-sidebar" aria-expanded={!compact} onClick={() => setCompact(value => !value)}>
        {compact ? <PanelLeftOpen /> : <PanelLeftClose />}
      </Button>
      <span className="hidden items-center gap-2 text-sm text-muted-foreground sm:flex">{l.title}<ChevronRight aria-hidden size={15} /></span>
      <h1 className="mr-auto text-lg font-semibold">{l[active]}</h1>
      <span className="mr-2 hidden text-xs text-muted-foreground sm:block" title="列表和表单使用浏览器所在时区">{timeZoneLabel()}</span>
      {theme}
    </header>
  </>;
}
