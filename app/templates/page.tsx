import type { Metadata } from "next";
import Gallery from "@/components/templates/Gallery";

export const metadata: Metadata = {
  title: "Letter Templates: Love, Birthday, Diwali, Sorry | LetterLove",
  description:
    "Pick a letter for a birthday, an apology, a festival or someone you miss. Each opens with a small scene they play, or in a classic envelope. All free.",
  // The filters live in the query string.
  alternates: { canonical: "/templates" },
};

export default function TemplatesPage() {
  return <Gallery />;
}
