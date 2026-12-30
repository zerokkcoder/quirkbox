import { ArrowUpRightIcon, ImageIcon } from "lucide-react";
import type { Messages } from "@/lib/i18n";

export function WallpaperSiteLink({ labels: l }: { labels: Messages["wallpaperSite"] }) {
  return (
    <aside className="flex flex-col gap-3 rounded-2xl border bg-card p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"><ImageIcon aria-hidden className="size-5" /></span>
        <div>
          <h2 className="font-bold">{l.title}</h2>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">{l.body}</p>
        </div>
      </div>
      <a href="https://wallpaper.starrudder.cc/" target="_blank" rel="noopener noreferrer"
        className="inline-flex shrink-0 items-center justify-center gap-1 rounded-lg border bg-background px-4 py-2 text-sm font-semibold text-primary hover:border-primary/50 hover:bg-primary/5">
        {l.cta}<ArrowUpRightIcon aria-hidden className="size-4" />
      </a>
    </aside>
  );
}
