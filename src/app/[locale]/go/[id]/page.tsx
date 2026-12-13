import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { LinkDetail } from "@/components/nav/link-detail";
import { assertPrefixedLocale, getMessages } from "@/lib/i18n";
import { getNavLinkById } from "@/lib/nav/db";
import { buildMetadata } from "@/lib/seo";

export const instant = false;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}): Promise<Metadata> {
  await connection();
  const { locale: rawLocale, id } = await params;
  const locale = assertPrefixedLocale(rawLocale);
  if (!locale) return {};
  const link = await getNavLinkById(Number(id), locale);
  if (!link) return {};

  return {
    ...buildMetadata({
      locale,
      title: link.name,
      description: link.description || `${link.domain} · ${link.category}`,
      pathname: `/go/${id}`,
      keywords: [link.name, link.domain, link.category],
    }),
    robots: { index: true, follow: false },
  };
}

export default async function Page({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  await connection();
  const { locale: rawLocale, id } = await params;
  const locale = assertPrefixedLocale(rawLocale);
  const linkId = Number(id);
  if (!locale || !Number.isInteger(linkId) || linkId <= 0) notFound();

  return <LinkDetail id={linkId} locale={locale} messages={getMessages(locale)} />;
}
