import type { Locale } from "@/config/site";
import { localizePath } from "@/i18n/navigation";
import { SiteShell } from "@/components/shared/site-shell";
import type { Messages } from "@/lib/i18n";
import { ToolsDirectory } from "@/components/sections/tools-directory";

export function HomePage({ locale, messages }: { locale: Locale; messages: Messages }) {
  return (
    <SiteShell locale={locale} messages={messages} pathname={localizePath(locale, "/")} flush>
      <ToolsDirectory locale={locale} messages={messages} heading={messages.home} showEffects />
    </SiteShell>
  );
}
