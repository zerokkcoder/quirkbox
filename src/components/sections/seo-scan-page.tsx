import { PageHeader } from "@/components/shared/page-header";
import { SiteShell } from "@/components/shared/site-shell";
import { ToolPageIntro } from "@/components/shared/tool-page-intro";
import { SeoScanTool } from "@/features/seo-scan/components/seo-scan-tool";
import type { Locale } from "@/config/site";
import { localizePath } from "@/i18n/navigation";
import type { Messages } from "@/lib/i18n";

export function SeoScanPage({ locale, messages }: { locale: Locale; messages: Messages }) {
  return (
    <SiteShell locale={locale} messages={messages} pathname={localizePath(locale, "/tools/seo-scan")}>
      <div className="flex flex-col gap-8">
        <PageHeader
          eyebrow={messages.tools.seoScan.title}
          title={messages.seoScan.title}
          description={messages.seoScan.intro}
        />
        <ToolPageIntro
          locale={locale}
          pathname="/tools/seo-scan"
          title={messages.seoScan.title}
          intro={messages.seoScan.intro}
          howTo={messages.seoScan.howTo}
          howToLabel={messages.tools.howToTitle}
          supportLabels={messages.support}
          geoLabels={messages.tools.geo}
        />
        <SeoScanTool locale={locale} labels={messages.seoScan} />
      </div>
    </SiteShell>
  );
}
