/* eslint-disable @next/next/no-before-interactive-script-outside-document, @next/next/no-head-element */
// Next's lint rules identify root layouts by filename; this component is only rendered by the three root layouts.
import type { ReactNode } from "react";
import Script from "next/script";
import { Geist_Mono, Manrope } from "next/font/google";
import { siteConfig } from "@/config/site";
import { themeInitScript } from "@/lib/theme";

const manrope = Manrope({ variable: "--font-manrope", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

const structuredData = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: siteConfig.name,
  alternateName: siteConfig.nameZh,
  url: siteConfig.url,
  description: siteConfig.description,
  inLanguage: [...siteConfig.locales],
  publisher: {
    "@type": "Organization",
    name: siteConfig.name,
    alternateName: siteConfig.nameZh,
    url: siteConfig.url,
    logo: new URL("/brand.svg", siteConfig.url).href,
    contactPoint: { "@type": "ContactPoint", contactType: "customer support", email: siteConfig.contact },
  },
};

export function RootDocument({ lang, children }: { lang: "en" | "zh"; children: ReactNode }) {
  return (
    <html lang={lang} suppressHydrationWarning className={`${manrope.variable} ${geistMono.variable} h-full antialiased`}>
      <head>
        <Script id="theme-init" strategy="beforeInteractive" dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="flex min-h-full flex-col bg-background text-foreground">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, "\\u003c") }} />
        {children}
      </body>
    </html>
  );
}
