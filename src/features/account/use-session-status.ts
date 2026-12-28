"use client";

import type { PurchaseKind } from "@/features/billing/checkout";
import { createContext, useLayoutEffect, useRef, useState } from "react";
import { clearAccountHistory, sessionChannel } from "./session-sync";

type PricingState = Partial<Record<string, PurchaseKind>> | "guest" | null;
export const PricingContext = createContext<PricingState>(null);

export function useSessionStatus(pathname: string, accountEmail?: string) {
  const pricing = pathname.endsWith("/pricing");
  const [purchases, setPurchases] = useState<PricingState>(null);
  const main = useRef<HTMLElement>(null);
  const previous = useRef<{ email: string | null; reference?: string } | undefined>(undefined);
  const [signedIn, setSignedIn] = useState(Boolean(accountEmail));
  const [loginEnabled, setLoginEnabled] = useState(true);
  const [unavailable, setUnavailable] = useState(false);
  const sensitive = Boolean(accountEmail) || pathname.endsWith("/tools/seo-scan") || pathname.endsWith("/login");

  useLayoutEffect(() => {
    const content = main.current!;
    // Order numbers and pagination belong to the previous account.
    const afterSwitch = accountEmail ? pathname.split("?")[0].replace(/\/checkout\/result$/, "/dashboard/orders") : pathname;
    const channel = sessionChannel();
    let request: AbortController | undefined;

    function conceal() {
      if (pricing) setPurchases(null);
      if (sensitive) content.style.visibility = "hidden";
    }

    async function check() {
      request?.abort();
      const controller = new AbortController();
      request = controller;
      const timeout = setTimeout(() => controller.abort(), 10000);
      try {
        const response = await fetch(pricing ? "/api/me?plans=1" : "/api/me", {
          cache: "no-store", signal: controller.signal,
        });
        if (!response.ok) throw Error();
        const { user, loginEnabled } = await response.json();
        if (controller.signal.aborted) return;
        const email = user?.email ?? null;
        const reference = user?.access?.reference;
        const old = previous.current;
        if (old?.reference && old.reference !== reference) clearAccountHistory(old.reference);
        if ((accountEmail && accountEmail !== email) ||
            (sensitive && old && (old.email !== email || old.reference !== reference))) {
          conceal();
          location.replace(afterSwitch);
          return;
        }
        previous.current = { email, reference };
        if (pricing) setPurchases(user ? user.plans ?? {} : loginEnabled === false ? {} : "guest");
        setSignedIn(Boolean(user));
        setLoginEnabled(loginEnabled !== false);
        setUnavailable(false);
        content.style.visibility = "";
      } catch {
        if (request !== controller) return;
        if (pricing) setPurchases(null);
        if (accountEmail || (sensitive && previous.current?.email)) {
          conceal();
          setUnavailable(true);
        } else content.style.visibility = "";
      } finally {
        clearTimeout(timeout);
      }
    }

    function onVisibility() {
      if (document.hidden) {
        request?.abort();
        request = undefined;
        conceal();
      } else void check();
    }
    function onRestore(event: PageTransitionEvent) {
      if (event.persisted) void check();
    }
    function onChange() {
      conceal();
      if (sensitive && !previous.current) return location.replace(afterSwitch);
      void check();
    }

    if (accountEmail) conceal();
    void check();
    channel?.addEventListener("message", onChange);
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pageshow", onRestore);
    window.addEventListener("pagehide", conceal);
    return () => {
      request?.abort();
      request = undefined;
      conceal();
      channel?.removeEventListener("message", onChange);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pageshow", onRestore);
      window.removeEventListener("pagehide", conceal);
    };
  }, [accountEmail, pathname, pricing, sensitive]);

  return { main, signedIn, loginEnabled, unavailable, purchases };
}
