import { connection } from "next/server";
import { ImageToTextPage } from "@/components/sections/image-to-text-page";
import { getMessages } from "@/lib/i18n";
import { buildMetadata } from "@/lib/seo";

const messages = getMessages("en");
export const instant = false;

export const metadata = buildMetadata({
  locale: "en",
  title: messages.imageToText.seoTitle,
  description: messages.imageToText.description,
  pathname: "/tools/image-to-text",
  keywords: messages.imageToText.keywords,
});

export default async function Page() {
  await connection();

  return <ImageToTextPage locale="en" messages={messages} />;
}
