"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRightIcon, BanIcon } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";

export function LinkRedirect({
  id,
  url,
  name,
  labels,
}: {
  id: number;
  url: string;
  name: string;
  labels: {
    redirectIn: string;
    cancelled: string;
    cancel: string;
    visit: string;
  };
}) {
  const [seconds, setSeconds] = useState(5);
  const [auto, setAuto] = useState(true);
  const recorded = useRef(false);

  const recordClick = useCallback(() => {
    if (recorded.current) return;
    recorded.current = true;
    void fetch("/api/nav/click", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
      keepalive: true,
    });
  }, [id]);

  useEffect(() => {
    if (!auto || seconds <= 0) return;
    const timer = window.setTimeout(() => setSeconds((value) => value - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [auto, seconds]);

  useEffect(() => {
    if (auto && seconds === 0) {
      recordClick();
      window.location.href = url;
    }
  }, [auto, seconds, url, recordClick]);

  return (
    <div className="overflow-hidden rounded-2xl border border-border/70 bg-card p-5 shadow-sm">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 flex-col gap-2.5">
          <p className="text-sm font-medium text-foreground">
            {auto
              ? labels.redirectIn.replace("{seconds}", String(seconds)).replace("{name}", name)
              : labels.cancelled}
          </p>
          {auto ? (
            <div className="h-1.5 w-full max-w-56 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-primary transition-[width] duration-500 ease-linear"
                style={{ width: `${(seconds / 5) * 100}%` }}
              />
            </div>
          ) : null}
        </div>
        <div className="flex shrink-0 gap-2">
          {auto ? (
            <button
              type="button"
              onClick={() => setAuto(false)}
              className={buttonVariants({ variant: "outline", size: "sm", className: "gap-1.5" })}
            >
              <BanIcon />
              {labels.cancel}
            </button>
          ) : null}
          <a
            href={url}
            onClick={recordClick}
            className={buttonVariants({ size: "sm", className: "gap-1.5" })}
          >
            {labels.visit}
            <ArrowRightIcon />
          </a>
        </div>
      </div>
    </div>
  );
}
