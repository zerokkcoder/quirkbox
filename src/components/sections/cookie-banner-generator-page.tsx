import { PageHeader } from "@/components/shared/page-header";
import { SiteShell } from "@/components/shared/site-shell";
import { ToolPageIntro } from "@/components/shared/tool-page-intro";
import { CookieBannerGeneratorTool } from "@/features/cookie-banner-generator/components/cookie-banner-generator-tool";
import type { Locale } from "@/config/site";
import { localizePath } from "@/i18n/navigation";
import type { Messages } from "@/lib/i18n";

export function CookieBannerGeneratorPage({ locale, messages }: { locale: Locale; messages: Messages }) {
  return (
    <SiteShell locale={locale} messages={messages} pathname={localizePath(locale, "/tools/cookie-banner-generator")}>
      <div className="flex flex-col gap-8">
        <PageHeader
          eyebrow={messages.tools.cookieBannerGenerator.title}
          title={messages.cookieBannerGenerator.title}
          description={messages.cookieBannerGenerator.intro}
        />
        <ToolPageIntro
          locale={locale}
          pathname="/tools/cookie-banner-generator"
          title={messages.cookieBannerGenerator.title}
          intro={messages.cookieBannerGenerator.intro}
          howTo={messages.cookieBannerGenerator.howTo}
          howToLabel={messages.tools.howToTitle}
          supportLabels={messages.support}
          geoLabels={messages.tools.geo}
        />
        <CookieBannerGeneratorTool locale={locale} labels={messages.cookieBannerGenerator} />
      </div>
    </SiteShell>
  );
}
