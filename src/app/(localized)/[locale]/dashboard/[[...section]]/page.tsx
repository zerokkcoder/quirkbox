import { AccountPage, accountMetadata } from "@/components/sections/account-page";
import { notFound } from "next/navigation";
import { assertPrefixedLocale } from "@/lib/i18n";
import { prefixedLocaleParams } from "@/i18n/routing";

export const instant = false;
export function generateStaticParams() { return prefixedLocaleParams; }
export const metadata = accountMetadata("zh", "dashboard");

export default async function Page({ params, searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>>; params: Promise<{ locale: string; section?: string[]  }> }) {
  const locale = assertPrefixedLocale((await params).locale);
  if (!locale) notFound();
  return <AccountPage locale={locale} search={searchParams} section={(await params).section} />;
}
