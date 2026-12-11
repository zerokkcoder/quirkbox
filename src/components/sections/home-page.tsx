import { NavDirectory } from "@/components/nav/nav-directory";
import { SiteShell } from "@/components/shared/site-shell";
import type { Locale } from "@/config/site";
import { localizePath } from "@/i18n/navigation";
import type { Messages } from "@/lib/i18n";
import { getNavTree } from "@/lib/nav/db";
import { localizeNavTree } from "@/lib/nav/translate";

export async function HomePage({ locale, messages }: { locale: Locale; messages: Messages }) {
  const domains = await localizeNavTree(await getNavTree(), locale);

  return (
    <SiteShell
      locale={locale}
      messages={messages}
      pathname={localizePath(locale, "/")}
      flush
    >
      <NavDirectory
        domains={domains}
        label={messages.directory.title}
        goPrefix={localizePath(locale, "/go")}
      />
    </SiteShell>
  );
}
