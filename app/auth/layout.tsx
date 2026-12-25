import type { Metadata } from "next";

// An account page: nothing in it is meant for search. Its address can also
// carry a letter's id, in ?redirect=.
export const metadata: Metadata = {
  title: "Sign In | LetterLove",
  description: "Sign in to keep your letters in one place.",
  robots: { index: false, follow: false },
};

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return children;
}
