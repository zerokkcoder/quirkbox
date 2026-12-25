import { notFound } from "next/navigation";
import { connection } from "next/server";
import { PomodoroTimerPage } from "@/components/sections/pomodoro-timer-page";
import { prefixedLocaleParams } from "@/i18n/routing";
import { assertPrefixedLocale, getMessages } from "@/lib/i18n";
import { buildMetadata } from "@/lib/seo";

export const instant = false;

export function generateStaticParams() {
  return prefixedLocaleParams;
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const locale = assertPrefixedLocale((await params).locale);
  if (!locale) return {};
  const messages = getMessages(locale);
  return buildMetadata({
    locale,
    title: messages.pomodoroTimer.seoTitle,
    description: messages.pomodoroTimer.description,
    pathname: "/tools/pomodoro-timer",
    keywords: messages.pomodoroTimer.keywords,
  });
}

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const locale = assertPrefixedLocale((await params).locale);
  if (!locale) notFound();
  await connection();
  return <PomodoroTimerPage locale={locale} messages={getMessages(locale)} />;
}
