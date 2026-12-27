"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowUpRight, Play, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Locale } from "@/config/site";
import type { Messages } from "@/lib/i18n";
import { localizePath } from "@/i18n/navigation";
import { effects, type Effect } from "./catalog";
import { PreviewButton } from "./preview-button";

export function Gallery({ locale, labels: l }: { locale: Locale; labels: Messages["effects"] }) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<"all" | Effect["category"]>("all");
  const [free, setFree] = useState(false);
  const items = effects.filter(item => (!free || item.tier === "free") &&
    (category === "all" || item.category === category) &&
    [item.slug, item.name.en, item.name.zh, l[item.category], l.descriptions[item.slug]]
      .some(text => text.toLowerCase().includes(query.trim().toLowerCase())));
  return <>
    <div className="mb-6 flex flex-wrap items-center gap-3">
      <div className="relative w-full sm:w-64">
        <Search aria-hidden className="absolute top-3 left-3 size-4 text-muted-foreground" />
        <Input type="search" aria-label={l.search} placeholder={l.search} value={query} onChange={e => setQuery(e.target.value)}
          className="h-10 rounded-xl bg-card pl-9" />
      </div>
      <div className="flex flex-wrap gap-1">
        {(["all", "nature", "celebration", "interactive"] as const).map(key =>
          <Button key={key} className="h-9 rounded-full" variant={category === key ? "default" : "ghost"}
            aria-pressed={category === key} onClick={() => setCategory(key)}>{l[key]}</Button>)}
      </div>
      <label className="flex cursor-pointer items-center gap-2 text-sm font-medium sm:ml-auto">
        <input className="size-4 accent-primary" type="checkbox" checked={free} onChange={e => setFree(e.target.checked)} />
        {l.freeOnly}
      </label>
    </div>
    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {items.map(item => {
        const href = localizePath(locale, "/effects/" + item.slug);
        return <article key={item.slug} className="group flex min-w-0 flex-col overflow-hidden rounded-3xl border bg-card shadow-sm transition-shadow hover:shadow-md">
          <Link href={href} className="relative block aspect-[2] overflow-hidden" aria-label={item.name[locale]}>
            <Image src={`/data/scenes/${item.slug}-preview.webp`} alt="" unoptimized width={800} height={400}
              className="size-full object-cover motion-safe:transition-transform motion-safe:duration-500 motion-safe:group-hover:scale-105" />
            <span className="absolute top-3 right-3 rounded-full border border-white/25 bg-slate-950/60 px-3 py-1 text-xs font-semibold text-white">{item.tier === "pro" ? "Pro" : l.free}</span>
          </Link>
          <div className="flex grow flex-col gap-3 p-5">
            <h2 className="text-lg font-bold"><Link href={href}>{item.name[locale]}</Link></h2>
            <p className="grow text-sm leading-6 text-muted-foreground">{l.descriptions[item.slug]}</p>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <Link href={href} className="flex items-center gap-1 text-sm font-semibold text-primary hover:underline">{l.edit}<ArrowUpRight size={16} /></Link>
              <PreviewButton item={item} locale={locale}><Play />{l.preview}</PreviewButton>
            </div>
          </div>
        </article>;
      })}
    </div>
    {!items.length && <div className="py-14 text-center">
      <p role="status" className="mb-4 text-muted-foreground">{l.empty}</p>
      <Button variant="outline" onClick={() => { setCategory("all"); setFree(false); setQuery(""); }}>{l.clear}</Button>
    </div>}
  </>;
}
