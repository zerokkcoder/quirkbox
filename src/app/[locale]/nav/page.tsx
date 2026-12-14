import { notFound } from "next/navigation";
import { NavPage } from "@/components/sections/nav-page";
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
  const locale = assertPrefixedLocale((await params).locale);

  if (!locale) {
    return {};
  }

  const messages = getMessages(locale);

  return buildMetadata({
    locale,
    title: messages.directory.title,
    description: messages.site.description,
    pathname: "/nav",
  });
}

export default async function Page({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const locale = assertPrefixedLocale((await params).locale);

  if (!locale) {
    notFound();
  }

  return <NavPage locale={locale} messages={getMessages(locale)} />;
}
