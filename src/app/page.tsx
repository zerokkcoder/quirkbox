import { HomePage } from "@/components/sections/home-page";
import { siteConfig } from "@/config/site";
import { getMessages } from "@/lib/i18n";
import { buildMetadata } from "@/lib/seo";

export const instant = false;

export const metadata = buildMetadata({
  locale: "en",
  title: siteConfig.title,
  description: siteConfig.description,
  pathname: "/",
});

export default function Page() {
  return <HomePage locale="en" messages={getMessages("en")} />;
}
