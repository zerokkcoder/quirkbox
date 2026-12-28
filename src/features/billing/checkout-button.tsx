"use client";

import { useState } from "react";
import type { Locale } from "@/config/site";
import { Button } from "@/components/ui/button";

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
