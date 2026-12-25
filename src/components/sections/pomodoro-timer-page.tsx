import { PageHeader } from "@/components/shared/page-header";
import { SiteShell } from "@/components/shared/site-shell";
import { ToolPageIntro } from "@/components/shared/tool-page-intro";
import { PomodoroTimerTool } from "@/features/pomodoro-timer/components/pomodoro-timer-tool";
import type { Locale } from "@/config/site";
import { localizePath } from "@/i18n/navigation";
import type { Messages } from "@/lib/i18n";

export function PomodoroTimerPage({ locale, messages }: { locale: Locale; messages: Messages }) {
  return (
    <SiteShell locale={locale} messages={messages} pathname={localizePath(locale, "/tools/pomodoro-timer")}>
      <div className="flex flex-col gap-8">
        <PageHeader
          eyebrow={messages.tools.pomodoroTimer.title}
          title={messages.pomodoroTimer.title}
          description={messages.pomodoroTimer.intro}
        />
        <ToolPageIntro
          locale={locale}
          pathname="/tools/pomodoro-timer"
          title={messages.pomodoroTimer.title}
          intro={messages.pomodoroTimer.intro}
          howTo={messages.pomodoroTimer.howTo}
          howToLabel={messages.tools.howToTitle}
          supportLabels={messages.support}
          geoLabels={messages.tools.geo}
        />
        <PomodoroTimerTool labels={messages.pomodoroTimer} />
      </div>
    </SiteShell>
  );
}
