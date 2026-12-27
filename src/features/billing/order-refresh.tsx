"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

export function OrderRefresh({ id, waiting, timeout }: { id: string; waiting: string; timeout: string }) {
  const router = useRouter();
  const [done, setDone] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    let count = 0;
    let timer = setTimeout(poll, 3000);
    async function poll() {
      try {
        const response = await fetch("/api/billing/orders/" + id, {
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(5000)]), cache: "no-store",
        });
        if (response.status === 401 || response.status === 404 ||
          (response.ok && (await response.json()).status !== "PENDING")) {
          if (!controller.signal.aborted) router.refresh();
          return;
        }
      } catch {
        // Retry transient failures within the same polling budget.
      }
      if (controller.signal.aborted) return;
      if (++count < 8) timer = setTimeout(poll, 3000);
      else setDone(true);
    }
    return () => { clearTimeout(timer); controller.abort(); };
  }, [id, router]);
  return <p role="status" className="text-sm text-muted-foreground">{done ? timeout : waiting}</p>;
}
