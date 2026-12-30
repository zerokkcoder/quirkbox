import { RootDocument } from "@/components/shared/root-document";
import { rootMetadata } from "@/lib/root-metadata";
import "../globals.css";

export const metadata = { ...rootMetadata, openGraph: { ...rootMetadata.openGraph, locale: "zh_CN" } };

export default function ChineseAdminRootLayout({ children }: { children: React.ReactNode }) {
  return <RootDocument lang="zh">{children}</RootDocument>;
}
