import Link from "next/link";
import { LanguagesIcon } from "lucide-react";
import { type Locale } from "@/config/site";
import { localizePath, stripLocalePrefix } from "@/i18n/navigation";

export function LanguageSwitcher({
  locale,
  pathname,
  label,
}: {
  locale: Locale;
  pathname: string;
  label: string;
}) {
  const basePath = stripLocalePrefix(pathname);
  const next = locale === "en" ? "zh" : "en";
  const nextName = next === "zh" ? "简体中文" : "English";

  return (
    <Link
      hrefLang={next}
      aria-label={label + ": " + nextName}
      title={label + ": " + nextName}
      href={localizePath(next, basePath)}
      className="flex size-9 shrink-0 items-center justify-center rounded-full border border-border/70 bg-background/70 text-muted-foreground transition-colors duration-150 ease-[var(--ease-out)] hover:bg-hover hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none active:scale-95"
    >
      <LanguagesIcon aria-hidden className="size-4" />
    </Link>
  );
}
