import { connection } from "next/server";
import { UnitConverterPage } from "@/components/sections/unit-converter-page";
import { getMessages } from "@/lib/i18n";
import { buildMetadata } from "@/lib/seo";

const messages = getMessages("en");
export const instant = false;

export const metadata = buildMetadata({
  locale: "en",
  title: messages.unitConverter.seoTitle,
  description: messages.unitConverter.description,
  pathname: "/tools/unit-converter",
  keywords: messages.unitConverter.keywords,
});

export default async function Page() {
  await connection();
  return <UnitConverterPage locale="en" messages={messages} />;
}
