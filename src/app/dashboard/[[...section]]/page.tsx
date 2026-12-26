import { AccountPage, accountMetadata } from "@/components/sections/account-page";

export const instant = false;
export const metadata = accountMetadata("en", "dashboard");

export default async function Page({ params }: { params: Promise<{ section?: string[]  }> }) {
  return <AccountPage locale="en" section={(await params).section} />;
}
