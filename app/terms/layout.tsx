import type { Metadata } from "next";

// The page is a client component, which cannot export metadata itself.
export const metadata: Metadata = {
  title: "Terms and Conditions | LetterLove",
  description:
    "The terms for using LetterLove: what you may write, who is responsible for a shared link, and what to check in a letter the AI drafted.",
  alternates: { canonical: "/terms" },
};

export default function TermsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
