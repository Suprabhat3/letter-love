import type { Metadata } from "next";

// Someone's own letters. Never for search.
export const metadata: Metadata = {
  title: "My Letters | LetterLove",
  description: "The letters you have written.",
  robots: { index: false, follow: false },
};

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return children;
}
