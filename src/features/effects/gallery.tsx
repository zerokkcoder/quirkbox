"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Locale } from "@/config/site";
import type { Messages } from "@/lib/i18n";
import { localizePath } from "@/i18n/navigation";
import { effects, type Effect } from "./catalog";

const tints = { snow: "#dce5f4", "cherry-blossoms": "#f9e1e4", confetti: "#f8e8d1", "star-trail": "#d5efeb", fireworks: "#e8def8", "glass-rain": "#dce8ec" };

export function EffectCard({ item, locale, labels: l }: { item: Effect; locale: Locale; labels: Messages["effects"] }) {
  return <article className="min-w-0">
    <Link href={localizePath(locale, "/effects/" + item.slug)} className="group block rounded-2xl outline-offset-4">
      <div className="relative aspect-[1.44] overflow-hidden rounded-[1.25rem]" style={{ backgroundColor: item.tier === "demo" ? item.preview + "26" : tints[item.slug] }}>
        <div className="absolute inset-x-[6%] top-[17%] bottom-0 overflow-hidden rounded-t-xl bg-white shadow-[0_5px_26px_#0f172a2b] motion-safe:transition-transform motion-safe:duration-300 motion-safe:group-hover:-translate-y-1">
          <div aria-hidden className="flex h-[10%] items-center gap-1 pl-3">
            {[0,1,2].map(i => <span key={i} className="size-1.5 rounded-full bg-slate-300" />)}
          </div>
          <Image src={`/data/scenes/${item.slug}-preview.webp`} alt="" unoptimized width={800} height={400}
            className="h-[90%] w-full object-cover" />
        </div>
      </div>
      <div className="mt-4 flex items-center justify-between gap-2 px-1">
        <h2 className="text-lg font-semibold tracking-tight group-hover:text-primary">{item.name[locale]}</h2>
        <span className="rounded-full bg-muted px-3 py-1 text-xs font-medium">{l[item.category]} · {item.tier === "demo" ? l.demoOnly : item.tier === "pro" ? "Pro" : l.free}</span>
      </div>
      <p className="mt-1 px-1 text-sm leading-6 text-muted-foreground">{l.descriptions[item.slug]}</p>
    </Link>
  </article>;
}

export function Gallery({ locale, labels: l }: { locale: Locale; labels: Messages["effects"] }) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<"all" | Effect["category"]>("all");
  const [free, setFree] = useState(false);
  const items = effects.filter(item => (!free || item.tier === "free") &&
    (category === "all" || item.category === category) &&
    [item.slug, item.name.en, item.name.zh, l[item.category], l.descriptions[item.slug]]
      .some(text => text.toLowerCase().includes(query.trim().toLowerCase())));
  return <>
    <div className="mb-7 flex flex-wrap items-center gap-3">
      <div className="relative w-full sm:w-80">
        <Search aria-hidden className="absolute top-3 left-3 size-4 text-muted-foreground" />
        <Input type="search" aria-label={l.search} placeholder={l.search} value={query} onChange={e => setQuery(e.target.value)}
          className="h-10 rounded-xl bg-card pl-9" />
      </div>
      <div className="flex max-w-full flex-wrap rounded-xl border bg-muted/70 p-1">
        {(["all", "nature", "celebration", "interactive"] as const).map(key =>
          <Button key={key} className="h-8 rounded-lg px-2 text-xs aria-pressed:bg-card aria-pressed:shadow-sm sm:px-3 sm:text-sm" variant="ghost"
            aria-pressed={category === key} onClick={() => setCategory(key)}>{l[key]}</Button>)}
      </div>
      <label className="flex cursor-pointer items-center gap-2 text-sm font-medium sm:ml-auto">
        <input className="size-4 accent-primary" type="checkbox" checked={free} onChange={e => setFree(e.target.checked)} />
        {l.freeOnly}
      </label>
      <span role="status" className="text-sm text-muted-foreground">{locale === "zh" ? `共 ${items.length} 款` : items.length + (items.length === 1 ? " effect" : " effects")}</span>
    </div>
    <div className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
      {items.map(item => <EffectCard key={item.slug} item={item} locale={locale} labels={l} />)}
    </div>
    {!items.length && <div className="py-14 text-center">
      <p role="status" className="mb-4 text-muted-foreground">{l.empty}</p>
      <Button variant="outline" onClick={() => { setCategory("all"); setFree(false); setQuery(""); }}>{l.clear}</Button>
    </div>}
  </>;
}
