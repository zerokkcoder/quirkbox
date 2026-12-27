import { SiteShell } from "@/components/shared/site-shell";
import { siteConfig, type Locale } from "@/config/site";
import { localizePath } from "@/i18n/navigation";
import { getMessages } from "@/lib/i18n";
import { buildMetadata } from "@/lib/seo";

type Policy = "privacy" | "terms";

export function legalMetadata(locale: Locale, policy: Policy) {
  const { title, description } = getMessages(locale).legal[policy];
  return buildMetadata({ locale, title, description, pathname: "/" + policy });
}

export function LegalPage({ locale, policy }: { locale: Locale; policy: Policy }) {
  const messages = getMessages(locale);
  const updated = siteConfig.termsVersion.split(".")[0];
  const copy = messages.legal[policy];
  return (
    <SiteShell locale={locale} messages={messages} pathname={localizePath(locale, "/" + policy)}>
      <article className="mx-auto grid max-w-3xl gap-6 rounded-3xl border bg-card p-6 leading-7 sm:p-10">
        <header className="grid gap-2">
          <h1 className="text-3xl font-bold">{copy.title}</h1>
          <p className="text-sm text-muted-foreground">
            {messages.legal.updated} <time dateTime={updated}>{updated}</time>
          </p>
        </header>
        <p>{copy.description}</p>
        {Object.entries(copy.sections).map(([id, { title, body }]) => (
          <section key={id} id={id} className="scroll-mt-24">
            <h2 className="mb-2 text-lg font-semibold">{title}</h2>
            <p className="text-muted-foreground">{body}</p>
          </section>
        ))}
        <a className="min-w-0 break-words text-primary underline" href={"mailto:" + siteConfig.contact}>{messages.legal.contact} · {siteConfig.contact}</a>
      </article>
    </SiteShell>
  );
}
