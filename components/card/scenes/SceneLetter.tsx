"use client";

import { forwardRef, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { FastForward } from "lucide-react";
import type { LetterSkin } from "./letterSkin";

/**
 * The letter a scene hands over to: the family's stationery (see LetterSkin)
 * and the words themselves arriving one at a time.
 *
 * Every word is in the DOM from the first render (opacity 0 until its turn),
 * so the paper is already its final size before the stream starts: nothing
 * reflows while someone is reading, and the envelope ceremony can measure the
 * sheet it has to fold.
 */

export type LetterMode = "hidden" | "stream" | "full";

/**
 * Pacing. ~380ms a word is ≈2.6 words/s on paper, but the pauses below land
 * on almost every sentence, so a real letter streams at about two words a
 * second — slow enough to read along with, never a wall of text in a blink.
 */
const WORD_MS = 380;
const COMMA_MS = 220;
const STOP_MS = 520;
const BLOCK_MS = 750;
const START_MS = 500;

interface Block {
  kind: "salutation" | "para" | "extra" | "closing" | "signature";
  words: string[];
  start: number;
}

function buildBlocks(skin: LetterSkin, to: string, petName: string | undefined, message: string, extra: string | undefined, from: string): Block[] {
  const raw: Omit<Block, "start">[] = [];
  const words = (s: string) => s.split(/\s+/).filter(Boolean);

  raw.push({ kind: "salutation", words: words(skin.salutation(to, petName)) });
  for (const para of message.split(/\n\s*\n|\n/)) {
    const w = words(para);
    if (w.length) raw.push({ kind: "para", words: w });
  }
  if (extra?.trim()) raw.push({ kind: "extra", words: words(extra) });
  raw.push({ kind: "closing", words: words(skin.closing) });
  raw.push({ kind: "signature", words: words(from || skin.signatureFallback) });

  let start = 0;
  return raw.map((b) => {
    const block = { ...b, start };
    start += b.words.length;
    return block;
  });
}

/** How long to wait *after* word `i` before showing the next one. */
function pauseAfter(word: string, endsBlock: boolean): number {
  if (endsBlock) return BLOCK_MS;
  if (/[.!?…।]["'”’)]*$/.test(word)) return WORD_MS + STOP_MS;
  if (/[,;:—–-]["'”’)]*$/.test(word)) return WORD_MS + COMMA_MS;
  return WORD_MS;
}

export interface SceneLetterProps {
  skin: LetterSkin;
  to: string;
  from: string;
  /** Love letters open on the pet name when there is one. */
  petName?: string;
  /** Birthday cards: shown by skins with a letterhead. */
  age?: string;
  year?: string;
  message: string;
  /** The framed line under the message (Diwali's wish, love's memory). */
  extra?: string;
  /** Body font class from the card's font choice. */
  bodyFont: string;
  mode: LetterMode;
  /** The stream reached the last word (or the reader asked for all of it). */
  onStreamEnd?: () => void;
  className?: string;
  style?: CSSProperties;
}

const SceneLetter = forwardRef<HTMLDivElement, SceneLetterProps>(function SceneLetter(
  { skin, to, from, petName, age, year, message, extra, bodyFont, mode, onStreamEnd, className = "", style },
  ref,
) {
  const blocks = useMemo(
    () => buildBlocks(skin, to, petName, message, extra, from),
    [skin, to, petName, message, extra, from],
  );
  const { Paper, Letterhead } = skin;
  const total = blocks.reduce((n, b) => n + b.words.length, 0);
  const flat = useMemo(() => blocks.flatMap((b) => b.words.map((w, i) => ({ w, end: i === b.words.length - 1 }))), [blocks]);

  // `shown` only matters while streaming; "full" and "hidden" ignore it, and
  // the parent remounts this component (via `key`) for every fresh stream.
  const [shown, setShown] = useState(0);
  const [skipped, setSkipped] = useState(false);
  const streaming = mode === "stream" && !skipped && shown < total;
  const visible = mode === "full" || skipped ? total : mode === "stream" ? shown : 0;

  const caretRef = useRef<HTMLSpanElement>(null);
  const userScrolledAt = useRef(0);
  const ended = useRef(false);

  useEffect(() => {
    if (!streaming) return;
    const prev = shown === 0 ? null : flat[shown - 1];
    const wait = prev ? pauseAfter(prev.w, prev.end) : START_MS;
    const t = setTimeout(() => setShown((n) => n + 1), wait);
    return () => clearTimeout(t);
  }, [streaming, shown, flat]);

  useEffect(() => {
    if (mode !== "stream" || ended.current) return;
    if (visible >= total) {
      ended.current = true;
      onStreamEnd?.();
    }
  }, [mode, visible, total, onStreamEnd]);

  // Follow the words down the page, but never fight the reader: any scroll
  // they make themselves pauses the follow for a few seconds.
  useEffect(() => {
    if (!streaming) return;
    const mark = () => (userScrolledAt.current = Date.now());
    window.addEventListener("wheel", mark, { passive: true });
    window.addEventListener("touchmove", mark, { passive: true });
    window.addEventListener("keydown", mark);
    return () => {
      window.removeEventListener("wheel", mark);
      window.removeEventListener("touchmove", mark);
      window.removeEventListener("keydown", mark);
    };
  }, [streaming]);

  useEffect(() => {
    if (!streaming || !caretRef.current) return;
    if (Date.now() - userScrolledAt.current < 3500) return;
    const r = caretRef.current.getBoundingClientRect();
    const limit = window.innerHeight * 0.72;
    if (r.bottom > limit) window.scrollBy({ top: r.bottom - window.innerHeight * 0.5, behavior: "smooth" });
  }, [shown, streaming]);

  const renderWords = (b: Block) =>
    b.words.map((w, i) => {
      const idx = b.start + i;
      const on = idx < visible;
      const isLast = streaming && idx === visible - 1;
      return (
        <span key={idx}>
          <span className={on ? "ll-word-in" : "inline-block opacity-0"}>{w}</span>
          {isLast && (
            <span ref={caretRef} aria-hidden className="relative inline-block w-0">
              <span className="ll-stream-caret absolute -right-3 bottom-[0.3em] h-2 w-2 rounded-full" />
            </span>
          )}{" "}
        </span>
      );
    });

  const plain = blocks.map((b) => b.words.join(" ")).join("\n\n");

  return (
    <div className={`relative w-full ${className}`} style={style}>
      <div
        ref={ref}
        className={`relative w-full overflow-hidden ${skin.paperShadow}`}
        style={{ borderRadius: skin.radius }}
      >
        <Paper />
        {Letterhead && <Letterhead age={age} year={year} />}

        {/* The text a screen reader gets, whole, from the start. */}
        <p className="sr-only">{plain}</p>

        <div
          aria-hidden
          className={`relative px-7 pb-16 text-[17px] leading-[1.85] sm:px-12 sm:text-lg ${bodyFont}`}
          style={{
            color: skin.ink,
            paddingTop: skin.padTop,
            ...(skin.pad && {
              paddingLeft: `max(${skin.pad.x + 14}px, 1.75rem)`,
              paddingRight: `max(${skin.pad.x + 14}px, 1.75rem)`,
              paddingBottom: skin.pad.bottom,
            }),
          }}
        >
          {blocks.map((b, bi) => {
            switch (b.kind) {
              case "salutation":
                return (
                  <p key={bi} className="mb-5 font-handwriting text-[1.9rem] leading-tight sm:text-4xl" style={{ color: skin.script }}>
                    {renderWords(b)}
                  </p>
                );
              case "para":
                return (
                  <p key={bi} className="mb-4 text-pretty">
                    {renderWords(b)}
                  </p>
                );
              case "extra":
                return (
                  <div key={bi} className="relative my-8 rounded-xl px-5 py-4 text-center" style={{ background: skin.extra.background, boxShadow: `inset 0 0 0 1px ${skin.extra.border}` }}>
                    <p
                      className={`mb-1 font-sans text-[10px] font-semibold uppercase tracking-[0.28em] transition-opacity duration-700 ${visible > b.start ? "opacity-100" : "opacity-0"}`}
                      style={{ color: skin.foil }}
                    >
                      {skin.extra.label}
                    </p>
                    <p className="font-serif text-lg italic sm:text-xl" style={{ color: skin.extra.text }}>
                      {renderWords(b)}
                    </p>
                  </div>
                );
              case "closing":
                return (
                  <p key={bi} className="mt-8 text-right italic opacity-80">
                    {renderWords(b)}
                  </p>
                );
              case "signature":
                return (
                  <p key={bi} className="text-right font-handwriting text-[2rem] leading-tight sm:text-4xl" style={{ color: skin.script }}>
                    {renderWords(b)}
                  </p>
                );
            }
          })}
        </div>
      </div>

      {streaming && (
        <button
          type="button"
          onClick={() => setSkipped(true)}
          className={`ll-rise-in fixed bottom-[max(1.25rem,env(safe-area-inset-bottom))] left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-full border px-4 py-2 text-xs font-medium tracking-wide shadow-lg backdrop-blur-md transition-[background-color,transform] duration-200 ease-out-strong active:scale-[0.97] ${skin.skipClass}`}
          style={{ "--ll-delay": "1500ms" } as CSSProperties}
        >
          <FastForward size={14} />
          Show the whole letter
        </button>
      )}
    </div>
  );
});

export default SceneLetter;
