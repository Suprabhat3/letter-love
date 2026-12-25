import type { Metadata } from "next";

// The page is a client component, which cannot export metadata itself.
export const metadata: Metadata = {
  title: "Contact | LetterLove",
  description:
    "A question, some feedback or a problem with a letter? Write to the person who makes LetterLove by email, or on X, LinkedIn and GitHub.",
  alternates: { canonical: "/contact" },
};

export default function ContactLayout({ children }: { children: React.ReactNode }) {
  return children;
}
