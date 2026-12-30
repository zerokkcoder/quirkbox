import { connection } from "next/server";
import { CookieBannerGeneratorPage } from "@/components/sections/cookie-banner-generator-page";
import { getMessages } from "@/lib/i18n";
import { buildMetadata } from "@/lib/seo";

const messages = getMessages("en");
export const instant = false;

export const metadata = buildMetadata({
  locale: "en",
  title: messages.cookieBannerGenerator.seoTitle,
  description: messages.cookieBannerGenerator.description,
  pathname: "/tools/cookie-banner-generator",
  keywords: messages.cookieBannerGenerator.keywords,
});

export default async function Page() {
  await connection();
  return <CookieBannerGeneratorPage locale="en" messages={messages} />;
}
