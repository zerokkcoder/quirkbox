import { readFileSync } from "node:fs";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, BookOpen } from "lucide-react";
import { SiteShell } from "@/components/shared/site-shell";
import { buttonVariants } from "@/components/ui/button";
import { siteConfig, type Locale } from "@/config/site";
import { localizePath } from "@/i18n/navigation";
import { getMessages } from "@/lib/i18n";
import { buildMetadata } from "@/lib/seo";
import { effects } from "./catalog";
import { Gallery } from "./gallery";
import { Preview } from "./preview-button";

export function effectsMetadata(locale: Locale) {
  const { title, description } = getMessages(locale).effects;
  return buildMetadata({ locale, title, description, pathname: "/effects" });
}

export function EffectsPage({ locale }: { locale: Locale }) {
  if (!siteConfig.effectsGallery) notFound();
  const messages = getMessages(locale);
  const l = messages.effects;
  return <SiteShell locale={locale} messages={messages} pathname={localizePath(locale, "/effects")}>
    <div className="mb-7 flex flex-wrap items-center justify-between gap-4">
      <div className="max-w-2xl">
        <h1 className="font-heading text-3xl font-bold tracking-tight sm:text-4xl">{l.title}</h1>
        <p className="mt-3 text-sm leading-6 text-muted-foreground sm:text-base">{l.description}</p>
      </div>
      <Link className={buttonVariants({ variant: "outline", className: "h-10" })} href={localizePath(locale, "/docs")}><BookOpen />{l.install}</Link>
    </div>
    <Gallery locale={locale} labels={l} />
  </SiteShell>;
}

type Props = { params: Promise<{ locale?: string; slug: string }> };

async function detail({ params }: Props) {
  const { locale = "en", slug } = await params;
  const item = effects.find(effect => effect.slug === slug);
  if (!siteConfig.effectsGallery || !item || (locale !== "en" && locale !== "zh")) notFound();
  return { item, locale, pathname: "/effects/" + item.slug } as const;
}

export async function detailMetadata(props: Props) {
  const { item, locale, pathname } = await detail(props);
  const l = getMessages(locale).effects;
  return buildMetadata({ locale, pathname, title: item.name[locale] + " · " + l.title, description: l.descriptions[item.slug] });
}

export async function EffectDetail(props: Props) {
  const { item, locale, pathname } = await detail(props);
  const messages = getMessages(locale);
  const labels = messages.effects;
  const source = item.tier === "free" ? readFileSync(`build/free/${item.slug}.js`, "utf8") : "";
  return <SiteShell locale={locale} messages={messages} pathname={localizePath(locale, pathname)}>
    <Link className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-primary" href={localizePath(locale, "/effects")}>
      <ArrowLeft size={16} />{labels.title}
    </Link>
    <div className="mt-4 flex items-center gap-3">
      <h1 className="font-heading text-3xl font-bold tracking-tight">{item.name[locale]}</h1>
      <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">{item.tier === "pro" ? "Pro" : labels.free}</span>
    </div>
    <p className="mt-2 mb-6 text-sm leading-6 text-muted-foreground">{labels.descriptions[item.slug]}</p>
    <Preview key={item.slug} item={item} locale={locale} editor={{ labels, source }} />
  </SiteShell>;
}

export function docsMetadata(locale: Locale) {
  const l = getMessages(locale).effects;
  return buildMetadata({ locale, title: l.docs, description: l.intro, pathname: "/docs" });
}

export function DocsPage({ locale }: { locale: Locale }) {
  const messages = getMessages(locale);
  const l = messages.effects;
  return <SiteShell locale={locale} messages={messages} pathname={localizePath(locale, "/docs")}>
    <article className="mx-auto max-w-3xl space-y-6">
      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{l.docs}</h1>
      <p className="leading-7 text-muted-foreground">{l.intro}</p>
      <pre className="overflow-x-auto rounded-2xl bg-slate-950 p-5 text-sm leading-7 text-emerald-200"><code>{`<section class="hero">
  <h2>StarRudder</h2>
  <script src="/snow.js"></script>
</section>`}</code></pre>
      <div className="divide-y rounded-2xl border bg-card px-5">
        {Object.entries(l.guides).map(([platform, text]) =>
          <section className="py-5" key={platform}>
            <h2 className="font-bold">{platform}</h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">{text}</p>
          </section>)}
      </div>
      <p className="text-sm leading-6">{l.maintenance}</p>
      <p className="text-sm leading-6 text-muted-foreground">{l.scope}</p>
      {siteConfig.effectsGallery && <Link className={buttonVariants({ className: "h-11" })} href={localizePath(locale, "/effects")}>{l.library}</Link>}
    </article>
  </SiteShell>;
}
