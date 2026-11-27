import Navbar from "@/components/Navbar";
import HeroSection from "@/components/HeroSection";
import HowItWorks from "@/components/HowItWorks";
import OpeningScenes from "@/components/OpeningScenes";
import NextOccasions from "@/components/NextOccasions";
import YourTurn from "@/components/YourTurn";
import { DemoNameProvider } from "@/components/chapters/demoName";
import Footer from "@/components/Footer";

// Chapter 4 counts the days to the next occasions. The page is cached, and
// rebuilt at most every six hours so the server's day stays current (the
// browser corrects it after hydration anyway).
export const revalidate = 21600;

export default function Home() {
  const today = new Date().toISOString().slice(0, 10);
  return (
    <div className="min-h-screen font-sans">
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
