import { connection } from "next/server";
import { LandedCostCalculatorPage } from "@/components/sections/landed-cost-calculator-page";
import { getMessages } from "@/lib/i18n";
import { buildMetadata } from "@/lib/seo";

const messages = getMessages("en");
export const instant = false;

export const metadata = buildMetadata({
  locale: "en",
  title: messages.landedCostCalculator.seoTitle,
  description: messages.landedCostCalculator.description,
  pathname: "/tools/landed-cost-calculator",
  keywords: messages.landedCostCalculator.keywords,
});

export default async function Page() {
  await connection();
  return <LandedCostCalculatorPage locale="en" messages={messages} />;
}
