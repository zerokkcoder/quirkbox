import { connection } from "next/server";
import { WebsiteCarbonCalculatorPage } from "@/components/sections/website-carbon-calculator-page";
import { getMessages } from "@/lib/i18n";
import { buildMetadata } from "@/lib/seo";

const messages = getMessages("en");
export const instant = false;

export const metadata = buildMetadata({
  locale: "en",
  title: messages.websiteCarbonCalculator.seoTitle,
  description: messages.websiteCarbonCalculator.description,
  pathname: "/tools/website-carbon-calculator",
  keywords: messages.websiteCarbonCalculator.keywords,
});

export default async function Page() {
  await connection();
  return <WebsiteCarbonCalculatorPage locale="en" messages={messages} />;
}
