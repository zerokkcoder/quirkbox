import { PageHeader } from "@/components/shared/page-header";
import { SiteShell } from "@/components/shared/site-shell";
import { ToolPageIntro } from "@/components/shared/tool-page-intro";
import { LandedCostCalculatorTool } from "@/features/landed-cost-calculator/components/landed-cost-calculator-tool";
import type { Locale } from "@/config/site";
import { localizePath } from "@/i18n/navigation";
import type { Messages } from "@/lib/i18n";

export function LandedCostCalculatorPage({ locale, messages }: { locale: Locale; messages: Messages }) {
  return (
    <SiteShell locale={locale} messages={messages} pathname={localizePath(locale, "/tools/landed-cost-calculator")}>
      <div className="flex flex-col gap-8">
        <PageHeader
          eyebrow={messages.tools.landedCostCalculator.title}
          title={messages.landedCostCalculator.title}
          description={messages.landedCostCalculator.intro}
        />
        <ToolPageIntro
          locale={locale}
          pathname="/tools/landed-cost-calculator"
          title={messages.landedCostCalculator.title}
          intro={messages.landedCostCalculator.intro}
          howTo={messages.landedCostCalculator.howTo}
          howToLabel={messages.tools.howToTitle}
          supportLabels={messages.support}
          geoLabels={messages.tools.geo}
        />
        <LandedCostCalculatorTool
          locale={locale}
          labels={messages.landedCostCalculator}
          shareLabels={messages.share}
        />
      </div>
    </SiteShell>
  );
}
