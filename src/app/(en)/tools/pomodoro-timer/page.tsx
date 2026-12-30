import { connection } from "next/server";
import { PomodoroTimerPage } from "@/components/sections/pomodoro-timer-page";
import { getMessages } from "@/lib/i18n";
import { buildMetadata } from "@/lib/seo";

const messages = getMessages("en");
export const instant = false;

export const metadata = buildMetadata({
  locale: "en",
  title: messages.pomodoroTimer.seoTitle,
  description: messages.pomodoroTimer.description,
  pathname: "/tools/pomodoro-timer",
  keywords: messages.pomodoroTimer.keywords,
});

export default async function Page() {
  await connection();
  return <PomodoroTimerPage locale="en" messages={messages} />;
}
