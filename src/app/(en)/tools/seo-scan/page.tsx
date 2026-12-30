import { connection } from "next/server";
import { SeoScanPage } from "@/components/sections/seo-scan-page";
import { getMessages } from "@/lib/i18n";
import { buildMetadata } from "@/lib/seo";

const messages = getMessages("en");
export const instant = false;

export const metadata = buildMetadata({
  locale: "en",
  title: messages.seoScan.seoTitle,
  description: messages.seoScan.description,
  pathname: "/tools/seo-scan",
  keywords: messages.seoScan.keywords,
});

export default async function Page() {
  await connection();
  return <SeoScanPage locale="en" messages={messages} />;
}
