import { AccountPage, accountMetadata } from "@/components/sections/account-page";
import type { Search } from "@/features/billing/purchases";
import { notFound } from "next/navigation";
import { assertPrefixedLocale } from "@/lib/i18n";

export const instant = false;
export const metadata = accountMetadata("zh", "dashboard");

export default async function Page({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Search }) {
  const locale = assertPrefixedLocale((await params).locale);
  if (!locale) notFound();
  return <AccountPage locale={locale} section={["orders"]} result search={searchParams} />;
}
