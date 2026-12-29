import { notFound } from "next/navigation";
import { connection } from "next/server";
import { TetrisGamePage } from "@/components/sections/tetris-game-page";
import { prefixedLocaleParams } from "@/i18n/routing";
import { assertPrefixedLocale, getMessages } from "@/lib/i18n";
import { buildMetadata } from "@/lib/seo";

export const instant = false;
export function generateStaticParams() { return prefixedLocaleParams; }
export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const locale = assertPrefixedLocale((await params).locale);
  if (!locale) return {};
  const messages = getMessages(locale);
  return buildMetadata({ locale, title: messages.tetrisGame.seoTitle, description: messages.tetrisGame.description, pathname: "/tools/tetris-game", keywords: messages.tetrisGame.keywords });
}
export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const locale = assertPrefixedLocale((await params).locale);
  if (!locale) notFound();
  await connection();
  return <TetrisGamePage locale={locale} messages={getMessages(locale)} />;
}
