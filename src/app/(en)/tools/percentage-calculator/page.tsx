import { connection } from "next/server";
import { PercentageCalculatorPage } from "@/components/sections/percentage-calculator-page";
import { getMessages } from "@/lib/i18n";
import { buildMetadata } from "@/lib/seo";

const messages = getMessages("en");
export const instant = false;

export const metadata = buildMetadata({
  locale: "en",
  title: messages.percentageCalculator.seoTitle,
  description: messages.percentageCalculator.description,
  pathname: "/tools/percentage-calculator",
  keywords: messages.percentageCalculator.keywords,
});

export default async function Page() {
  await connection();
  return <PercentageCalculatorPage locale="en" messages={messages} />;
}
