import { notFound } from "next/navigation";
import { EffectsPage, effectsMetadata } from "@/features/effects/pages";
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
  return effectsMetadata(locale);
}

export default async function Page({ params }: Props) {
  const locale = assertPrefixedLocale((await params).locale);
  if (!locale) notFound();
  return <EffectsPage locale={locale} />;
}
