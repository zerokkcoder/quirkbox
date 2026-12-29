import { PageHeader } from "@/components/shared/page-header";
import { SiteShell } from "@/components/shared/site-shell";
import { ToolPageIntro } from "@/components/shared/tool-page-intro";
import type { Locale } from "@/config/site";
import { TetrisGameTool } from "@/features/tetris-game/components/tetris-game-tool";
import { localizePath } from "@/i18n/navigation";
import type { Messages } from "@/lib/i18n";

export function TetrisGamePage({ locale, messages }: { locale: Locale; messages: Messages }) {
  return (
    <SiteShell locale={locale} messages={messages} pathname={localizePath(locale, "/tools/tetris-game")}>
      <div className="flex flex-col gap-8">
        <PageHeader eyebrow={messages.tools.tetrisGame.title} title={messages.tetrisGame.title} description={messages.tetrisGame.intro} />
        <ToolPageIntro locale={locale} pathname="/tools/tetris-game" title={messages.tetrisGame.title} intro={messages.tetrisGame.intro} howTo={messages.tetrisGame.howTo} howToLabel={messages.tools.howToTitle} />
        <TetrisGameTool labels={messages.tetrisGame} />
      </div>
    </SiteShell>
  );
}
