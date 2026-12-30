import Link from "next/link";
import Image from "next/image";
import { Check, ChevronDown, Sparkles } from "lucide-react";
import { SiteShell } from "@/components/shared/site-shell";
import { effects } from "@/features/effects/catalog";
import { plans, trialLimit } from "@/config/plans";
import { PricingLink } from "@/features/billing/checkout-button";
import { checkoutEnabled } from "@/features/billing/checkout";
import type { Locale } from "@/config/site";
import { localizePath } from "@/i18n/navigation";
import { getMessages } from "@/lib/i18n";
import { buildMetadata } from "@/lib/seo";

export function pricingMetadata(locale: Locale) {
  const { title, description } = getMessages(locale).pricing;
  return buildMetadata({ locale, title, description, pathname: "/pricing" });
}

export async function PricingPage({ locale }: { locale: Locale }) {
  const selling = process.env.NODE_ENV === "production" && checkoutEnabled();
  const [plan] = plans;
  const messages = getMessages(locale);
  const copy = messages.pricing;
  const previews = effects.slice(0, 4);
  const lifetimeFeatures = ["library", "clients", "embed"] as const;
  const hostedFeatures = ["unlimited", "hosting"] as const;
  return (
    <SiteShell locale={locale} messages={messages} pathname={localizePath(locale, "/pricing")}>
      <section className="mx-auto my-8 grid max-w-4xl gap-8 rounded-3xl border bg-card p-6 shadow-sm md:grid-cols-[2fr_3fr] md:p-9">
        <div className="flex flex-col gap-4">
          <Sparkles aria-hidden className="size-8 text-primary" />
          <h1 className="font-heading text-2xl font-bold">{copy.title}</h1>
          <p className="font-heading text-4xl font-bold tracking-tight">{`USD ${plan.usd}`}</p>
          <p className="text-sm leading-6 text-muted-foreground">{copy.description}</p>
          <PricingLink locale={locale} selling={selling} labels={messages.commerce} buy={copy.purchase} />
          <p className="rounded-xl bg-muted/60 p-3 text-xs leading-5 text-muted-foreground">{copy.loginNote}</p>
          {!selling && <p className="text-sm text-muted-foreground">{copy.preview}</p>}
        </div>
        <div className="grid content-start gap-6 text-sm leading-6">
          <section>
            <h2 className="font-heading text-lg font-bold">{copy.accessTitle}</h2>
            <ul className="mt-3 grid gap-3">
              {lifetimeFeatures.map(key => <li key={key} className="flex gap-3">
                <Check aria-hidden className="mt-1 size-4 shrink-0 text-primary" />{copy.features[key].replace("{count}", String(effects.length))}
              </li>)}
            </ul>
          </section>
          <section className="border-t pt-5">
            <h2 className="font-heading text-lg font-bold">{copy.hostingTitle}</h2>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">{copy.hostingNote}</p>
            <ul className="mt-3 grid gap-3">
              {hostedFeatures.map(key => <li key={key} className="flex gap-3">
                <Check aria-hidden className="mt-1 size-4 shrink-0 text-primary" />{copy.features[key]}
              </li>)}
            </ul>
          </section>
        </div>
      </section>
      <section className="mx-auto mt-8 w-full max-w-5xl">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold">{copy.previewTitle}</h2>
            <p className="mt-1 text-sm leading-6 text-muted-foreground">{copy.previewBody}</p>
          </div>
          <Link className="text-sm font-semibold text-primary underline underline-offset-4" href={localizePath(locale, "/effects")}>{copy.browseEffects}</Link>
        </div>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {previews.map(effect => <Link key={effect.slug} href={localizePath(locale, "/effects/" + effect.slug)} className="group overflow-hidden rounded-2xl border bg-card shadow-sm transition hover:border-primary/50 hover:shadow-md">
            <Image src={"/data/scenes/" + effect.slug + "-preview.webp"} alt={effect.name[locale]} width={640} height={360} className="aspect-video w-full object-cover" />
            <span className="block px-4 py-3 text-sm font-semibold group-hover:text-primary">{effect.name[locale]}</span>
          </Link>)}
        </div>
      </section>
      <section className="mx-auto mt-10 w-full max-w-4xl rounded-2xl border bg-card p-5 shadow-sm">
        <h2 className="text-lg font-bold">{copy.whatTitle}</h2>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">{copy.whatBody}</p>
      </section>
      <p className="text-center text-sm leading-6">{copy.freeNote.replace("{count}", String(trialLimit))}{" "}
        <Link className="font-medium text-primary underline" href={localizePath(locale, "/tools")}>{copy.browse}</Link>
      </p>
      <p className="mt-2 text-center text-sm leading-6 text-muted-foreground">
        {messages.commerce.purchaseNotice}{" "}
        <Link className="font-medium text-primary underline underline-offset-4" href={localizePath(locale, "/terms#digital-products")}>
          {messages.commerce.purchaseTerms}
        </Link>
      </p>
      <section className="mx-auto mt-10 w-full max-w-3xl">
        <h2 className="mb-3 text-xl font-bold">{copy.faq}</h2>
        {Object.values(copy.questions).map(({ title, body }) => (
          <details key={title} className="group border-b">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 py-4 font-semibold hover:text-primary">
              {title}<ChevronDown aria-hidden className="size-4 shrink-0 group-open:rotate-180" />
            </summary>
            <p className="pb-5 text-sm leading-6 text-muted-foreground">{body}</p>
          </details>
        ))}
      </section>
    </SiteShell>
  );
}
