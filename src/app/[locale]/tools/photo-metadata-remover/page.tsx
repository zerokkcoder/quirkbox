import { notFound } from "next/navigation";
import { connection } from "next/server";
import { MetadataRemoverPage } from "@/components/sections/metadata-remover-page";
import { prefixedLocaleParams } from "@/i18n/routing";
import { assertPrefixedLocale, getMessages } from "@/lib/i18n";
import { buildMetadata } from "@/lib/seo";

export const instant = false;
export function generateStaticParams() { return prefixedLocaleParams; }

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const locale = assertPrefixedLocale((await params).locale);
  if (!locale) return {};
  const messages = getMessages(locale);
  return buildMetadata({ locale, title: messages.metadataCleaner.seoTitle, description: messages.metadataCleaner.description, pathname: "/tools/photo-metadata-remover", keywords: messages.metadataCleaner.keywords });
}

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const locale = assertPrefixedLocale((await params).locale);
  if (!locale) notFound();
  await connection();
  return <MetadataRemoverPage locale={locale} messages={getMessages(locale)} pageKey="metadataCleaner" slug="photo-metadata-remover" mode="all" />;
}
