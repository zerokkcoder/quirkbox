import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LinkDetail } from "@/components/nav/link-detail";
import { getMessages } from "@/lib/i18n";
import { getNavLinkById } from "@/lib/nav/db";
import { localizeLinkDetail } from "@/lib/nav/translate";
import { buildMetadata } from "@/lib/seo";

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
    ...buildMetadata({
      locale: "en",
      title: link.name,
      description: link.description || `${link.domain} · ${link.category}`,
      pathname: `/go/${id}`,
      keywords: [link.name, link.domain, link.category],
    }),
    robots: { index: true, follow: false },
  };
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const linkId = Number(id);
  if (!Number.isInteger(linkId) || linkId <= 0) notFound();

  return <LinkDetail id={linkId} locale="en" messages={getMessages("en")} />;
}
