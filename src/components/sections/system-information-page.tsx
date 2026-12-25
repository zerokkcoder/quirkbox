import { PageHeader } from "@/components/shared/page-header";
import { SiteShell } from "@/components/shared/site-shell";
import { ToolPageIntro } from "@/components/shared/tool-page-intro";
import { SystemInformationTool } from "@/features/system-information/components/system-information-tool";
import type { Locale } from "@/config/site";
import { localizePath } from "@/i18n/navigation";
import type { Messages } from "@/lib/i18n";

export function SystemInformationPage({ locale, messages }: { locale: Locale; messages: Messages }) {
  return (
    <SiteShell locale={locale} messages={messages} pathname={localizePath(locale, "/tools/system-information")}>
      <div className="flex flex-col gap-8">
        <PageHeader
          eyebrow={messages.tools.systemInformation.title}
          title={messages.systemInformation.title}
          description={messages.systemInformation.intro}
        />
        <ToolPageIntro
          locale={locale}
          pathname="/tools/system-information"
          title={messages.systemInformation.title}
          intro={messages.systemInformation.intro}
          howTo={messages.systemInformation.howTo}
          howToLabel={messages.tools.howToTitle}
          supportLabels={messages.support}
          geoLabels={messages.tools.geo}
        />
        <SystemInformationTool labels={messages.systemInformation} />
      </div>
    </SiteShell>
  );
}
