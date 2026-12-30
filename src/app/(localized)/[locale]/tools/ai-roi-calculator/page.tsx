import { notFound } from "next/navigation";
import { connection } from "next/server";
import { AIRoiCalculatorPage } from "@/components/sections/ai-roi-calculator-page";
import { parseAIRoiState } from "@/features/ai-roi-calculator/lib/settings";
import { prefixedLocaleParams } from "@/i18n/routing";
import { assertPrefixedLocale, getMessages } from "@/lib/i18n";
import { buildMetadata } from "@/lib/seo";

export const instant = false;

export function generateStaticParams() {
  return prefixedLocaleParams;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const resolvedParams = await params;
  const locale = assertPrefixedLocale(resolvedParams.locale);
  if (!locale) return {};

  const messages = getMessages(locale);
  return buildMetadata({
    locale,
    title: messages.aiRoiCalculator.seoTitle,
    description: messages.aiRoiCalculator.description,
    pathname: "/tools/ai-roi-calculator",
    keywords: messages.aiRoiCalculator.keywords,
  });
}

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const resolvedParams = await params;
  const locale = assertPrefixedLocale(resolvedParams.locale);
  if (!locale) notFound();

  const resolvedSearchParams = await searchParams;
  await connection();

  return (
    <AIRoiCalculatorPage
      locale={locale}
      messages={getMessages(locale)}
      initialState={parseAIRoiState(resolvedSearchParams)}
    />
  );
}
