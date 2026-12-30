import { connection } from "next/server";
import { EmojiFaviconGeneratorPage } from "@/components/sections/emoji-favicon-generator-page";
import { getMessages } from "@/lib/i18n";
import { buildMetadata } from "@/lib/seo";

const messages = getMessages("en");
export const instant = false;

export const metadata = buildMetadata({
  locale: "en",
  title: messages.emojiFaviconGenerator.seoTitle,
  description: messages.emojiFaviconGenerator.description,
  pathname: "/tools/emoji-favicon-generator",
  keywords: messages.emojiFaviconGenerator.keywords,
});

export default async function Page() {
  await connection();
  return <EmojiFaviconGeneratorPage locale="en" messages={messages} />;
}
