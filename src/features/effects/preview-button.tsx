"use client";

import dynamic from "next/dynamic";
import { useState, type ReactNode } from "react";
import type { Locale } from "@/config/site";
import type { effects } from "./catalog";
import { Button } from "@/components/ui/button";

export const Preview = dynamic(() => import("./effect-preview"), {
  ssr: false,
  loading: () => <div role="status" aria-busy="true" className="h-[clamp(16rem,50dvh,34rem)] rounded-3xl bg-muted motion-safe:animate-pulse" />,
});

export function PreviewButton({ item, locale, children }: {
  item: typeof effects[number];
  locale: Locale;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return <>
    <Button aria-haspopup="dialog" className="h-10" onClick={() => setOpen(true)}>{children}</Button>
    {open && <Preview item={item} locale={locale} close={() => setOpen(false)} />}
  </>;
}
