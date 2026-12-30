import { connection } from "next/server";
import { CountdownTimerGeneratorPage } from "@/components/sections/countdown-timer-generator-page";
import { getMessages } from "@/lib/i18n";
import { buildMetadata } from "@/lib/seo";

const messages = getMessages("en");
export const instant = false;

export const metadata = buildMetadata({
  locale: "en",
  title: messages.countdownTimerGenerator.seoTitle,
  description: messages.countdownTimerGenerator.description,
  pathname: "/tools/countdown-timer-generator",
  keywords: messages.countdownTimerGenerator.keywords,
});

export default async function Page() {
  await connection();
  return <CountdownTimerGeneratorPage locale="en" messages={messages} />;
}
