import { readFileSync } from "node:fs";
import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { ArrowRight, Check } from "lucide-react";
import { JsonLd } from "@/components/shared/json-ld";
import { plans } from "@/config/plans";
import { checkoutEnabled } from "@/features/billing/checkout";
import { PricingLink } from "@/features/billing/checkout-button";
import { SiteShell } from "@/components/shared/site-shell";
import { buttonVariants } from "@/components/ui/button";
import { siteConfig, type Locale } from "@/config/site";
import { localizePath } from "@/i18n/navigation";
import { getMessages } from "@/lib/i18n";
import { absoluteUrl, buildMetadata } from "@/lib/seo";
import { effects, type Effect } from "./catalog";
import { EffectCard, Gallery } from "./gallery";
import { Preview } from "./preview-button";
import { TrialGuide } from "./trial-guide";

export function effectsMetadata(locale: Locale) {
  const { title, description } = getMessages(locale).effects;
  return buildMetadata({ locale, title, description, pathname: "/effects" });
}

function Trail({ locale, item }: { locale: Locale; item?: Effect }) {
  const l = getMessages(locale).effects;
  const links = [{ name: l.home, path: "/" }, { name: l.title, path: "/effects" }];
  if (item) links.push({ name: item.name[locale], path: "/effects/" + item.slug });
  return <>
    <JsonLd value={{ "@context": "https://schema.org", "@type": "BreadcrumbList",
      itemListElement: links.map(({ name, path }, i) => ({ "@type": "ListItem", position: i + 1, name,
        item: absoluteUrl(localizePath(locale, path)) })) }} />
    <nav aria-label={locale === "zh" ? "面包屑导航" : "Breadcrumb"} className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
      {links.map(({ name, path }, i) => i === links.length - 1 ? <span key={path} aria-current="page">{name}</span> :
        <span key={path}><Link className="text-foreground hover:underline" href={localizePath(locale, path)}>{name}</Link><span className="ml-2" aria-hidden>/</span></span>)}
    </nav>
  </>;
}

export function EffectsPage({ locale }: { locale: Locale }) {
  if (!siteConfig.effectsGallery) notFound();
  const messages = getMessages(locale);
  const l = messages.effects;
  return <SiteShell flush locale={locale} messages={messages} pathname={localizePath(locale, "/effects")}>
    <JsonLd value={{ "@context": "https://schema.org", "@type": "ItemList",
      itemListElement: effects.map((effect, i) => ({ "@type": "ListItem", position: i + 1, name: effect.name[locale],
        url: absoluteUrl(localizePath(locale, "/effects/" + effect.slug)) })) }} />
    <div className="border-b bg-[radial-gradient(ellipse_at_top_right,#9577f330,transparent_45%),radial-gradient(ellipse_at_bottom_left,#f4bd5324,transparent_36%)] bg-muted/50">
      <div className="page-shell py-10 sm:pt-14 sm:pb-16">
        <Trail locale={locale} />
        <h1 className="mt-5 max-w-2xl text-balance font-heading text-4xl leading-[1.08] font-bold tracking-tight sm:text-6xl">{l.heading}</h1>
        <p className="mt-6 max-w-4xl text-base leading-relaxed text-muted-foreground sm:text-xl">{l.subtitle}</p>
      </div>
    </div>
    <div className="bg-card">
      <div className="page-shell py-10 sm:py-16">
        <Gallery locale={locale} labels={l} />
        <Link className="mt-12 self-start font-medium text-primary hover:underline" href={localizePath(locale, "/docs")}>{l.install} →</Link>
      </div>
    </div>
  </SiteShell>;
}

type Props = { params: Promise<{ locale?: string; slug: string }> };

async function detail({ params }: Props) {
  const { locale = "en", slug } = await params;
  const item = effects.find(effect => effect.slug === slug);
  if (!siteConfig.effectsGallery || !item || (locale !== "en" && locale !== "zh")) notFound();
  return { item, locale, pathname: "/effects/" + item.slug } as const;
}

