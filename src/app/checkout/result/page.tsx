import { AccountPage, accountMetadata } from "@/components/sections/account-page";
import type { Search } from "@/features/billing/purchases";

export const instant = false;
export const metadata = accountMetadata("en", "dashboard");

export default async function Page({ searchParams }: { searchParams: Search }) {
  return <AccountPage locale="en" section={["orders"]} result search={searchParams} />;
}
