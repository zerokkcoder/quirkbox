import type { Locale } from "@/config/site";
import { localizePath } from "@/i18n/navigation";
import { SiteShell } from "@/components/shared/site-shell";
import type { Messages } from "@/lib/i18n";
import { ToolsDirectory } from "@/components/sections/tools-directory";

export function HomePage({ locale, messages }: { locale: Locale; messages: Messages }) {
  return (
    <SiteShell locale={locale} messages={messages} pathname={localizePath(locale, "/")} flush>
      <ToolsDirectory
        locale={locale}
        messages={messages}
        intro={
          <header className="flex max-w-2xl flex-col gap-3">
            <h1 className="font-heading text-3xl font-semibold tracking-tight sm:text-4xl">{messages.home.title}</h1>
            <p className="text-sm leading-7 text-muted-foreground">{messages.home.description}</p>
          </header>
        }
      />
    </SiteShell>
  );
}
