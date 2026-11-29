import { connection } from "next/server";
import { ResumeAtsCheckerPage } from "@/components/sections/resume-ats-checker-page";
import { getMessages } from "@/lib/i18n";
import { buildMetadata } from "@/lib/seo";

const messages = getMessages("en");
export const instant = false;

export const metadata = buildMetadata({
  locale: "en",
  title: messages.resumeAtsChecker.seoTitle,
  description: messages.resumeAtsChecker.description,
  pathname: "/tools/resume-ats-checker",
  keywords: messages.resumeAtsChecker.keywords,
});

export default async function Page() {
  await connection();
  return <ResumeAtsCheckerPage locale="en" messages={messages} />;
}
