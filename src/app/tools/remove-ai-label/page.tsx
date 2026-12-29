import { connection } from "next/server";
import { MetadataRemoverPage } from "@/components/sections/metadata-remover-page";
import { getMessages } from "@/lib/i18n";
import { buildMetadata } from "@/lib/seo";

const messages = getMessages("en");
export const instant = false;

export const metadata = buildMetadata({
  locale: "en",
  title: messages.aiLabelRemover.seoTitle,
  description: messages.aiLabelRemover.description,
  pathname: "/tools/remove-ai-label",
  keywords: messages.aiLabelRemover.keywords,
});

export default async function Page() {
  await connection();
  return <MetadataRemoverPage locale="en" messages={messages} pageKey="aiLabelRemover" slug="remove-ai-label" mode="ai" />;
}
