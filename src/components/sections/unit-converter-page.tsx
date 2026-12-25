import { PageHeader } from "@/components/shared/page-header";
import { SiteShell } from "@/components/shared/site-shell";
import { ToolPageIntro } from "@/components/shared/tool-page-intro";
import { UnitConverterTool } from "@/features/unit-converter/components/unit-converter-tool";
import type { Locale } from "@/config/site";
import { localizePath } from "@/i18n/navigation";
import type { Messages } from "@/lib/i18n";

export function UnitConverterPage({ locale, messages }: { locale: Locale; messages: Messages }) {
  return (
    <SiteShell locale={locale} messages={messages} pathname={localizePath(locale, "/tools/unit-converter")}>
      <div className="flex flex-col gap-8">
        <PageHeader
          eyebrow={messages.tools.unitConverter.title}
          title={messages.unitConverter.title}
          description={messages.unitConverter.intro}
        />
        <ToolPageIntro
          locale={locale}
          pathname="/tools/unit-converter"
          title={messages.unitConverter.title}
          intro={messages.unitConverter.intro}
          howTo={messages.unitConverter.howTo}
          howToLabel={messages.tools.howToTitle}
          supportLabels={messages.support}
          geoLabels={messages.tools.geo}
        />
        <UnitConverterTool
          locale={locale}
          labels={messages.unitConverter}
          shareLabels={messages.share}
        />
      </div>
    </SiteShell>
  );
}
