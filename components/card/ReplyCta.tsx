"use client";

import Link from "next/link";
import { markSignupSource, track } from "@/lib/analytics";
import { suggestReplyTemplate } from "@/lib/reply";
import type { SceneFamily } from "@/lib/scenes";

const TONES: Record<SceneFamily, { button: string; emoji: string; note: string }> = {
  christmas: {
    button: "bg-[#ffcf6b] text-[#3a1a08] pointer-fine:hover:bg-[#ffdd92]",
    emoji: "⭐",
    note: "text-indigo-100/70",
  },
  "new-year": {
    button: "bg-amber-200 text-indigo-950 pointer-fine:hover:bg-amber-100",
    emoji: "✨",
    note: "text-sky-100/70",
  },
  diwali: {
    button:
      "bg-linear-to-r from-amber-300 via-amber-400 to-orange-400 text-amber-950 shadow-[0_0_40px_-8px_rgba(251,191,36,0.75)] pointer-fine:hover:shadow-[0_0_56px_-6px_rgba(251,191,36,0.9)]",
    emoji: "🪔",
    note: "text-amber-100/45",
  },
  love: {
    button:
      "bg-linear-to-r from-[#f9c6cf] via-[#f39bb0] to-[#e46b8a] text-[#3b0a1a] shadow-[0_0_40px_-8px_rgba(244,114,182,0.75)] pointer-fine:hover:shadow-[0_0_56px_-6px_rgba(244,114,182,0.9)]",
    emoji: "💌",
    note: "text-rose-100/45",
  },
  confession: {
    button:
      "bg-linear-to-r from-[#ffd6e2] via-[#ff9fbc] to-[#f0628f] text-[#3a0a22] shadow-[0_0_40px_-8px_rgba(249,128,170,0.75)] pointer-fine:hover:shadow-[0_0_56px_-6px_rgba(249,128,170,0.9)]",
    emoji: "💌",
    note: "text-pink-100/45",
  },
  birthday: {
    button:
      "bg-linear-to-r from-[#ffe2b8] via-[#ffb98a] to-[#f78f7a] text-[#3d1608] shadow-[0_14px_34px_-12px_rgba(214,110,70,0.6)] pointer-fine:hover:shadow-[0_18px_44px_-12px_rgba(214,110,70,0.75)]",
    emoji: "🎂",
    note: "text-[#8a5a3c]/60",
  },
};

export interface ReplyCtaProps {
  cardId: string;
  templateId: string;
  /** Who wrote the letter being answered — the reply's recipient. */
  senderName?: string;
  /** Dark-backdrop styling for scene cards: gold for Diwali, rose for love. */
  tone?: SceneFamily;
}

/**
 * The growth engine, such as it is.
 *
 * Everything else in this phase measures the loop; this is the loop. A
 * recipient who has just finished reading something written for them is the
 * warmest non-user this product will ever have, and until now the page gave
 * them nothing to do with that. One button turns them into the next sender.
 *
 * The prefill happens on the other side, from `?replyTo=` — the names are
 * fetched there rather than passed through the URL so a link cannot be crafted
 * to put arbitrary text into someone's editor.
 */
export default function ReplyCta({
  cardId,
  templateId,
  senderName,
  tone,
}: ReplyCtaProps) {
  const night = tone ? TONES[tone] : null;
  const target = suggestReplyTemplate(templateId);
  const to = senderName?.trim();

  return (
    // No entrance animation of its own: CardView staggers this in with its
    // siblings, and a second delayed fade on top of that was making the button
    // arrive a beat after the row it belongs to.
    <div className="flex flex-col items-center gap-2">
      <Link
        href={`/templates/${target}?replyTo=${encodeURIComponent(cardId)}`}
        onClick={() => {
          track("reply_click", { card: cardId, template: target });
          // The recipient of a letter is a warm, emotionally primed non-user.
          // If they end up with an account, this is why.
          markSignupSource("reply");
        }}
        // `.btn-primary` already carries the hover lift, the press scale and
        // the hover gating; adding `hover:scale-[1.03]` here fought it.
        className={
          night
            ? `inline-block rounded-full px-7 py-3.5 text-base font-semibold transition-[transform,box-shadow] duration-200 ease-out-strong active:scale-[0.97] pointer-fine:hover:scale-[1.03] ${night.button}`
            : "btn-primary inline-block rounded-full px-7 py-3.5 text-base font-semibold shadow-lg"
        }
      >
        {to
          ? `Write back to ${to} ${night ? night.emoji : "💌"}`
          : `Reply with a letter ${night ? night.emoji : "💌"}`}
      </Link>
      <p className={`text-xs ${night ? night.note : "text-foreground/45"}`}>
        Takes two minutes. No account needed.
      </p>
    </div>
  );
}
