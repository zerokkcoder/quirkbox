import { connection } from "next/server";
import { MetadataRemoverPage } from "@/components/sections/metadata-remover-page";
import { getMessages } from "@/lib/i18n";
import { buildMetadata } from "@/lib/seo";

const messages = getMessages("en");
export const instant = false;

export const metadata = buildMetadata({
  locale: "en",
  title: messages.locationRemover.seoTitle,
  description: messages.locationRemover.description,
  pathname: "/tools/remove-location-from-photos",
  keywords: messages.locationRemover.keywords,
});

export default async function Page() {
  await connection();
  return <MetadataRemoverPage locale="en" messages={messages} pageKey="locationRemover" slug="remove-location-from-photos" mode="location" />;
}
