import { notFound } from "next/navigation";
import { HomePage } from "@/components/sections/home-page";
import { prefixedLocaleParams } from "@/i18n/routing";
import { assertPrefixedLocale, getMessages } from "@/lib/i18n";
import { buildMetadata } from "@/lib/seo";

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

  if (!locale) {
    return {};
  }

  const messages = getMessages(locale);

  return {
    ...buildMetadata({
      locale,
      title: messages.site.title,
      description: messages.site.description,
      pathname: "/",
    }),
    // Homepage is being rebuilt; keep it out of the index until real content lands.
    robots: { index: false },
  };
}

export default async function Page({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const resolvedParams = await params;
  const locale = assertPrefixedLocale(resolvedParams.locale);

  if (!locale) {
    notFound();
  }

  return <HomePage locale={locale} messages={getMessages(locale)} />;
}
