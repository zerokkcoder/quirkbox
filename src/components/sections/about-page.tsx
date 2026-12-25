import { PageHeader } from "@/components/shared/page-header";
import { SiteShell } from "@/components/shared/site-shell";
import type { Locale } from "@/config/site";
import { localizePath } from "@/i18n/navigation";
import type { Messages } from "@/lib/i18n";

export function AboutPage({
  locale,
  messages,
}: {
  locale: Locale;
  messages: Messages;
}) {
  return (
    <SiteShell locale={locale} messages={messages} pathname={localizePath(locale, "/about")}>
      <div className="flex flex-col gap-6">
        <PageHeader
          eyebrow={messages.nav.about}
          title={messages.about.title}
          description={messages.about.description}
        />
        <p className="max-w-2xl text-base leading-7 text-muted-foreground">{messages.about.body}</p>
        {(["analytics", "network", "storage", "sharing"] as const).map((key) => (
          <section key={key} className="max-w-2xl space-y-2">
            <h2 className="text-lg font-semibold">{messages.about[key].title}</h2>
            <p className="leading-7 text-muted-foreground">{messages.about[key].body}</p>
          </section>
        ))}
        <a className="w-fit text-primary underline underline-offset-4" href="/NOTICE.txt">
          {messages.about.credits}
        </a>
      </div>
    </SiteShell>
  );
}
