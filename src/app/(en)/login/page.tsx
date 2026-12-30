import { AccountPage, accountMetadata } from "@/components/sections/account-page";

export const instant = false;
export const metadata = accountMetadata("en", "login");

export default function Page() {
  return <AccountPage locale="en" login />;
}
