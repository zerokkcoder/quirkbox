"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { PricingContext } from "@/features/account/use-session-status";
import { localizePath } from "@/i18n/navigation";
import type { Messages } from "@/lib/i18n";
import { useContext, useState } from "react";
import type { Locale } from "@/config/site";
import { Button, buttonVariants } from "@/components/ui/button";

export function PricingLink({ name, locale, selling, labels, buy }: {
  name: "Pro" | "Business"; locale: Locale; selling: boolean; labels: Messages["commerce"]; buy: string;
}) {
  const purchases = useContext(PricingContext);
  const sku = name === "Pro" ? "pro-v1" : "business-v1";
  const kind = purchases && purchases !== "guest" ? purchases[sku] : null;
  if (!selling && (!kind || kind === "buy")) return null;
  if (purchases && purchases !== "guest" && !kind) return null;
  const orders = localizePath(locale, "/dashboard/orders");
  const guest = purchases === "guest";
  const label = guest ? labels.loginBuy : !kind ? labels.orders : kind === "buy" ? buy : labels[kind];
  return <Link prefetch={false} href={guest ? localizePath(locale, "/login") + "?next=" + encodeURIComponent(orders) : orders + "#" + sku}
    className={buttonVariants({ variant: kind === "owned" ? "outline" : "default",
      className: "mt-auto h-auto min-h-11 rounded-xl text-center whitespace-normal" })}>
    {label}<ArrowRight aria-hidden />
  </Link>;
}

export function CheckoutButton({ sku, locale, label, problem, confirmation, quote }: {
  sku: string; locale: Locale; label: string; problem: string; confirmation: string; quote: string;
}) {
  const [state, setState] = useState<"idle" | "busy" | "error">("idle");
  const prefix = locale === "zh" ? "/zh" : "";
  async function open() {
    if (!window.confirm(label + "\n\n" + confirmation)) return;
    setState("busy");
    try {
      const response = await fetch("/api/billing/checkout", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ sku, locale, acceptPurchase: quote }),
      });
      if (response.status === 401) return location.assign(prefix + "/login?next=" + encodeURIComponent(location.pathname));
      if (!response.ok) throw Error();
      const result = await response.json();
      location.assign(result.checkoutUrl ?? prefix + "/checkout/result?order=" + result.orderId);
    } catch {
      setState("error");
    }
  }
  return <div className="min-w-0">
    <Button className="h-auto min-h-11 w-full whitespace-normal" variant="outline" onClick={open} disabled={state === "busy"}>{label}{state === "busy" && "…"}</Button>
    {state === "error" && <p role="alert" className="mt-2 text-sm text-destructive">{problem}</p>}
  </div>;
}
