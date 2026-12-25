import type { Metadata } from "next";
import { Playfair_Display, Dancing_Script, Inter } from "next/font/google";
import "./globals.css";
import Analytics from "@/components/Analytics";
import Providers from "@/components/Providers";
import { HOME_DESCRIPTION, HOME_TITLE, SITE_URL } from "@/lib/seo";

const playfair = Playfair_Display({
  variable: "--font-playfair",
  subsets: ["latin"],
});

const dancing = Dancing_Script({
  variable: "--font-dancing",
  subsets: ["latin"],
});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

// The defaults every page starts from. A page only sets its own title and
// description: Next copies them into the link preview, because there is
// deliberately no title or description under openGraph and twitter here. A page
// that defines `openGraph` itself replaces this one whole, image included.
//
// No canonical here either. Every page would inherit it and point at the
// homepage.
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: HOME_TITLE,
  description: HOME_DESCRIPTION,
  openGraph: {
    siteName: "LetterLove",
    type: "website",
    // One English version for everyone, written for India first. <html lang> is
    // plain "en", so nothing tells the rest of the world it isn't for them.
    locale: "en_IN",
    images: [
      {
        // JPEG, ~70KB: WhatsApp silently drops preview images over ~300KB,
        // and the PNG this replaced was 600KB.
        url: "/og-image.jpg",
        type: "image/jpeg",
        width: 1200,
        height: 630,
        alt: "A traveller holding out a letter through a train window. Send a letter they open by hand.",
      },
    ],
  },
  // The image comes from openGraph above.
  twitter: { card: "summary_large_image", creator: "@LetterLoveAI" },
  // Icons & Favicons
  icons: {
    icon: [
      { url: "/favicon-16x16.png", sizes: "16x16", type: "image/png" },
      { url: "/favicon-32x32.png", sizes: "32x32", type: "image/png" },
    ],
    apple: [
      { url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
    other: [
      {
        rel: "android-chrome-192x192",
        url: "/android-chrome-192x192.png",
      },
      {
        rel: "android-chrome-512x512",
        url: "/android-chrome-512x512.png",
      },
    ],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <link
          rel="apple-touch-icon"
          sizes="180x180"
          href="/apple-touch-icon.png"
        />
        <link
          rel="icon"
          type="image/png"
          sizes="32x32"
          href="/favicon-32x32.png"
        />
        <link
          rel="icon"
          type="image/png"
          sizes="16x16"
          href="/favicon-16x16.png"
        />
        <link rel="manifest" href="/manifest.webmanifest" />
        <Analytics />
      </head>
      <body
        className={`${inter.variable} ${playfair.variable} ${dancing.variable} antialiased`}
      >
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
