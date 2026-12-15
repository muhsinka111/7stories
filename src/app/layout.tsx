import type { Metadata } from "next";
import { GeistSans as geistSans } from "geist/font/sans";
import { GeistMono as geistMono } from "geist/font/mono";
import "./globals.css";
import Analytics from "@/components/Analytics";
import { ToastProvider } from "@/components/Toast";

import { base } from "@/lib/site";
const title = "AI Movie Maker From Photos & Short Film Ideas | 7Stories";
const description =
  "Turn photos and family memories into short movies with AI. Watch examples, try a scene prompt and see your price in US dollars before you create.";
export const metadata: Metadata = {
  metadataBase: new URL(base),
  title,
  description,
  openGraph: {
    type: "website",
    siteName: "7Stories",
    title,
    description,
    locale: "en_US",
    images: [
      {
        url: "/films/crossroads.webp",
        alt: "Two cars meet at a desert traffic light in Desert Detour",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
    images: ["/films/crossroads.webp"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-video-preview": -1,
    },
  },
};
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en-US"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <head>
        {/* Structured data — WebSite + Organization */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@graph": [
                {
                  "@type": "WebSite",
                  name: "7Stories",
                  url: base,
                  inLanguage: "en-US",
                },
                {
                  "@type": "Organization",
                  name: "7Stories",
                  url: base,
                  logo: base + "/logo.svg",
                },
              ],
            }),
          }}
        />
      </head>
      <body className="min-h-full flex flex-col">
        <ToastProvider>{children}</ToastProvider>
        <Analytics />
      </body>
    </html>
  );
}
