"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { ArrowUpRight, BadgeCheck, ChartNoAxesColumn, Globe, LayoutDashboard, PackageOpen, PanelLeftClose, PanelLeftOpen, ScanSearch, ShieldCheck, Sparkles, X } from "lucide-react";
import { localizePath } from "@/i18n/navigation";
import type { Locale } from "@/config/site";
import type { Messages } from "@/lib/i18n";
import { AccountLinkStatus } from "./account-actions";

const icons = { dashboard: LayoutDashboard, sites: Globe, effects: Sparkles, billing: ScanSearch,
  licenses: BadgeCheck, orders: PackageOpen, security: ShieldCheck };
type Item = keyof typeof icons;
const groups = [["dashboard", "sites", "effects", "billing"], ["licenses", "orders", "security"]] as const;
const toggle = "grid size-10 shrink-0 cursor-pointer place-items-center rounded-xl hover:bg-muted";

// Keep the layout for client navigations without storing an account preference.
let compact = false;

export function WorkspaceNav({ locale, tab, email, joined, labels, copy: w, busy }: {
  locale: Locale; tab: string; email: string; joined: string; labels: Record<Item, string>;
  copy: Messages["workspace"]; busy: string;
}) {
  const [collapsed, setCollapsed] = useState(compact);
  const drawer = useRef<HTMLDialogElement>(null);
  function menu(small: boolean) {
    return <nav aria-label={w.menu} className="grid min-w-0 gap-4">
      <div className="flex min-w-0 items-center gap-2 border-b pb-4">
        <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full bg-primary/10 font-bold text-primary">{email[0].toUpperCase()}</span>
        <div className={small ? "sr-only" : "min-w-0"}>
          <p className="truncate text-sm font-semibold" title={email}>{email}</p>
          <p className="mt-1 text-xs text-muted-foreground">{joined}</p>
        </div>
      </div>
      {groups.map((group, i) => <div key={i} className="grid gap-1">
        <p className={small ? "sr-only" : "px-3 pb-1 text-xs font-semibold text-muted-foreground"}>{i ? w.account : w.workspace}</p>
        {group.map(key => {
          const Icon = icons[key];
          const path = key === "effects" ? "/effects" : key === "dashboard" ? "/dashboard" : "/dashboard/" + key;
          return <Link key={key} href={localizePath(locale, path)} prefetch={false}
            title={small ? labels[key] : undefined} aria-current={tab === key ? "page" : undefined}
            onNavigate={() => drawer.current?.close()}
            className={"relative flex min-h-11 items-center gap-3 rounded-xl text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground aria-[current=page]:bg-primary/10 aria-[current=page]:font-semibold aria-[current=page]:text-primary " + (small ? "justify-center" : "px-3")}>
            <Icon aria-hidden className="size-[18px]" /><span className={small ? "sr-only" : undefined}>{labels[key]}</span>
            {key === "effects" && !small && <ArrowUpRight aria-hidden className="ml-auto size-4" />}
            <AccountLinkStatus label={busy} />
          </Link>;
        })}
        {!i && !small && <p className="flex min-h-10 flex-wrap items-center gap-2 px-3 text-sm text-muted-foreground">
          <ChartNoAxesColumn aria-hidden className="mr-1 size-[18px]" />{w.analytics}
          <span className="rounded-md bg-muted px-1.5 py-1 text-[10px]">{w.soon}</span>
        </p>}
      </div>)}
    </nav>;
  }
  return <>
    <aside className={"sticky top-20 hidden max-h-[calc(100dvh-6rem)] shrink-0 self-start overflow-y-auto rounded-2xl border bg-card p-3 lg:block " + (collapsed ? "w-[66px]" : "w-60")}>
      {menu(collapsed)}
      <div className="mt-4 border-t pt-2">
        <button className={toggle} type="button" aria-label={collapsed ? w.expand : w.collapse}
          title={collapsed ? w.expand : w.collapse} aria-expanded={!collapsed}
          onClick={() => { compact = !collapsed; setCollapsed(compact); }}>
          {collapsed ? <PanelLeftOpen className="size-5" /> : <PanelLeftClose className="size-5" />}
        </button>
      </div>
    </aside>
    <div className="flex items-center justify-between gap-3 lg:hidden">
      <button type="button" className="flex min-h-11 shrink-0 items-center gap-2 rounded-xl border bg-card px-3 text-sm font-semibold" aria-label={w.menu} aria-haspopup="dialog"
        onClick={() => drawer.current?.showModal()}><PanelLeftOpen className="size-4 text-primary" />{w.workspace}</button>
      <span className="min-w-0 truncate text-sm text-muted-foreground">{email}</span>
    </div>
    <dialog ref={drawer} aria-label={w.menu} onClick={event => {
      if (event.target === event.currentTarget) event.currentTarget.close();
    }} className="fixed inset-y-0 left-0 m-0 h-dvh max-h-dvh w-80 max-w-[90vw] bg-card text-foreground backdrop:bg-slate-950/45">
      <div className="min-h-full p-4">
        <div className="mb-4 flex items-center justify-between font-semibold">{w.workspace}
          <button type="button" className={toggle} aria-label={w.close} onClick={() => drawer.current?.close()}><X className="size-5" /></button>
        </div>
        {menu(false)}
      </div>
    </dialog>
  </>;
}
