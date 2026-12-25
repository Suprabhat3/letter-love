"use client";

import Link from "next/link";
import { markSignupSource, track } from "@/lib/analytics";
import { cn } from "@/lib/utils";

/**
 * The line under a letter. It turns into a way in only once the letter has
 * been read, so nothing competes with the words before that.
 */
export default function MadeWith({ linked, className }: { linked: boolean; className?: string }) {
  return (
    <p className={cn("text-center font-serif text-sm italic", className)}>
      Made with LetterLove 💕
      {linked && (
        <>
          {" "}
          <Link
            href="/templates"
            onClick={() => {
              track("brand_click", { from: "letter" });
              markSignupSource("made_with");
            }}
            className="-my-3 inline-block py-3 underline underline-offset-4"
          >
            Write one of your own
          </Link>
        </>
      )}
    </p>
  );
}
