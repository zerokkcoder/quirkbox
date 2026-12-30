import { connection } from "next/server";
import { SystemInformationPage } from "@/components/sections/system-information-page";
import { getMessages } from "@/lib/i18n";
import { buildMetadata } from "@/lib/seo";

const messages = getMessages("en");
export const instant = false;

export const metadata = buildMetadata({
  locale: "en",
  title: messages.systemInformation.seoTitle,
  description: messages.systemInformation.description,
  pathname: "/tools/system-information",
  keywords: messages.systemInformation.keywords,
});

export default async function Page() {
  await connection();
  return <SystemInformationPage locale="en" messages={messages} />;
}
