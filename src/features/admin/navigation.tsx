import Link from "next/link";
import { useEffect, useRef } from "react";
import { BadgeCheck, Boxes, Sparkles, ChartNoAxesCombined, ChevronRight, ClipboardList, KeyRound, LayoutDashboard, LogOut, Menu, ShieldCheck, UserRound, Users, X } from "lucide-react";
import { BrandMark } from "@/components/shared/brand-mark";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { Button } from "@/components/ui/button";
import l from "./labels.json";
import type { View } from "./records";

export const theme = <ThemeToggle labels={{ label: "主题", light: "浅色", dark: "深色", system: "跟随系统" }} />;

export const brand = <Link href="/zh" className="inline-flex items-center gap-3 font-semibold">
  <span className="grid size-9 place-items-center rounded-xl bg-blue-600 text-white"><BrandMark size={24} /></span>
  星舵工坊
</Link>;

const groups = [
  { title: "", views: ["dashboard"] },
  { title: "用户与权益", views: ["users", "guests", "grants", "usage"] },
  { title: "商品目录", views: ["effects", "plans"] },
  { title: "系统管理", views: ["audit", "admins"] },
] as const;
const icons = { dashboard: LayoutDashboard, effects: Sparkles, plans: Boxes, users: Users, guests: UserRound, grants: BadgeCheck, usage: ChartNoAxesCombined, audit: ClipboardList, admins: ShieldCheck };

export function Navigation({ username, root, active, pending, select, change, logout }: {
  username: string;
  root: boolean;
  active: View;
  pending: boolean;
  select: (view: View) => void;
  change: () => void;
  logout: () => void;
}) {
  const drawer = useRef<HTMLDialogElement>(null);
  const close = () => drawer.current?.close();

  useEffect(() => {
    const desktop = matchMedia("(min-width: 48rem)");
    desktop.addEventListener("change", close);
    return () => desktop.removeEventListener("change", close);
  }, []);

  const menu = (
    <div className="flex h-full flex-col overflow-y-auto bg-linear-to-b from-[#16294b] to-[#0b162d] text-slate-100">
      <div className="flex min-h-18 items-center justify-between border-b border-white/10 px-5">
        {brand}
        <button className="grid size-10 place-items-center md:hidden" onClick={close} aria-label="关闭菜单"><X size={20} /></button>
      </div>
      <nav aria-label="后台菜单" className="flex-1 space-y-5 px-3 py-4">
        {groups.filter(group => root || group.views[0] !== "audit").map(group => <div key={group.title} className="grid gap-1">
          {group.title && <p className="mb-2 px-3 text-xs tracking-wider text-slate-400">{group.title}</p>}
          {group.views.map(view => {
            const Icon = icons[view];
            return <button key={view} aria-current={active === view ? "page" : undefined} disabled={pending}
              onClick={() => { close(); select(view); }}
              className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl px-3 text-sm font-medium text-slate-200 transition-colors hover:bg-white/10 focus-visible:outline-2 disabled:cursor-wait aria-[current=page]:bg-blue-600 aria-[current=page]:text-white">
              <Icon aria-hidden size={18} />{l[view]}
            </button>;
          })}
        </div>)}
      </nav>
      <div className={process.env.NODE_ENV === "development" ? "border-t border-white/10 p-4 pb-14" : "border-t border-white/10 p-4"}>
        <div className="mb-3 flex items-center gap-3 px-1">
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-blue-400/20 font-semibold text-blue-100">{username[0].toUpperCase()}</span>
          <div className="min-w-0"><p className="truncate text-sm font-semibold" title={username}>{username}</p>
            <p className="mt-0.5 text-xs text-slate-400">{root ? l.root : l.staff}</p>
          </div>
        </div>
        <div className="flex gap-1">
          <button className="flex min-h-10 flex-1 cursor-pointer items-center justify-center gap-1 rounded-lg text-xs hover:bg-white/10" disabled={pending}
            onClick={() => { close(); change(); }}><KeyRound aria-hidden size={15} />{l.change}</button>
          <button className="flex min-h-10 flex-1 cursor-pointer items-center justify-center gap-1 rounded-lg text-xs hover:bg-white/10" disabled={pending}
            onClick={() => { close(); logout(); }}><LogOut aria-hidden size={15} />{l.logout}</button>
        </div>
      </div>
    </div>
  );

  return <>
    <aside className="row-span-2 hidden min-h-0 md:block">{menu}</aside>
    <dialog ref={drawer} aria-label="后台菜单" className="m-0 h-dvh max-h-none w-64 max-w-[90vw] backdrop:bg-slate-950/50"
      onClick={event => { if (event.target === event.currentTarget) close(); }}>{menu}</dialog>
    <header className="flex min-w-0 items-center gap-2 border-b bg-card px-3 sm:px-6 lg:px-8">
      <Button size="icon" variant="ghost" className="size-10 md:hidden" aria-label="打开菜单" aria-haspopup="dialog"
        onClick={() => drawer.current?.showModal()}><Menu /></Button>
      <span className="hidden items-center gap-2 text-sm text-muted-foreground sm:flex">{l.title}<ChevronRight aria-hidden size={15} /></span>
      <h1 className="mr-auto text-lg font-semibold">{l[active]}</h1>
      <span className="mr-2 hidden text-xs text-muted-foreground lg:block">{l.local}</span>
      {theme}
    </header>
  </>;
}
