import { connection } from "next/server";
import { SnakeGamePage } from "@/components/sections/snake-game-page";
import { getMessages } from "@/lib/i18n";
import { buildMetadata } from "@/lib/seo";

const messages = getMessages("en");
export const instant = false;

export const metadata = buildMetadata({
  locale: "en",
  title: messages.snakeGame.seoTitle,
  description: messages.snakeGame.description,
  pathname: "/tools/snake-game",
  keywords: messages.snakeGame.keywords,
});

export default async function Page() {
  await connection();
  return <SnakeGamePage locale="en" messages={messages} />;
}
