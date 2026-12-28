import Link from "next/link";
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
  return (
    <SiteShell locale={locale} messages={messages} pathname={localizePath(locale, "/pricing")}>
      <section className="mx-auto my-8 grid max-w-4xl gap-8 rounded-3xl border bg-card p-6 shadow-sm md:grid-cols-[2fr_3fr] md:p-9">
        <div className="flex flex-col gap-4">
          <Sparkles aria-hidden className="size-8 text-primary" />
          <h1 className="font-heading text-2xl font-bold">{copy.title}</h1>
          <p className="font-heading text-4xl font-bold tracking-tight">{`USD ${plan.usd}`}</p>
          <p className="text-sm leading-6 text-muted-foreground">{copy.description}</p>
          <PricingLink locale={locale} selling={selling} labels={messages.commerce} buy={copy.purchase} />
          {!selling && <p className="text-sm text-muted-foreground">{copy.preview}</p>}
        </div>
        <ul className="grid gap-4 text-sm leading-6">
          {plan.features.map(key => <li key={key} className="flex gap-3">
            <Check aria-hidden className="mt-1 size-4 shrink-0 text-primary" />{copy.features[key].replace("{count}", String(effects.length))}
          </li>)}
        </ul>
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
