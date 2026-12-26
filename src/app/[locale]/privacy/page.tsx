import { notFound } from "next/navigation";
import { LegalPage, legalMetadata } from "@/components/sections/legal-page";
import { prefixedLocaleParams } from "@/i18n/routing";
import { assertPrefixedLocale } from "@/lib/i18n";

export const instant = false;
type Props = { params: Promise<{ locale: string }> };

export function generateStaticParams() {
  return prefixedLocaleParams;
}

export async function generateMetadata({ params }: Props) {
  const locale = assertPrefixedLocale((await params).locale);
  if (!locale) notFound();
  return legalMetadata(locale, "privacy");
}

export default async function Page({ params }: Props) {
  const locale = assertPrefixedLocale((await params).locale);
  if (!locale) notFound();
  return <LegalPage locale={locale} policy="privacy" />;
}
