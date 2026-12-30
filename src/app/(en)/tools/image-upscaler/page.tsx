import { connection } from "next/server";
import { UpscalerPage } from "@/components/sections/upscaler-page";
import { parseUpscalerState } from "@/features/upscaler/lib/plan";
import { getMessages } from "@/lib/i18n";
import { buildMetadata } from "@/lib/seo";

const messages = getMessages("en");
export const instant = false;

export const metadata = buildMetadata({
  locale: "en",
  title: messages.upscaler.seoTitle,
  description: messages.upscaler.description,
  pathname: "/tools/image-upscaler",
  keywords: messages.upscaler.keywords,
});

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const resolvedSearchParams = await searchParams;
  await connection();

  return (
    <UpscalerPage
      locale="en"
      messages={messages}
      initialState={parseUpscalerState(resolvedSearchParams)}
    />
  );
}