function effectSeo(item: Effect, locale: Locale) {
  const l = getMessages(locale).effects;
  const free = item.tier === "free";
  const name = item.name[locale];
  const title = locale === "zh" ? name + "网页特效" + (free ? " - 免费在线调试与 JS 嵌入代码" : " - 在线演示、下载与托管")
    : name + " effect for websites" + (free ? " – Free JavaScript embed" : " – Downloads and hosting");
  const description = l.descriptions[item.slug] + (locale === "zh" ? "" : " ") + (free ? l.freeNote : l.planned);
  return { title, description };
}

export async function detailMetadata(props: Props) {
  const { item, locale, pathname } = await detail(props);
  return buildMetadata({ locale, pathname, ...effectSeo(item, locale), keywords: [item.name[locale], getMessages(locale).effects.title] });
}

export async function EffectDetail(props: Props) {
  const { item, locale, pathname } = await detail(props);
  const messages = getMessages(locale);
  const l = messages.effects;
  const free = item.tier === "free";
  const selling = process.env.NODE_ENV === "production" && checkoutEnabled();
  const buyLabel = l.buyEffect.replace("{price}", plans[0].usd.toFixed(2));
  const source = free ? readFileSync(`build/free/${item.slug}.js`, "utf8") : "";
  const path = localizePath(locale, pathname);
  const { title, description } = effectSeo(item, locale);
  const rest = effects.filter(e => e !== item).sort((a, b) => Number(b.category === item.category) - Number(a.category === item.category));
  return <SiteShell flush locale={locale} messages={messages} pathname={path}>
    <JsonLd value={{ "@context": "https://schema.org", "@type": "WebPage", name: title, description, url: absoluteUrl(path),
      inLanguage: locale === "zh" ? "zh-CN" : "en", image: absoluteUrl("/data/scenes/" + item.slug + "-preview.webp"),
      isPartOf: { "@type": "CollectionPage", url: absoluteUrl(localizePath(locale, "/effects")), name: l.title } }} />
    <div style={{ background: `radial-gradient(ellipse at 85% 12%, ${item.preview}35, transparent 58%)` }}>
      <div className="page-shell pt-7 pb-6">
        <Trail locale={locale} item={item} />
        <div className="mt-7 grid items-end gap-7 lg:grid-cols-[1fr_21rem] lg:gap-16">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full bg-card px-3 py-1 text-sm shadow-sm">
              <span className="size-2 rounded-full bg-primary" />{l[item.category]}
            </span>
            <h1 className="mt-4 font-heading text-5xl font-bold tracking-tight sm:text-7xl">{item.name[locale]}</h1>
            <p className="mt-5 max-w-2xl text-xl leading-relaxed sm:text-2xl">{l.descriptions[item.slug]}</p>
          </div>
          <aside className="grid gap-4 rounded-3xl border bg-card p-5 shadow-lg shadow-slate-950/5">
            <div className="flex flex-wrap items-baseline gap-2">
              <strong className="text-3xl font-bold tracking-tight">{free ? l.free : "USD " + plans[0].usd}</strong>
              <span className="text-sm text-muted-foreground">{free ? "HTML · JavaScript" : messages.pricing.lifetime}</span>
            </div>
            {free ? <Link href="#customize" className={buttonVariants({ className: "h-12 text-base" })}>{l.use}<ArrowRight /></Link> :
              <PricingLink locale={locale} selling={selling} labels={messages.commerce} buy={buyLabel} guestLabel={buyLabel} />}
            <p className="text-sm leading-6 text-muted-foreground">{free ? l.freeNote : l.proNote}</p>
            <Link className="flex items-center gap-2 text-sm font-medium text-primary hover:underline"
              href={localizePath(locale, free ? "/docs" : "/dashboard/sites")}><Check size={16} />{free ? l.install : l.manage}</Link>
          </aside>
        </div>
      </div>
    </div>
    <div className="page-shell pb-16">
      <div id="customize" className="scroll-mt-20">
        <Preview key={item.slug} item={item} locale={locale} selling={selling} editor={{ labels: l, source, commerce: messages.commerce }} />
      </div>
      {free && <TrialGuide item={item} locale={locale} labels={l} />}
      <section className="mt-12 max-w-3xl">
        <h2 className="text-2xl font-bold">{l.tipsTitle}</h2>
        <p className="mt-3 leading-7 text-muted-foreground">{l.tips[item.slug]}</p>
      </section>
      <section className="mt-12 border-t pt-10">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-2xl font-bold">{l.more}</h2>
          <Link className="text-sm font-semibold text-primary hover:underline" href={localizePath(locale, "/effects")}>{l.library} →</Link>
        </div>
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {rest.slice(0, 3).map(effect => <EffectCard key={effect.slug} item={effect} locale={locale} labels={l} />)}
        </div>
      </section>
    </div>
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
      <p className="rounded-xl border border-amber-500/25 bg-amber-500/10 px-4 py-3 text-sm leading-6">{l.scope}</p>
      <section className="grid gap-5 rounded-2xl border bg-card p-5 sm:p-6">
        <div>
          <h2 className="text-2xl font-bold">{l.verifiedTitle}</h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">{l.verifiedNote}</p>
        </div>
        {([
          { title: l.htmlResult, steps: l.htmlSteps, before: "/data/install-results/html-before.webp", after: "/data/install-results/html-after.webp" },
          { title: l.wordpressResult, steps: l.wordpressSteps, before: "/data/install-results/wordpress-before.webp", after: "/data/install-results/wordpress-after.webp" },
        ]).map(result => (
          <article key={result.title} className="grid gap-4 border-t pt-5">
            <h3 className="text-xl font-bold">{result.title}</h3>
            <ol className="list-decimal space-y-2 pl-5 text-sm leading-6 marker:text-primary">
              {result.steps.map(step => <li key={step}>{step}</li>)}
            </ol>
            <div className="grid gap-3 sm:grid-cols-2">
              {([["before", result.before], ["after", result.after]] as const).map(([kind, src]) => (
                <figure key={kind} className="overflow-hidden rounded-xl border bg-muted/40">
                  <Image src={src} alt={l[kind] + " · " + result.title} width={960} height={520} className="aspect-[960/520] w-full object-cover" />
                  <figcaption className="border-t px-3 py-2 text-xs font-medium text-muted-foreground">{l[kind]}</figcaption>
                </figure>
              ))}
            </div>
          </article>
        ))}
      </section>
      <pre className="overflow-x-auto rounded-2xl bg-slate-950 p-5 text-sm leading-7 text-emerald-200"><code>{`<section class="hero">
  <h2>StarRudder</h2>
  <script src="/snow.js"></script>
</section>`}</code></pre>
      <section id="hosted" className="scroll-mt-24 space-y-4 rounded-2xl border bg-card p-5">
        <h2 className="text-xl font-bold">{l.hostedTitle}</h2>
        <ol className="list-decimal space-y-2 pl-5 text-sm leading-6 marker:text-primary">
          {l.hostedSteps.map(step => <li key={step}>{step}</li>)}
        </ol>
        <Link className={buttonVariants({ className: "h-11" })} href={localizePath(locale, "/dashboard/sites")}>{l.manage}</Link>
        <p className="text-sm leading-6 text-muted-foreground">{l.hostedCsp}</p>
        <p className="text-sm leading-6 text-muted-foreground">{l.hostedStop}</p>
      </section>
      <div className="divide-y rounded-2xl border bg-card px-5">
        {Object.entries(l.guides).map(([platform, text]) =>
          <section className="py-5" key={platform}>
            <h2 className="font-bold">{platform}</h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">{text}</p>
          </section>)}
      </div>
      <section className="rounded-2xl border bg-card p-5">
        <h2 className="text-xl font-bold">{l.troubleshootTitle}</h2>
        <ul className="mt-3 grid gap-2 text-sm leading-6 text-muted-foreground">
          {l.troubleshoot.map(item => <li key={item} className="flex gap-2"><span aria-hidden className="mt-2.5 size-1.5 shrink-0 rounded-full bg-primary" />{item}</li>)}
        </ul>
      </section>
      <p className="text-sm leading-6">{l.maintenance}</p>
      {siteConfig.effectsGallery && <Link className={buttonVariants({ className: "h-11" })} href={localizePath(locale, "/effects")}>{l.library}</Link>}
    </article>
  </SiteShell>;
}
