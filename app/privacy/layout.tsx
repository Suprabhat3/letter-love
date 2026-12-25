import type { Metadata } from "next";

// The page is a client component, which cannot export metadata itself.
export const metadata: Metadata = {
  title: "Privacy Policy | LetterLove",
  description:
    "What LetterLove stores when you write, send or open a letter, who can see it, and what happens to it when you delete it.",
  alternates: { canonical: "/privacy" },
};

export default function PrivacyLayout({ children }: { children: React.ReactNode }) {
  return children;
}
