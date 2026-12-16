import type { Metadata, Viewport } from "next";
import { GeistSans as geistSans } from "geist/font/sans";
import { GeistMono as geistMono } from "geist/font/mono";
import "./globals.css";
import Analytics from "@/components/Analytics";
import { ToastProvider } from "@/components/Toast";

import { base } from "@/lib/site";
const title = "HappyWan Movie Maker: Create Movies & Stories | 7Stories";
const description =
  "Make movies and stories with HappyWan: 45-second single-take scenes, up to 70 photo and video references and dialogue in dozens of languages. 7Stories is an authorized HappyWan reseller. See your price in US dollars before you create.";
const ogImage = {
  url: "/og-image.png",
  width: 1200,
  height: 630,
  alt: "7Stories - make movies and stories with HappyWan",
};
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#1d1611",
};
export const metadata: Metadata = {
  metadataBase: new URL(base),
  applicationName: "7Stories",
  manifest: "/site.webmanifest",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180" }],
  },
  title,
  description,
  openGraph: {
    type: "website",
    siteName: "7Stories",
    title,
    description,
    locale: "en_US",
    images: [ogImage],
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
    images: [ogImage],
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
                  logo: base + "/icon-512.png",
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
