import { PageHeader } from "@/components/shared/page-header";
import { SiteShell } from "@/components/shared/site-shell";
import { ToolPageIntro } from "@/components/shared/tool-page-intro";
import { EmojiFaviconGeneratorTool } from "@/features/emoji-favicon-generator/components/emoji-favicon-generator-tool";
import type { Locale } from "@/config/site";
import { localizePath } from "@/i18n/navigation";
import type { Messages } from "@/lib/i18n";

export function EmojiFaviconGeneratorPage({ locale, messages }: { locale: Locale; messages: Messages }) {
  return (
    <SiteShell locale={locale} messages={messages} pathname={localizePath(locale, "/tools/emoji-favicon-generator")}>
      <div className="flex flex-col gap-8">
        <PageHeader
          eyebrow={messages.tools.emojiFaviconGenerator.title}
          title={messages.emojiFaviconGenerator.title}
          description={messages.emojiFaviconGenerator.intro}
        />
        <ToolPageIntro
          locale={locale}
          pathname="/tools/emoji-favicon-generator"
          title={messages.emojiFaviconGenerator.title}
          intro={messages.emojiFaviconGenerator.intro}
          howTo={messages.emojiFaviconGenerator.howTo}
          howToLabel={messages.tools.howToTitle}
          supportLabels={messages.support}
          geoLabels={messages.tools.geo}
        />
        <EmojiFaviconGeneratorTool locale={locale} labels={messages.emojiFaviconGenerator} />
      </div>
    </SiteShell>
  );
}
