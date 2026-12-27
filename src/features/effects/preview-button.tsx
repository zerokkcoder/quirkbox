"use client";

import dynamic from "next/dynamic";
import { useState, type ReactNode } from "react";
import type { Locale } from "@/config/site";
import type { effects } from "./catalog";
import { Button } from "@/components/ui/button";

export const Preview = dynamic(() => import("./effect-preview"), {
  ssr: false,
  loading: () => <span role="status" className="block size-5 animate-spin rounded-full border-2 border-primary border-t-transparent" />,
});

export function PreviewButton({ item, locale, children }: {
  item: typeof effects[number];
  locale: Locale;
  children?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return <>
    {children ? <Button aria-haspopup="dialog" className="h-10" onClick={() => setOpen(true)}>{children}</Button> :
      <button className="group relative flex aspect-[2.15] cursor-pointer items-end overflow-hidden rounded-2xl bg-cover bg-center text-white shadow-sm outline-offset-4"
        style={{ backgroundColor: item.preview, backgroundImage: `url(/data/scenes/${item.slug}-preview.webp)` }}
        aria-haspopup="dialog" onClick={() => setOpen(true)}>
        <span className="flex w-full items-center gap-2 bg-linear-to-t from-slate-950/95 via-slate-950/60 to-transparent px-4 pt-10 pb-4 text-left">
          <span className="mr-auto font-semibold">{item.name[locale]}</span>
          <span className="rounded-md border border-white/25 bg-black/30 px-2 py-1 text-xs font-medium">{item.tier === "pro" ? "Pro" : locale === "zh" ? "免费" : "Free"}</span>
          <span aria-hidden className="grid size-8 place-items-center rounded-full bg-white/20 text-xs group-hover:bg-white group-hover:text-slate-900">▶</span>
        </span>
      </button>}
    {open && <Preview item={item} locale={locale} close={() => setOpen(false)} />}
  </>;
}
