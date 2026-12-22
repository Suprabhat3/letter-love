"use client";

import { useCallback, useRef, useState, type CSSProperties } from "react";
import { track } from "@/lib/analytics";
import { sendReaction } from "@/lib/engagement-client";
import {
  ME_TOO,
  REACTIONS,
  totalReactions,
  type ReactionCounts,
  type ReactionEmoji,
} from "@/lib/reactions";
import type { SceneFamily } from "@/lib/scenes";

const TONES: Record<SceneFamily, { label: string; group: string; on: string; off: string; count: string }> = {
  christmas: {
    label: "text-indigo-100/75",
    group: "border-indigo-200/20 bg-white/5",
    on: "scale-105 bg-amber-300/25",
    off: "scale-100 pointer-fine:hover:bg-white/10 focus-visible:bg-white/10",
    count: "text-indigo-100/80",
  },
  "new-year": {
    label: "text-sky-100/75",
    group: "border-sky-200/20 bg-white/5",
    on: "scale-105 bg-sky-300/25",
    off: "scale-100 pointer-fine:hover:bg-white/10 focus-visible:bg-white/10",
    count: "text-sky-100/80",
  },
  diwali: {
    label: "text-amber-100/55",
    group: "border-amber-200/15 bg-white/4 shadow-[inset_0_1px_0_rgba(255,236,170,0.08)]",
    on: "scale-105 bg-amber-400/20 shadow-[inset_0_0_0_1px_rgba(252,211,77,0.55),0_0_18px_-4px_rgba(251,191,36,0.6)]",
    off: "scale-100 hover:bg-amber-200/10 focus-visible:bg-amber-200/10",
    count: "text-amber-100/75",
  },
  love: {
    label: "text-rose-100/55",
    group: "border-rose-200/15 bg-white/4 shadow-[inset_0_1px_0_rgba(255,228,234,0.08)]",
    on: "scale-105 bg-rose-400/20 shadow-[inset_0_0_0_1px_rgba(253,164,175,0.6),0_0_18px_-4px_rgba(244,114,182,0.6)]",
    off: "scale-100 hover:bg-rose-200/10 focus-visible:bg-rose-200/10",
    count: "text-rose-100/75",
  },
  confession: {
    label: "text-pink-100/55",
    group: "border-pink-200/15 bg-white/4 shadow-[inset_0_1px_0_rgba(255,228,240,0.08)]",
    on: "scale-105 bg-pink-400/20 shadow-[inset_0_0_0_1px_rgba(249,168,212,0.6),0_0_18px_-4px_rgba(249,128,170,0.6)]",
    off: "scale-100 hover:bg-pink-200/10 focus-visible:bg-pink-200/10",
    count: "text-pink-100/75",
  },
  // The birthday letter lands on a light, papery page, so its bar is light too.
  birthday: {
    label: "text-[#8a5a3c]/70",
    group: "border-[#e6c7a4]/80 bg-white/65 shadow-[0_8px_24px_-14px_rgba(150,80,40,0.45)]",
    on: "scale-105 bg-[#ffdcbc] shadow-[inset_0_0_0_1px_rgba(226,146,90,0.7),0_0_16px_-4px_rgba(255,170,110,0.7)]",
    off: "scale-100 hover:bg-[#fff1e2] focus-visible:bg-[#fff1e2]",
    count: "text-[#8a4a2c]/80",
  },
};

export interface ReactionBarProps {
  cardId: string;
  /** Server-rendered starting counts, so the bar never counts up from zero. */
  initialCounts: ReactionCounts;
  /** Which reactions this viewer already has on, learned from the view beacon. */
  mine: readonly ReactionEmoji[];
  /** Dark-backdrop styling for scene cards: gold for Diwali, rose for love. */
  tone?: SceneFamily;
  /** Lead with the confession's own answer, "Me too 🫣". */
  meToo?: boolean;
  onCounts?: (counts: ReactionCounts) => void;
}

/** One throwaway emoji drifting off a tapped button. */
interface Fly {
  id: number;
  emoji: string;
  /** Horizontal drift, so a double-tap does not produce two identical paths. */
  dx: number;
}

