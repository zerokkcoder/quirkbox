import { PageHeader } from "@/components/shared/page-header";
import { SiteShell } from "@/components/shared/site-shell";
import { ToolPageIntro } from "@/components/shared/tool-page-intro";
import type { Locale } from "@/config/site";
import { SnakeGameTool } from "@/features/snake-game/components/snake-game-tool";
import { localizePath } from "@/i18n/navigation";
import type { Messages } from "@/lib/i18n";

export function SnakeGamePage({ locale, messages }: { locale: Locale; messages: Messages }) {
  return (
    <SiteShell locale={locale} messages={messages} pathname={localizePath(locale, "/tools/snake-game")}>
      <div className="flex flex-col gap-8">
        <PageHeader eyebrow={messages.tools.snakeGame.title} title={messages.snakeGame.title} description={messages.snakeGame.intro} />
        <ToolPageIntro
          locale={locale}
          pathname="/tools/snake-game"
          title={messages.snakeGame.title}
          intro={messages.snakeGame.intro}
          howTo={messages.snakeGame.howTo}
          howToLabel={messages.tools.howToTitle}
        />
        <SnakeGameTool labels={messages.snakeGame} />
      </div>
    </SiteShell>
  );
}
