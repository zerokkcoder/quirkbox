"use client";

import { useEffect, useState } from "react";
import { GlobeIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export function SiteFavicon({ url, className = "size-4" }: { url: string; className?: string }) {
  const [icon, setIcon] = useState<{ url: string; src: string } | null>(null);
  const src = icon?.url === url ? icon.src : null;

  useEffect(() => {
    let objectUrl: string | null = null;
    let cancelled = false;
    fetch(`/api/nav/favicon?url=${encodeURIComponent(url)}`, { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok || response.status === 204) return;
        const blob = await response.blob();
        if (cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        setIcon({ url, src: objectUrl });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [url]);

  return (
    <span className={cn("relative inline-flex shrink-0", className)}>
      <GlobeIcon
        aria-hidden
        className={cn(
          "absolute inset-0 size-full text-muted-foreground transition-opacity duration-150",
          src && "opacity-0"
        )}
      />
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element -- blob URL from local favicon proxy
        <img
          src={src}
          alt=""
          width={16}
          height={16}
          className="relative size-full rounded-sm object-contain"
        />
      ) : null}
    </span>
  );
}