/**
 * Six taps, no account.
 *
 * The point of this is not the data — it is that a recipient who is moved by a
 * letter currently has nowhere to put that. A reaction is the smallest possible
 * gesture back, and it is also the thing that puts a notification-shaped number
 * on the sender's dashboard, which is what brings the sender back.
 *
 * Updates optimistically and reconciles against the server's reply. A reaction
 * that visibly lags a tap reads as broken on a slow connection, and this
 * audience is on one.
 */
export default function ReactionBar({
  cardId,
  initialCounts,
  mine,
  tone,
  meToo = false,
  onCounts,
}: ReactionBarProps) {
  const [counts, setCounts] = useState<ReactionCounts>(initialCounts);
  const [active, setActive] = useState<ReadonlySet<string>>(
    () => new Set(mine),
  );
  /**
   * In-flight requests, per emoji.
   *
   * This used to be a single `pending` string that blocked the *whole* bar
   * while any one request was open — so on the slow connections this audience
   * is actually on, the second tap of an enthusiastic double-reaction was
   * silently dropped. Locking only the emoji being toggled keeps the rest of
   * the bar live, and still stops one emoji's requests from racing each other.
   */
  const [pending, setPending] = useState<ReadonlySet<string>>(() => new Set());

  const [flies, setFlies] = useState<readonly Fly[]>([]);
  const flyId = useRef(0);

  const addFly = useCallback((emoji: string) => {
    const id = ++flyId.current;
    // Deterministic-enough spread without a random import; the id is the seed.
    const dx = ((id * 37) % 41) - 20;
    setFlies((prev) => [...prev, { id, emoji, dx }]);
    // Matches the .ll-react-fly duration. The node removes itself rather than
    // accumulating: an emotional card can collect a lot of taps.
    setTimeout(
      () => setFlies((prev) => prev.filter((f) => f.id !== id)),
      900,
    );
  }, []);

  const toggle = useCallback(
    async (emoji: ReactionEmoji) => {
      if (pending.has(emoji)) return;
      setPending((prev) => new Set(prev).add(emoji));

      const wasActive = active.has(emoji);
      const previous = counts[emoji] ?? 0;
      const optimistic = Math.max(0, previous + (wasActive ? -1 : 1));
      setCounts((prev) => ({ ...prev, [emoji]: optimistic }));
      setActive((prev) => {
        const next = new Set(prev);
        if (wasActive) next.delete(emoji);
        else next.add(emoji);
        return next;
      });

      if (!wasActive) {
        addFly(emoji);
        track("reaction_added", { card: cardId, emoji });
      }

      const result = await sendReaction(cardId, emoji);
      if (result) {
        // The server is the truth: another viewer may have reacted between the
        // render and this tap.
        setCounts(result.counts);
        onCounts?.(result.counts);
        setActive((prev) => {
          const next = new Set(prev);
          if (result.active) next.add(emoji);
          else next.delete(emoji);
          return next;
        });
      } else {
        // Roll the optimistic change back rather than leaving a number the
        // next visitor will not see.
        setCounts((prev) => ({ ...prev, [emoji]: previous }));
        setActive((prev) => {
          const next = new Set(prev);
          if (wasActive) next.add(emoji);
          else next.delete(emoji);
          return next;
        });
      }

      setPending((prev) => {
        const next = new Set(prev);
        next.delete(emoji);
        return next;
      });
    },
    [active, addFly, cardId, counts, pending, onCounts],
  );

  const total = totalReactions(counts);
  const night = tone ? TONES[tone] : null;

  const meTooOn = active.has(ME_TOO.emoji);
  const meTooCount = counts[ME_TOO.emoji] ?? 0;

  return (
    <div className="flex w-full flex-col items-center gap-2.5">
      {/* The answer a confession is actually waiting for, bigger than the
          rest and on its own line, so it reads as the question's answer. */}
      {meToo && (
        <button
          type="button"
          onClick={() => toggle(ME_TOO.emoji)}
          aria-pressed={meTooOn}
          className={`relative mb-1 flex items-center gap-2 rounded-full px-6 py-2.5 text-base font-semibold transition-[background-color,box-shadow,transform,color] duration-300 ease-out-strong active:scale-[0.95] active:duration-100 ${
            meTooOn
              ? "scale-105 bg-linear-to-r from-[#ffd6e2] via-[#ff9fbc] to-[#f0628f] text-[#3a0a22] shadow-[0_0_36px_-6px_rgba(249,128,170,0.85)]"
              : "border border-pink-200/35 bg-pink-300/10 text-pink-50 shadow-[0_0_24px_-10px_rgba(249,128,170,0.7)] hover:bg-pink-300/20"
          }`}
        >
          <span aria-hidden className="text-xl leading-none">
            {ME_TOO.emoji}
          </span>
          {meTooOn ? "You said me too" : ME_TOO.label}
          {meTooCount > 0 && (
            <span className={`text-xs font-medium tabular-nums ${meTooOn ? "text-[#3a0a22]/70" : "text-pink-100/70"}`}>
              {meTooCount}
            </span>
          )}
          {flies
            .filter((fly) => fly.emoji === ME_TOO.emoji)
            .flatMap((fly) =>
              ["💗", "🫣", "💞"].map((e, i) => (
                <span
                  key={`${fly.id}-${i}`}
                  aria-hidden
                  className="ll-react-fly text-xl"
                  style={{ "--ll-dx": `${fly.dx + (i - 1) * 26}px` } as CSSProperties}
                >
                  {e}
                </span>
              )),
            )}
        </button>
      )}
      <p
        className={`text-xs tracking-wide transition-colors duration-200 ${
          night ? night.label : "text-foreground/45"
        }`}
      >
        {total > 0
          ? `${total} ${total === 1 ? "reaction" : "reactions"}`
          : "Tap to react"}
      </p>

      <div
        role="group"
        aria-label="React to this letter"
        className={`flex flex-wrap items-center justify-center gap-1 rounded-full border p-1.5 backdrop-blur-sm ${
          night
            ? night.group
            : "border-white/60 bg-white/70 shadow-[0_2px_12px_-4px_rgba(0,0,0,0.12)]"
        }`}
      >
        {REACTIONS.map(({ emoji, label }) => {
          const on = active.has(emoji);
          const count = counts[emoji] ?? 0;
          return (
            <button
              key={emoji}
              type="button"
              onClick={() => toggle(emoji)}
              aria-label={label}
              aria-pressed={on}
              // A CSS transition, not `whileTap` — this is the most rapidly
              // re-triggered control on the page, and a transition retargets
              // from wherever the last tap left it instead of restarting.
              className={`relative flex items-center gap-1 rounded-full px-2.5 py-1.5 text-base transition-[background-color,box-shadow,transform] duration-200 ease-out-strong active:scale-[0.92] active:duration-100 ${
                on
                  ? night
                    ? night.on
                    : "scale-105 bg-pink-100 shadow-[inset_0_0_0_1px_var(--color-pink-300)]"
                  : night
                    ? night.off
                    : "scale-100 hover:bg-black/5 focus-visible:bg-black/5"
              }`}
            >
              <span aria-hidden>{emoji}</span>
              {count > 0 && (
                <span
                  className={`text-xs font-medium tabular-nums ${
                    night ? night.count : "text-foreground/60"
                  }`}
                >
                  {count}
                </span>
              )}

              {/* The tap's own confirmation, leaving from the button that was
                  tapped. Each is keyed on its tap, so nothing is ever
                  retargeted mid-flight — it plays once and unmounts. */}
              {flies
                .filter((fly) => fly.emoji === emoji)
                .map((fly) => (
                  <span
                    key={fly.id}
                    aria-hidden
                    className="ll-react-fly text-lg"
                    style={{ "--ll-dx": `${fly.dx}px` } as CSSProperties}
                  >
                    {fly.emoji}
                  </span>
                ))}
            </button>
          );
        })}
      </div>
    </div>
  );
}
