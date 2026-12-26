import { AccountPage, accountMetadata } from "@/components/sections/account-page";
import { notFound } from "next/navigation";
import { assertPrefixedLocale } from "@/lib/i18n";

export const instant = false;
export const metadata = accountMetadata("zh", "login");

export default async function Page({ params }: { params: Promise<{ locale: string;  }> }) {
  const locale = assertPrefixedLocale((await params).locale);
  if (!locale) notFound();
  return <AccountPage locale={locale} login />;
}
