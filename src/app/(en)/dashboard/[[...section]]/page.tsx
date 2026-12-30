import { AccountPage, accountMetadata } from "@/components/sections/account-page";

export const instant = false;
export const metadata = accountMetadata("en", "dashboard");

export default async function Page({ params, searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>>; params: Promise<{ section?: string[]  }> }) {
  return <AccountPage locale="en" search={searchParams} section={(await params).section} />;
}
