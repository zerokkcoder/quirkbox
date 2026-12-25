import { PageHeader } from "@/components/shared/page-header";
import { SiteShell } from "@/components/shared/site-shell";
import { ToolPageIntro } from "@/components/shared/tool-page-intro";
import { PercentageCalculatorTool } from "@/features/percentage-calculator/components/percentage-calculator-tool";
import type { Locale } from "@/config/site";
import { localizePath } from "@/i18n/navigation";
import type { Messages } from "@/lib/i18n";

export function PercentageCalculatorPage({ locale, messages }: { locale: Locale; messages: Messages }) {
  return (
    <SiteShell locale={locale} messages={messages} pathname={localizePath(locale, "/tools/percentage-calculator")}>
      <div className="flex flex-col gap-8">
        <PageHeader
          eyebrow={messages.tools.percentageCalculator.title}
          title={messages.percentageCalculator.title}
          description={messages.percentageCalculator.intro}
        />
        <ToolPageIntro
          locale={locale}
          pathname="/tools/percentage-calculator"
          title={messages.percentageCalculator.title}
          intro={messages.percentageCalculator.intro}
          howTo={messages.percentageCalculator.howTo}
          howToLabel={messages.tools.howToTitle}
          supportLabels={messages.support}
          geoLabels={messages.tools.geo}
        />
        <PercentageCalculatorTool
          locale={locale}
          labels={messages.percentageCalculator}
          shareLabels={messages.share}
        />
      </div>
    </SiteShell>
  );
}
