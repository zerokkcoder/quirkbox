import { PageHeader } from "@/components/shared/page-header";
import { SiteShell } from "@/components/shared/site-shell";
import { ToolPageIntro } from "@/components/shared/tool-page-intro";
import { CountdownTimerGeneratorTool } from "@/features/countdown-timer-generator/components/countdown-timer-generator-tool";
import type { Locale } from "@/config/site";
import { localizePath } from "@/i18n/navigation";
import type { Messages } from "@/lib/i18n";

export function CountdownTimerGeneratorPage({ locale, messages }: { locale: Locale; messages: Messages }) {
  return (
    <SiteShell locale={locale} messages={messages} pathname={localizePath(locale, "/tools/countdown-timer-generator")}>
      <div className="flex flex-col gap-8">
        <PageHeader
          eyebrow={messages.tools.countdownTimerGenerator.title}
          title={messages.countdownTimerGenerator.title}
          description={messages.countdownTimerGenerator.intro}
        />
        <ToolPageIntro
          locale={locale}
          pathname="/tools/countdown-timer-generator"
          title={messages.countdownTimerGenerator.title}
          intro={messages.countdownTimerGenerator.intro}
          howTo={messages.countdownTimerGenerator.howTo}
          howToLabel={messages.tools.howToTitle}
          supportLabels={messages.support}
          geoLabels={messages.tools.geo}
        />
        <CountdownTimerGeneratorTool locale={locale} labels={messages.countdownTimerGenerator} />
      </div>
    </SiteShell>
  );
}
