import { PageHeader } from "@/components/shared/page-header";
import { SiteShell } from "@/components/shared/site-shell";
import { ToolPageIntro } from "@/components/shared/tool-page-intro";
import { WebsiteCarbonCalculatorTool } from "@/features/website-carbon-calculator/components/website-carbon-calculator-tool";
import type { Locale } from "@/config/site";
import { localizePath } from "@/i18n/navigation";
import type { Messages } from "@/lib/i18n";

export function WebsiteCarbonCalculatorPage({ locale, messages }: { locale: Locale; messages: Messages }) {
  return (
    <SiteShell locale={locale} messages={messages} pathname={localizePath(locale, "/tools/website-carbon-calculator")}>
      <div className="flex flex-col gap-8">
        <PageHeader
          eyebrow={messages.tools.websiteCarbonCalculator.title}
          title={messages.websiteCarbonCalculator.title}
          description={messages.websiteCarbonCalculator.intro}
        />
        <ToolPageIntro
          locale={locale}
          pathname="/tools/website-carbon-calculator"
          title={messages.websiteCarbonCalculator.title}
          intro={messages.websiteCarbonCalculator.intro}
          howTo={messages.websiteCarbonCalculator.howTo}
          howToLabel={messages.tools.howToTitle}
          supportLabels={messages.support}
          geoLabels={messages.tools.geo}
        />
        <WebsiteCarbonCalculatorTool locale={locale} labels={messages.websiteCarbonCalculator} />
      </div>
    </SiteShell>
  );
}
