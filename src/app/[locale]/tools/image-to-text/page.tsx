import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ImageToTextPage } from "@/components/sections/image-to-text-page";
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
    title: messages.imageToText.seoTitle,
    description: messages.imageToText.description,
    pathname: "/tools/image-to-text",
    keywords: messages.imageToText.keywords,
  });
}

export default async function Page({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const resolvedParams = await params;
  const locale = assertPrefixedLocale(resolvedParams.locale);
  if (!locale) notFound();
  await connection();

  return <ImageToTextPage locale={locale} messages={getMessages(locale)} />;
}
