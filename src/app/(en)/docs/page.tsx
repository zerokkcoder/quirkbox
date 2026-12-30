import { DocsPage, docsMetadata } from "@/features/effects/pages";

export const metadata = docsMetadata("en");

export default function Page() {
  return <DocsPage locale="en" />;
}
