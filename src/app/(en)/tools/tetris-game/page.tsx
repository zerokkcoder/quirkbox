import { connection } from "next/server";
import { TetrisGamePage } from "@/components/sections/tetris-game-page";
import { getMessages } from "@/lib/i18n";
import { buildMetadata } from "@/lib/seo";

const messages = getMessages("en");
export const instant = false;
export const metadata = buildMetadata({ locale: "en", title: messages.tetrisGame.seoTitle, description: messages.tetrisGame.description, pathname: "/tools/tetris-game", keywords: messages.tetrisGame.keywords });
export default async function Page() { await connection(); return <TetrisGamePage locale="en" messages={messages} />; }
