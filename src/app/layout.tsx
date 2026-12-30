import type { Metadata } from "next";
import Script from "next/script";
import { Manrope, Geist_Mono } from "next/font/google";
import { siteConfig } from "@/config/site";
import { siteKeywords } from "@/lib/seo";
import { themeInitScript } from "@/lib/theme";
import "./globals.css";

const manrope = Manrope({
  variable: "--font-manrope",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.url),
  title: siteConfig.title,
  description: siteConfig.description,
  applicationName: siteConfig.name,
  keywords: siteKeywords("en"),
  robots: { index: true, follow: true },
  alternates: {
    canonical: "/",
    languages: {
      en: "/",
      "zh": "/zh",
    },
  },
  openGraph: {
    title: siteConfig.title,
    description: siteConfig.description,
    url: siteConfig.url,
    siteName: siteConfig.name,
    locale: "en_US",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: siteConfig.title,
    description: siteConfig.description,
  },
};

const structuredData = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: siteConfig.name,
  alternateName: siteConfig.nameZh,
  url: siteConfig.url,
  description: siteConfig.description,
  inLanguage: [...siteConfig.locales],
  publisher: {
    "@type": "Organization", name: siteConfig.name, alternateName: siteConfig.nameZh,
    url: siteConfig.url, logo: new URL("/brand.svg", siteConfig.url).href,
    contactPoint: { "@type": "ContactPoint", contactType: "customer support", email: siteConfig.contact },
  },
};

const localeInitScript = `try{var p=location.pathname;document.documentElement.lang=/^\/(?:zh(?:\/|$)|admin(?:\/|$))/.test(p)?'zh':'en'}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${manrope.variable} ${geistMono.variable} h-full antialiased`}
    >
      <head>
        <Script
          id="locale-init"
          strategy="beforeInteractive"
          dangerouslySetInnerHTML={{ __html: localeInitScript }}
        />
        <Script
          id="theme-init"
          strategy="beforeInteractive"
          dangerouslySetInnerHTML={{ __html: themeInitScript }}
        />
      </head>
      <body className="min-h-full bg-background text-foreground flex flex-col">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(structuredData).replace(/</g, "\\u003c"),
          }}
        />
        {children}
      </body>
    </html>
  );
}
