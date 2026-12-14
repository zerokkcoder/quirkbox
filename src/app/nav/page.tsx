import { NavPage } from "@/components/sections/nav-page";
import { getMessages } from "@/lib/i18n";
import { buildMetadata } from "@/lib/seo";

export const instant = false;

const messages = getMessages("en");

export const metadata = buildMetadata({
  locale: "en",
  title: messages.directory.title,
  description: messages.site.description,
  pathname: "/nav",
});

export default function Page() {
  return <NavPage locale="en" messages={messages} />;
}
