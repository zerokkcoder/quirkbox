import { SiteShell } from "@/components/shared/site-shell";
import type { Locale } from "@/config/site";
import { localizePath } from "@/i18n/navigation";
import type { Messages } from "@/lib/i18n";

export function HomePage({ locale, messages }: { locale: Locale; messages: Messages }) {
  return (
    <SiteShell locale={locale} messages={messages} pathname={localizePath(locale, "/")}>
      <div className="flex min-h-[60vh] items-center justify-center">
        <h1 className="text-sm font-medium text-muted-foreground">{messages.home.rebuilding}</h1>
      </div>
    </SiteShell>
  );
}
