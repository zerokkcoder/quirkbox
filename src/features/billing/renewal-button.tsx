"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";

export function RenewalButton({ id, renew, label, confirmation, problem }: {
  id: string; renew: boolean; label: string; confirmation: string; problem: string;
}) {
  const [state, setState] = useState<"idle" | "busy" | "failed">("idle");
  const router = useRouter();
  async function change() {
    if (!window.confirm(confirmation)) return;
    setState("busy");
    try {
      const response = await fetch("/api/billing/subscriptions", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, renew }),
      });
      if (!response.ok) throw Error();
      router.refresh();
      setState("idle");
    } catch {
      setState("failed");
    }
  }
  return <div>
    <Button variant="outline" className="min-h-10" disabled={state === "busy"} onClick={change}>
      {label}{state === "busy" && "…"}
    </Button>
    {state === "failed" && <p role="alert" className="mt-2 text-sm text-destructive">{problem}</p>}
  </div>;
}
