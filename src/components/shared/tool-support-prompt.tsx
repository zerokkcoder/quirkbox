import Link from "next/link";
import { ArrowUpRightIcon } from "lucide-react";
import type { Locale } from "@/config/site";
import { localizePath } from "@/i18n/navigation";
import type { Messages } from "@/lib/i18n";

export function ToolSupportPrompt({ locale, labels }: { locale: Locale; labels: Messages["tools"]["support"] }) {
  return (
    <aside className="mt-8 flex flex-col gap-3 rounded-2xl border border-primary/20 bg-card px-5 py-4 shadow-sm sm:flex-row sm:items-center">
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold">{labels.title}</p>
        <p className="mt-1 text-xs leading-5 text-muted-foreground">{labels.body}</p>
      </div>
      <Link
        href={localizePath(locale, "/pricing")}
        className="inline-flex shrink-0 items-center gap-1 self-start text-sm font-semibold text-primary underline-offset-4 hover:underline focus-visible:rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:self-auto"
      >
        {labels.cta}
        <ArrowUpRightIcon aria-hidden className="size-4" />
      </Link>
    </aside>
  );
}
