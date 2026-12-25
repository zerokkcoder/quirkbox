import { SiteShell } from "@/components/shared/site-shell";
import { ToolsDirectory } from "@/components/sections/tools-directory";
import type { Locale } from "@/config/site";
import { localizePath } from "@/i18n/navigation";
import type { Messages } from "@/lib/i18n";

export function ToolsPage({
  locale,
  messages,
}: {
  locale: Locale;
  messages: Messages;
}) {
  return (
    <SiteShell locale={locale} messages={messages} pathname={localizePath(locale, "/tools")} flush>
      <ToolsDirectory locale={locale} messages={messages} heading={messages.tools} />
    </SiteShell>
  );
}
