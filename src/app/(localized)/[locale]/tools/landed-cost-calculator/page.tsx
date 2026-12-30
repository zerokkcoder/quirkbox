import { notFound } from "next/navigation";
import { connection } from "next/server";
import { LandedCostCalculatorPage } from "@/components/sections/landed-cost-calculator-page";
import { prefixedLocaleParams } from "@/i18n/routing";
import { assertPrefixedLocale, getMessages } from "@/lib/i18n";
import { buildMetadata } from "@/lib/seo";

export const instant = false;

export function generateStaticParams() {
  return prefixedLocaleParams;
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const locale = assertPrefixedLocale((await params).locale);
  if (!locale) return {};
  const messages = getMessages(locale);
  return buildMetadata({
    locale,
    title: messages.landedCostCalculator.seoTitle,
    description: messages.landedCostCalculator.description,
    pathname: "/tools/landed-cost-calculator",
    keywords: messages.landedCostCalculator.keywords,
  });
}

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const locale = assertPrefixedLocale((await params).locale);
  if (!locale) notFound();
  await connection();
  return <LandedCostCalculatorPage locale={locale} messages={getMessages(locale)} />;
}
