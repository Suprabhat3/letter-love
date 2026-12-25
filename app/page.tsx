import type { Metadata } from "next";
import Navbar from "@/components/Navbar";
import HeroSection from "@/components/HeroSection";
import HowItWorks from "@/components/HowItWorks";
import OpeningScenes from "@/components/OpeningScenes";
import NextOccasions from "@/components/NextOccasions";
import YourTurn from "@/components/YourTurn";
import { DemoNameProvider } from "@/components/chapters/demoName";
import Footer from "@/components/Footer";
import JsonLd from "@/components/seo/JsonLd";
import { SITE_URL } from "@/lib/seo";

// Title, description and preview are the defaults in app/layout.tsx.
export const metadata: Metadata = { alternates: { canonical: "/" } };

// Chapter 4 counts the days to the next occasions. The page is cached, and
// rebuilt at most every six hours so the server's day stays current (the
// browser corrects it after hydration anyway).
export const revalidate = 21600;

export default function Home() {
  const today = new Date().toISOString().slice(0, 10);
  return (
    <div className="min-h-screen font-sans">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "WebSite",
              "@id": `${SITE_URL}/#website`,
              name: "LetterLove",
              url: SITE_URL,
              publisher: { "@id": `${SITE_URL}/#organization` },
            },
            {
              "@type": "Organization",
              "@id": `${SITE_URL}/#organization`,
              name: "LetterLove",
              url: SITE_URL,
              logo: `${SITE_URL}/android-chrome-512x512.png`,
            },
          ],
        }}
      />
      <Navbar />
      <main>
        <HeroSection />
        {/* the name typed into the demo letter carries through to the envelope
            posted in chapter 5 */}
        <DemoNameProvider>
          <HowItWorks />
          <OpeningScenes />
          <NextOccasions today={today} />
          <YourTurn />
        </DemoNameProvider>
      </main>
      <Footer night />
    </div>
  );
}
