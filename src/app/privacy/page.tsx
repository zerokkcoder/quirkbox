import { LegalPage, legalMetadata } from "@/components/sections/legal-page";

export const metadata = legalMetadata("en", "privacy");

export default function Page() {
  return <LegalPage locale="en" policy="privacy" />;
}
