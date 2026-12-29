import { connection } from "next/server";
import { MetadataRemoverPage } from "@/components/sections/metadata-remover-page";
import { getMessages } from "@/lib/i18n";
import { buildMetadata } from "@/lib/seo";

const messages = getMessages("en");
export const instant = false;

export const metadata = buildMetadata({
  locale: "en",
  title: messages.metadataCleaner.seoTitle,
  description: messages.metadataCleaner.description,
  pathname: "/tools/photo-metadata-remover",
  keywords: messages.metadataCleaner.keywords,
});

export default async function Page() {
  await connection();
  return <MetadataRemoverPage locale="en" messages={messages} pageKey="metadataCleaner" slug="photo-metadata-remover" mode="all" />;
}
