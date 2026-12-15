import { PageHeader } from "@/components/shared/page-header";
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
      <ToolsDirectory
        locale={locale}
        messages={messages}
        intro={
          <div className="flex max-w-2xl flex-col gap-4">
            <PageHeader
              eyebrow={messages.nav.tools}
              title={messages.tools.title}
              description={messages.tools.description}
            />
            <p className="text-sm leading-6 text-muted-foreground">{messages.tools.note}</p>
          </div>
        }
      />
    </SiteShell>
  );
}
