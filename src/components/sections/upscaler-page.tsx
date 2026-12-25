import { PageHeader } from "@/components/shared/page-header";
import { SiteShell } from "@/components/shared/site-shell";
import { ToolPageIntro } from "@/components/shared/tool-page-intro";
import { UpscalerTool } from "@/features/upscaler/components/upscaler-tool";
import type { UpscalerState } from "@/features/upscaler/lib/types";
import type { Locale } from "@/config/site";
import { localizePath } from "@/i18n/navigation";
import type { Messages } from "@/lib/i18n";

export function UpscalerPage({
  locale,
  messages,
  initialState,
}: {
  locale: Locale;
  messages: Messages;
  initialState: UpscalerState;
}) {
  return (
    <SiteShell
      locale={locale}
      messages={messages}
      pathname={localizePath(locale, "/tools/image-upscaler")}
    >
      <div className="flex flex-col gap-8">
        <PageHeader
          eyebrow={messages.tools.upscaler.title}
          title={messages.upscaler.title}
          description={messages.upscaler.intro}
        />
        <ToolPageIntro
          locale={locale}
          pathname="/tools/image-upscaler"
          title={messages.upscaler.title}
          intro={messages.upscaler.intro}
          howTo={messages.upscaler.howTo}
          howToLabel={messages.tools.howToTitle}
          supportLabels={messages.support}
          geoLabels={messages.tools.geo}
        />
        <UpscalerTool labels={messages.upscaler} initialState={initialState} />
      </div>
    </SiteShell>
  );
}
