import { SupportCreator } from "@/components/shared/support-creator";
import type { Locale } from "@/config/site";
import { localizePath } from "@/i18n/navigation";
import type { Messages } from "@/lib/i18n";
import { absoluteUrl } from "@/lib/seo";
import geoContent from "@/lib/geo-content.json";

type GeoEntry = {
  audience: string;
  notFor: string;
  example: string;
  faq: { q: string; a: string }[];
};

function getGeo(pathname: string, locale: Locale): GeoEntry | null {
  const slug = pathname.split("/").filter(Boolean).pop() ?? "";
  const entry = (geoContent as Record<string, Record<Locale, GeoEntry> | undefined>)[slug];
  return entry?.[locale] ?? null;
}

function JsonLd({ value }: { value: object }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(value).replace(/</g, "\\u003c"),
      }}
    />
  );
}

/** Concise how-to block plus crawlable, AI-quotable content and structured data. */
export function ToolPageIntro({
  locale,
  pathname,
  title,
  intro,
  howTo,
  howToLabel,
  supportLabels,
  geoLabels,
}: {
  locale: Locale;
  pathname: string;
  title: string;
  intro: string;
  howTo: string;
  howToLabel: string;
  supportLabels: Messages["support"];
  geoLabels: Messages["tools"]["geo"];
}) {
  const url = absoluteUrl(localizePath(locale, pathname));
  const language = locale === "zh" ? "zh-CN" : "en";
  const geo = getGeo(pathname, locale);

  const software = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: title,
    description: intro,
    applicationCategory: "UtilitiesApplication",
    operatingSystem: "Any (browser)",
    url,
    inLanguage: language,
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
  };

  const howToData = {
    "@context": "https://schema.org",
    "@type": "HowTo",
    name: `${title} — ${howToLabel}`,
    description: howTo,
    step: [{ "@type": "HowToStep", text: howTo }],
  };

  const faqData = geo
    ? {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: geo.faq.map((item) => ({
          "@type": "Question",
          name: item.q,
          acceptedAnswer: { "@type": "Answer", text: item.a },
        })),
      }
    : null;

  return (
    <>
      <JsonLd value={software} />
      <JsonLd value={howToData} />
      {faqData ? <JsonLd value={faqData} /> : null}

      <details className="group/how-to rounded-2xl border bg-card shadow-sm" data-testid="tool-how-to">
        <summary className="cursor-pointer rounded-2xl px-5 py-3 text-sm font-semibold text-primary group-open/how-to:rounded-b-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-ring">
          {howToLabel}{geo ? ` · ${geoLabels.faq}` : ""}
        </summary>
        <div className="border-t px-5 py-4">
          <p className="mt-1.5 text-sm leading-6 text-muted-foreground">{howTo}</p>
          <div className="mt-3 flex justify-end">
            <SupportCreator locale={locale} labels={supportLabels} variant="tool" />
          </div>
        </div>

        {geo ? (
          <section className="grid gap-5 border-t px-5 py-5 sm:grid-cols-2">
            <div>
              <h2 className="text-sm font-semibold tracking-tight text-primary">{geoLabels.audience}</h2>
              <p className="mt-1.5 text-sm leading-6 text-muted-foreground">{geo.audience}</p>
            </div>
            <div>
              <h2 className="text-sm font-semibold tracking-tight text-primary">{geoLabels.notFor}</h2>
              <p className="mt-1.5 text-sm leading-6 text-muted-foreground">{geo.notFor}</p>
            </div>
            <div className="sm:col-span-2">
              <h2 className="text-sm font-semibold tracking-tight text-primary">{geoLabels.example}</h2>
              <p className="mt-1.5 text-sm leading-6 text-muted-foreground">{geo.example}</p>
            </div>
          </section>
        ) : null}

        {geo ? (
          <section className="border-t px-5 py-5">
            <h2 className="text-sm font-semibold tracking-tight text-primary">{geoLabels.faq}</h2>
            <dl className="mt-3 grid gap-4">
              {geo.faq.map((item) => (
                <div key={item.q}>
                  <dt className="text-sm font-medium">{item.q}</dt>
                  <dd className="mt-1 text-sm leading-6 text-muted-foreground">{item.a}</dd>
                </div>
              ))}
            </dl>
          </section>
        ) : null}
      </details>
    </>
  );
}
