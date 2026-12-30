import { connection } from "next/server";
import { AIRoiCalculatorPage } from "@/components/sections/ai-roi-calculator-page";
import { parseAIRoiState } from "@/features/ai-roi-calculator/lib/settings";
import { getMessages } from "@/lib/i18n";
import { buildMetadata } from "@/lib/seo";

const messages = getMessages("en");
export const instant = false;

export const metadata = buildMetadata({
  locale: "en",
  title: messages.aiRoiCalculator.seoTitle,
  description: messages.aiRoiCalculator.description,
  pathname: "/tools/ai-roi-calculator",
  keywords: messages.aiRoiCalculator.keywords,
});

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const resolvedSearchParams = await searchParams;
  await connection();

  return (
    <AIRoiCalculatorPage
      locale="en"
      messages={messages}
      initialState={parseAIRoiState(resolvedSearchParams)}
    />
  );
}
