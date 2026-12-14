import { HomePage } from "@/components/sections/home-page";
import { siteConfig } from "@/config/site";
import { getMessages } from "@/lib/i18n";
import { buildMetadata } from "@/lib/seo";

export const metadata = {
  ...buildMetadata({
    locale: "en",
    title: siteConfig.title,
    description: siteConfig.description,
    pathname: "/",
  }),
  // Homepage is being rebuilt; keep it out of the index until real content lands.
  robots: { index: false },
};

export default function Page() {
  return <HomePage locale="en" messages={getMessages("en")} />;
}
