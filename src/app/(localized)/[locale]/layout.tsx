import { notFound } from "next/navigation";
import { RootDocument } from "@/components/shared/root-document";
import { isPrefixedLocale } from "@/i18n/routing";
import { rootMetadata } from "@/lib/root-metadata";
import "../../globals.css";

export const metadata = rootMetadata;

export default async function LocalizedRootLayout({ params, children }: { params: Promise<{ locale: string }>; children: React.ReactNode }) {
  const { locale } = await params;
  if (!isPrefixedLocale(locale)) notFound();
  return <RootDocument lang={locale}>{children}</RootDocument>;
}
