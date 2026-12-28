import { cacheTag } from "next/cache";
import { db } from "@/lib/db";
import Link from "next/link";
import { ArrowRight, Check, ChevronDown, Compass, Layers, Sparkles } from "lucide-react";
import { Harbor } from "@/components/shared/harbor";
import { SiteShell } from "@/components/shared/site-shell";
import { buttonVariants } from "@/components/ui/button";
import { plans, trialLimit } from "@/config/plans";
import { PricingLink } from "@/features/billing/checkout-button";
import { checkoutEnabled } from "@/features/billing/checkout";
import { effects } from "@/features/effects/catalog";
import { EffectCard } from "@/features/effects/gallery";
import { siteConfig, type Locale } from "@/config/site";
import { localizePath } from "@/i18n/navigation";
import { getMessages } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { buildMetadata } from "@/lib/seo";

export function pricingMetadata(locale: Locale) {
  const { title, description } = getMessages(locale).pricing;
  return buildMetadata({ locale, title, description, pathname: "/pricing" });
}

const icons = { Free: Compass, Pro: Sparkles, Business: Layers };

async function freePlanCopy() {
  "use cache";
  cacheTag("free-plan");
  return db.paidPlan.findUnique({ where: { name: "Free" },
    select: { description: true, descriptionZh: true, benefits: true, benefitsZh: true } });
}

export async function PricingPage({ locale }: { locale: Locale }) {
  const selling = process.env.NODE_ENV === "production" && checkoutEnabled();
  const freePlan = await freePlanCopy();
  const intro = locale === "zh" ? freePlan?.descriptionZh : freePlan?.description;
  const benefits = locale === "zh" ? freePlan?.benefitsZh : freePlan?.benefits;
  const messages = getMessages(locale);
  const copy = messages.pricing;
  return (
    <SiteShell locale={locale} messages={messages} pathname={localizePath(locale, "/pricing")}>
      <Harbor className="account-hero px-6 py-6 sm:px-10 sm:py-9">
        <div className="grid gap-3 md:w-1/2">
          <h1 className="font-heading text-3xl font-bold tracking-tight sm:text-4xl">{copy.title}</h1>
          <p className="max-w-lg text-[15px] leading-6">{copy.description}</p>
        </div>
      </Harbor>
      <div className="mt-6 grid gap-4 md:grid-cols-3">
        {plans.map(({ name, billing, usd, features }) => {
          const Icon = icons[name];
          const free = billing === "free";
          const items = free && benefits ? benefits.split("\n") :
            features.map(key => copy.features[key].replace("{count}", String(trialLimit)));
          return (
            <section key={name} className="flex min-w-0 flex-col gap-5 rounded-3xl border bg-card p-5 shadow-sm lg:p-7">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Icon aria-hidden className={cn("size-10 rounded-xl p-2", {
                  Free: "bg-teal-500/10 text-teal-700 dark:text-teal-300",
                  Pro: "bg-primary/10 text-primary",
                  Business: "bg-violet-500/10 text-violet-700 dark:text-violet-300",
                }[name])} />
                <span className={cn("rounded-full px-3 py-1 text-xs font-semibold", free || selling
                  ? "bg-teal-500/10 text-teal-700 dark:text-teal-300"
                  : "bg-muted text-muted-foreground")}>{free || selling ? copy.live : copy.planned}</span>
              </div>
              <div>
                <h2 className="font-heading text-2xl font-bold tracking-tight">{name}</h2>
                <p className="mt-1 text-sm font-medium text-muted-foreground">{free ? copy[billing] : `USD ${usd} · ${copy[billing]}`}</p>
              </div>
              {free && intro && <p className="break-words text-sm leading-6 text-muted-foreground">{intro}</p>}
              <ul className="grid gap-3 border-t pt-5 text-sm leading-6">
                {items.map((feature, i) => (
                  <li key={i} className="flex gap-2 break-words">
                    <Check aria-hidden className="mt-1 size-4 shrink-0 text-primary" />
                    {feature}
                  </li>
                ))}
              </ul>
              {free ? <Link href={localizePath(locale, "/tools")} className={buttonVariants({ className: "mt-auto h-11 rounded-xl" })}>
                {copy.browse}<ArrowRight aria-hidden />
              </Link> : <PricingLink name={name} locale={locale} selling={selling} labels={messages.commerce} buy={copy.purchase} />}
            </section>
          );
        })}
      </div>
      <p className="mt-4 text-center text-sm leading-6 text-muted-foreground">{selling ? copy.validity : copy.preview}</p>
      <p className="mt-2 text-center text-sm leading-6 text-muted-foreground">
        {messages.commerce.purchaseNotice}{" "}
        <Link className="font-medium text-primary underline underline-offset-4" href={localizePath(locale, "/terms#digital-products")}>
          {messages.commerce.purchaseTerms}
        </Link>
      </p>
      <details className="mt-5 rounded-2xl border bg-card px-4 sm:px-6">
        <summary className="cursor-pointer py-4 font-semibold">{copy.compare}</summary>
        <div className="mb-4 overflow-x-auto">
          <table className="w-full min-w-[36rem] text-left text-sm">
            <thead><tr><th scope="col" className="py-3">{copy.feature}</th>
              {plans.map(plan => <th scope="col" className="px-3" key={plan.name}>{plan.name}</th>)}
            </tr></thead>
            <tbody>{Object.values(copy.comparison).map(([label, ...cells]) =>
              <tr key={label} className="border-t">
                <th scope="row" className="py-3 font-medium">{label}</th>
                {cells.map((cell, i) => <td key={i} className="px-3 py-3 text-muted-foreground">{cell.replace("{count}", String(trialLimit))}</td>)}
              </tr>)}</tbody>
          </table>
        </div>
      </details>
      {siteConfig.effectsGallery && <section id="effects" className="mt-10 scroll-mt-24">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-bold">{copy.effects}</h2>
          <Link href={localizePath(locale, "/effects")} className="flex items-center gap-1 text-sm font-semibold text-primary hover:underline">
            {messages.effects.library}<ArrowRight size={16} />
          </Link>
        </div>
        <p className="mt-1 text-sm text-muted-foreground">{copy.tryEffects}</p>
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {effects.filter(item => item.tier !== "demo").map(item => <EffectCard key={item.slug} item={item} locale={locale} labels={messages.effects} />)}
        </div>
      </section>}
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
