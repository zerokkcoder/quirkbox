import { PageHeader } from "@/components/shared/page-header";
import { SiteShell } from "@/components/shared/site-shell";
import { ToolPageIntro } from "@/components/shared/tool-page-intro";
import { ResumeAtsCheckerTool } from "@/features/resume-ats-checker/components/resume-ats-checker-tool";
import type { Locale } from "@/config/site";
import { localizePath } from "@/i18n/navigation";
import type { Messages } from "@/lib/i18n";

export function ResumeAtsCheckerPage({ locale, messages }: { locale: Locale; messages: Messages }) {
  return (
    <SiteShell locale={locale} messages={messages} pathname={localizePath(locale, "/tools/resume-ats-checker")}>
      <div className="flex flex-col gap-8">
        <PageHeader
          eyebrow={messages.tools.resumeAtsChecker.title}
          title={messages.resumeAtsChecker.title}
          description={messages.resumeAtsChecker.intro}
        />
        <ToolPageIntro
          locale={locale}
          pathname="/tools/resume-ats-checker"
          title={messages.resumeAtsChecker.title}
          intro={messages.resumeAtsChecker.intro}
          howTo={messages.resumeAtsChecker.howTo}
          howToLabel={messages.tools.howToTitle}
          supportLabels={messages.support}
          geoLabels={messages.tools.geo}
        />
        <ResumeAtsCheckerTool
          locale={locale}
          labels={messages.resumeAtsChecker}
          shareLabels={messages.share}
        />
      </div>
    </SiteShell>
  );
}
