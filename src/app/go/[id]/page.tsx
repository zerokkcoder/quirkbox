import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LinkDetail } from "@/components/nav/link-detail";
import { siteConfig } from "@/config/site";
import { getMessages } from "@/lib/i18n";
import { getNavLinkById } from "@/lib/nav/db";
import { localizeLinkDetail } from "@/lib/nav/translate";

export const instant = false;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const stored = await getNavLinkById(Number(id));
  const link = stored ? await localizeLinkDetail(stored, "en") : null;
  if (!link) return {};

  return {
    title: `${link.name} | ${siteConfig.name}`,
    description: link.description || `${link.domain} · ${link.category}`,
    alternates: { canonical: `/go/${id}` },
    robots: { index: true, follow: false },
  };
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const linkId = Number(id);
  if (!Number.isInteger(linkId) || linkId <= 0) notFound();

  return <LinkDetail id={linkId} locale="en" messages={getMessages("en")} />;
}
