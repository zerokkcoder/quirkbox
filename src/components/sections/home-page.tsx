import { Suspense } from "react";
import Link from "next/link";
import {
  ArrowRightIcon,
  BracesIcon,
  CoinsIcon,
  DicesIcon,
  ImageIcon,
  KeyRoundIcon,
  PaletteIcon,
} from "lucide-react";
import { formatArticleDate, readingMinutes } from "@/components/shared/article-card";
import { SiteShell } from "@/components/shared/site-shell";
import { ToolCard } from "@/components/shared/tool-card";
import { buttonVariants } from "@/components/ui/button";
import {
  Collapsible,
  CollapsiblePanel,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import type { Locale } from "@/config/site";
import { localizePath } from "@/i18n/navigation";
import {
  getLatestArticles,
  localizedCategoryName,
  localizedSummary,
  localizedTitle,
} from "@/lib/articles/db";
import type { Messages } from "@/lib/i18n";

async function ArticleTimeline({
  locale,
  labels,
  empty,
}: {
  locale: Locale;
  labels: Messages["articles"];
  empty: string;
}) {
  const latest = await getLatestArticles(5);

  if (latest.length === 0) {
    return (
      <p className="rounded-2xl border border-border/70 bg-card/60 px-5 py-10 text-center text-sm text-muted-foreground">
        {empty}
      </p>
    );
  }

  return (
    <ol className="relative ml-2 flex flex-col border-l border-border/70 pl-7">
      {latest.map((article) => {
        const title = localizedTitle(article, locale);
        const summary = localizedSummary(article, locale);
        const category = localizedCategoryName(article.category, locale);
        const date = formatArticleDate(article.published_at ?? article.updated_at, locale);
        const body = locale === "en" ? article.content_en || article.content : article.content;

        return (
          <li key={article.id} className="relative pb-8 last:pb-0">
            <span
              aria-hidden
              className="absolute top-1.5 -left-[35px] size-2.5 rounded-full border-2 border-background bg-primary"
            />
            <Link
              href={localizePath(locale, `/articles/${article.slug}`)}
              className="group/timeline block focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
            >
              {date ? <time className="text-xs text-muted-foreground">{date}</time> : null}
              <h3 className="font-heading mt-1 text-lg leading-7 font-semibold tracking-tight transition-colors group-hover/timeline:text-primary sm:text-xl">
                {title}
              </h3>
              {summary ? (
                <p className="mt-1.5 line-clamp-2 text-sm leading-6 text-muted-foreground">
                  {summary}
                </p>
              ) : null}
              <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                {category ? <span className="text-primary">{category}</span> : null}
                {category ? <span aria-hidden>·</span> : null}
                <span>{labels.minRead.replace("{count}", String(readingMinutes(body)))}</span>
              </div>
            </Link>
          </li>
        );
      })}
    </ol>
  );
}

export function HomePage({ locale, messages }: { locale: Locale; messages: Messages }) {
  const home = messages.home;

  const tools = [
    {
      href: "/tools/color-palette-generator",
      icon: <PaletteIcon />,
      title: messages.tools.paletteStudio.title,
    },
    {
      href: "/tools/image-converter",
      icon: <ImageIcon />,
      title: messages.tools.imageStudio.title,
    },
    {
      href: "/tools/json-toolkit",
      icon: <BracesIcon />,
      title: messages.tools.jsonToolkit.title,
    },
    {
      href: "/tools/random-name",
      icon: <DicesIcon />,
      title: messages.tools.randomName.title,
    },
    {
      href: "/tools/qr-code-generator",
      icon: <KeyRoundIcon />,
      title: messages.tools.qrCodeGenerator.title,
    },
    {
      href: "/tools/token-cost-calculator",
      icon: <CoinsIcon />,
      title: messages.tools.tokenCostCalculator.title,
    },
  ];

  return (
    <SiteShell locale={locale} messages={messages} pathname={localizePath(locale, "/")}>
      <div className="flex flex-col gap-16 sm:gap-20">
        <section aria-labelledby="home-articles" className="flex flex-col gap-6">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <header className="flex flex-col gap-2">
              <p className="text-xs font-medium tracking-[0.2em] text-primary uppercase">
                {home.articles.eyebrow}
              </p>
              <h1 id="home-articles" className="font-heading text-2xl font-semibold tracking-tight sm:text-3xl">
                {home.articles.title}
              </h1>
              <p className="max-w-2xl text-sm leading-7 text-muted-foreground">
                {home.articles.description}
              </p>
            </header>
            <Link
              href={localizePath(locale, "/articles")}
              className={buttonVariants({ variant: "link", size: "sm" })}
            >
              {home.articles.viewAll}
              <ArrowRightIcon />
            </Link>
          </div>
          <Suspense
            fallback={
              <div className="ml-2 h-64 animate-pulse border-l border-border/70 pl-7" />
            }
          >
            <ArticleTimeline
              locale={locale}
              labels={messages.articles}
              empty={home.articles.empty}
            />
          </Suspense>
        </section>

        <section aria-labelledby="home-tools" className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="home-tools" className="font-heading text-xl font-semibold tracking-tight">
              {home.tools.title}
            </h2>
            <Link
              href={localizePath(locale, "/tools")}
              className={buttonVariants({ variant: "link", size: "sm" })}
            >
              {home.cta.button}
              <ArrowRightIcon />
            </Link>
          </div>
          <div className="grid grid-cols-3 gap-4 sm:grid-cols-6">
            {tools.map((tool) => (
              <ToolCard
                key={tool.href}
                locale={locale}
                icon={tool.icon}
                title={tool.title}
                href={tool.href}
              />
            ))}
          </div>
        </section>

        <section aria-labelledby="home-features" className="flex flex-col gap-5">
          <h2 id="home-features" className="font-heading text-xl font-semibold tracking-tight">
            {home.features.title}
          </h2>
          <div className="grid gap-3 sm:grid-cols-3">
            {home.features.items.map((item) => (
              <div key={item.title} className="rounded-2xl border border-border/70 bg-card/50 p-5">
                <h3 className="font-heading text-sm font-semibold tracking-tight">{item.title}</h3>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">{item.description}</p>
              </div>
            ))}
          </div>
        </section>

        <section aria-labelledby="home-faq" className="flex flex-col gap-5">
          <h2 id="home-faq" className="font-heading text-xl font-semibold tracking-tight">
            {home.faq.title}
          </h2>
          <div className="grid gap-3 sm:grid-cols-3">
            {home.faq.items.map((item) => (
              <Collapsible key={item.question}>
                <CollapsibleTrigger>{item.question}</CollapsibleTrigger>
                <CollapsiblePanel>
                  <p className="text-sm leading-6 text-muted-foreground">{item.answer}</p>
                </CollapsiblePanel>
              </Collapsible>
            ))}
          </div>
        </section>
      </div>
    </SiteShell>
  );
}
