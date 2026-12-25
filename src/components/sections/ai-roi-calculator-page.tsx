import { PageHeader } from "@/components/shared/page-header";
import { SiteShell } from "@/components/shared/site-shell";
import { ToolPageIntro } from "@/components/shared/tool-page-intro";
import type { Locale } from "@/config/site";
import { AIRoiCalculatorTool } from "@/features/ai-roi-calculator/components/ai-roi-calculator-tool";
import type { AIRoiState } from "@/features/ai-roi-calculator/lib/types";
import { localizePath } from "@/i18n/navigation";
import type { Messages } from "@/lib/i18n";

const path = "/tools/ai-roi-calculator";

export function AIRoiCalculatorPage({
  locale,
  messages,
  initialState,
}: {
  locale: Locale;
  messages: Messages;
  initialState: AIRoiState;
}) {
  return (
    <SiteShell locale={locale} messages={messages} pathname={localizePath(locale, path)}>
      <div className="flex flex-col gap-8">
        <PageHeader
          eyebrow={messages.tools.aiRoiCalculator.title}
          title={messages.aiRoiCalculator.title}
          description={messages.aiRoiCalculator.intro}
        />
        <ToolPageIntro
          locale={locale}
          pathname={path}
          title={messages.aiRoiCalculator.title}
          intro={messages.aiRoiCalculator.intro}
          howTo={messages.aiRoiCalculator.howTo}
          howToLabel={messages.tools.howToTitle}
          supportLabels={messages.support}
          geoLabels={messages.tools.geo}
        />
        <AIRoiCalculatorTool
          locale={locale}
          labels={messages.aiRoiCalculator}
          shareLabels={messages.share}
          initialState={initialState}
        />
      </div>
    </SiteShell>
  );
}
