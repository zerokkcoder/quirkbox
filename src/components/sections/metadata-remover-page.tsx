import { PageHeader } from "@/components/shared/page-header";
import { SiteShell } from "@/components/shared/site-shell";
import { ToolPageIntro } from "@/components/shared/tool-page-intro";
import type { Locale } from "@/config/site";
import { MetadataRemoverTool } from "@/features/metadata-remover/components/metadata-remover-tool";
import type { MetadataMode } from "@/features/metadata-remover/lib/engine";
import { localizePath } from "@/i18n/navigation";
import type { Messages } from "@/lib/i18n";

type PageKey = "metadataCleaner" | "aiLabelRemover" | "locationRemover";

export function MetadataRemoverPage({
  locale,
  messages,
  pageKey,
  slug,
  initialMode,
}: {
  locale: Locale;
  messages: Messages;
  pageKey: PageKey;
  slug: string;
  initialMode: MetadataMode;
}) {
  const page = messages[pageKey];
  return (
    <SiteShell locale={locale} messages={messages} pathname={localizePath(locale, "/tools/" + slug)}>
      <div className="flex flex-col gap-8">
        <PageHeader eyebrow={messages.tools[pageKey].title} title={page.title} description={page.intro} />
        <ToolPageIntro
          locale={locale}
          pathname={"/tools/" + slug}
          title={page.title}
          intro={page.intro}
          howTo={page.howTo}
          howToLabel={messages.tools.howToTitle}
        />
        <MetadataRemoverTool initialMode={initialMode} labels={messages.metadataRemover} />
      </div>
    </SiteShell>
  );
}
