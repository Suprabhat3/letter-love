"use client";

import { useEffect, useId, useRef, useState, type CSSProperties } from "react";
import Link from "next/link";
import { useReducedMotion } from "motion/react";
import { Pencil } from "lucide-react";
import { TONES, DEFAULT_TONE, type ToneId } from "@/lib/tones";
import { SAMPLE_LETTERS, SAMPLE_MEMORY } from "./how/sampleLetters";
import { DEMO_FROM, useDemoName } from "./chapters/demoName";

/** Retyping is quicker than the hero's first letter: the visitor asked for it. */
const TYPE_MS = 14;
const MEMORY_QUESTION = "Pehli baar kab laga ki yeh special hai?";
const PETALS = [
  { x: "8%", delay: "0s", dur: "17s", size: 12 },
  { x: "22%", delay: "-6s", dur: "21s", size: 9 },
  { x: "41%", delay: "-11s", dur: "19s", size: 11 },
  { x: "58%", delay: "-3s", dur: "23s", size: 8 },
  { x: "74%", delay: "-14s", dur: "18s", size: 12 },
  { x: "90%", delay: "-8s", dur: "22s", size: 10 },
];

/**
 * Chapter 2, golden hour: "Tell us one small thing".
 *
 * The product, shown rather than described. The visitor names their person,
 * sees one of the real interview questions with an example answer, and taps
 * a tone: the same memory is rewritten in that voice, in Lucy, on the same
 * paper as the hero's letter. The letters are pre-written (no AI call).
 *
 * Two arrangements of the same parts (DESIGN.md §11):
 * - Desktop: the painted room fills the section. The heading is on the wall,
 *   the questions on a sheet lying on the desk, the letter on the empty spot.
 * - Phones: heading, the question as a taped note, then the window and desk
 *   with the letter lying on it. The name is edited on the letter itself and
 *   the tones ride in a bar pinned to the bottom of the screen, so every tap
 *   is seen landing on the letter.
 */
export default function HowItWorks() {
  const reduce = useReducedMotion() ?? false;
  const nameId = useId();
  const letterRef = useRef<HTMLDivElement>(null);
  const [name, setName] = useDemoName(); // shared with chapter 3, which spells it
  const [tone, setTone] = useState<ToneId>(DEFAULT_TONE);
  const [seen, setSeen] = useState(false);
  const [typed, setTyped] = useState(0);

  const letter = SAMPLE_LETTERS[tone];
  const toneInfo = TONES.find((t) => t.id === tone)!;
  const to = name.trim() || "you";

  // start writing the first time the letter is properly on screen
  useEffect(() => {
    const el = letterRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setSeen(true);
          io.disconnect();
        }
      },
      { threshold: 0.4 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // (re)write the letter whenever the tone changes
  useEffect(() => {
    if (!seen) return;
    const full = letter.body.length;
    if (reduce) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- reduced motion: show it all at once
      setTyped(full);
      return;
    }
    setTyped(0); // a new tone starts a fresh page
    const id = window.setInterval(() => {
      setTyped((n) => {
        if (n >= full) {
          window.clearInterval(id);
          return n;
        }
        return n + 1;
      });
    }, TYPE_MS);
    return () => window.clearInterval(id);
  }, [seen, letter, reduce]);

  const done = typed >= letter.body.length;

  const pickTone = (id: ToneId) => {
    // clear the page in the same render, so the old length never shows the new text
    if (!reduce) setTyped(0);
    setTone(id);
  };

  return (
    <section
      id="how-it-works"
      aria-labelledby="how-title"
      // `clip`, not `hidden`: hidden would make the section a scroll box and
      // break the phone's sticky tone bar
      className="ll-ch2 relative isolate overflow-clip scroll-mt-20 lg:min-h-svh"
    >
      {/* desktop: the painted room */}
      <div aria-hidden className="ll-ch2-art absolute inset-0 -z-10 hidden lg:block" />
      {/* phones: window light over the wall, above the painting */}
      <div aria-hidden className="ll-ch2-light absolute inset-x-0 top-0 h-[70svh] -z-10 lg:hidden" />
      {/* a few petals blown in through the open window */}
      <div aria-hidden className="ll-ch2-petals absolute inset-0 -z-10 pointer-events-none">
        {PETALS.map((p, i) => (
          <span
            key={i}
            className="ll-petal"
            style={
              {
                "--ll-x": p.x,
                "--ll-delay": p.delay,
                "--ll-duration": p.dur,
                width: p.size,
                height: p.size * 0.8,
              } as CSSProperties
            }
          />
        ))}
      </div>

      <div className="pt-20 lg:px-[5vw] lg:pt-28 lg:pb-[4vh] lg:min-h-svh lg:grid lg:grid-cols-[45%_55%]">
        {/* ── left: on the wall, the heading; on the desk, the questions ─── */}
        <div className="ll-rise px-6 lg:px-0 mx-auto max-w-[560px] lg:mx-0 lg:ml-[8vw] lg:max-w-[440px] flex flex-col">
          <div className="ll-wall-glow text-center lg:text-left">
            <p className="text-[13px] tracking-[0.2em] uppercase font-semibold text-[var(--ll-rose-600)]">
              How it works
            </p>
            <h2
              id="how-title"
              className="font-valty text-[40px] leading-[1.05] md:text-[56px] text-[var(--ll-ink-900)] mt-3 text-balance"
            >
              Tell us one <span className="text-[var(--ll-rose-600)]">small thing.</span>
            </h2>
            <p className="mt-4 text-[17px] md:text-[19px] leading-relaxed italic text-[var(--ll-ink-700)] text-pretty">
              No blank page. We ask a few tiny questions only you can answer, then write the letter in the voice you
              choose. Try it.
            </p>
          </div>

          {/* phones: the question, as a note taped to the wall */}
          <figure className="ll-note-m lg:hidden mt-8 mx-auto w-[88%] max-w-[380px]">
            <p className="text-[12px] tracking-[0.16em] uppercase font-semibold text-[var(--ll-ink-500)]">
              We ask things like
            </p>
            <figcaption className="text-[16px] font-semibold text-[var(--ll-ink-900)] mt-1.5">
              {MEMORY_QUESTION}
            </figcaption>
            <blockquote className="font-lucy text-[21px] leading-[28px] text-[var(--ll-ink-900)] mt-2">
              {SAMPLE_MEMORY}
            </blockquote>
          </figure>

          {/* desktop: the questions on a sheet of paper */}
          <ol className="ll-card-sheet hidden lg:block mt-8 space-y-5">
            {/* 1. their name */}
            <li>
              <label htmlFor={nameId} className="ll-step-label">
                <span className="ll-step-num">1</span> Their name
              </label>
              <input
                id={nameId}
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={20}
                autoComplete="off"
                spellCheck={false}
                placeholder="Aarohi, ya 'Jaan'"
                className="ll-input mt-3 w-full max-w-[300px]"
              />
            </li>

            {/* 2. one memory: a real question from the interview, with an example answer */}
            <li>
              <p className="ll-step-label">
                <span className="ll-step-num">2</span> One small memory
              </p>
              <figure className="mt-3 pl-10">
                <figcaption className="text-[15px] font-semibold text-[var(--ll-ink-900)]">
                  {MEMORY_QUESTION}
                </figcaption>
                <blockquote className="font-lucy text-[21px] leading-[28px] text-[var(--ll-ink-900)] mt-1.5">
                  {SAMPLE_MEMORY}
                </blockquote>
              </figure>
            </li>

            {/* 3. a tone */}
            <li>
              <fieldset>
                <legend className="ll-step-label">
                  <span className="ll-step-num">3</span> Pick a tone
                </legend>
                <ToneChips group="ll-tone-d" tone={tone} onPick={pickTone} className="mt-3 flex flex-wrap gap-2" />
                <p className="mt-2.5 text-[14px] italic text-[var(--ll-ink-500)]">{toneInfo.hint}</p>
              </fieldset>
            </li>
            <li className="text-[13px] text-[var(--ll-ink-500)] border-t border-[var(--ll-rose-100)] pt-4">
              This one is an example. Yours starts with your own memories.
            </li>
          </ol>
        </div>

        {/* ── right: the letter on the desk ─────────────────────────────────
            On phones this whole column is the painted window and desk: the
            art sits at the top and the wood carries on below it. */}
        <div className="ll-ch2-scene relative -mt-6 lg:mt-0 lg:flex lg:flex-col lg:items-center lg:justify-end">
          <div className="relative px-4 lg:px-0 flex flex-col items-center">
            <div
              ref={letterRef}
              className="ll-rise ll-paper relative w-full max-w-[420px] lg:w-[380px] flex flex-col"
            >
              <div className="flex items-start justify-between">
                <p className="text-[13px] tracking-[0.2em] uppercase text-[var(--ll-ink-500)] font-medium">
                  {toneInfo.label}
                </p>
                <div className="grid place-items-center w-[46px] h-[54px] border-2 border-dashed border-[var(--ll-rose-300)] rounded-[5px] bg-[var(--ll-rose-100)] rotate-[4deg]">
                  <span aria-hidden className="text-[22px] leading-none">
                    {toneInfo.emoji}
                  </span>
                </div>
              </div>

              <p className="font-valty text-[38px] md:text-[42px] leading-none text-[var(--ll-rose-600)] mt-1 break-words">
                Dear <span className="hidden lg:inline">{to}</span>
                {/* phones: the name is edited right here, on the letter */}
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={20}
                  autoComplete="off"
                  spellCheck={false}
                  placeholder="their name"
                  aria-label="Their name"
                  className="ll-name-inline lg:hidden"
                />
                ,
                <Pencil aria-hidden className="lg:hidden inline-block ml-2 w-4 h-4 align-middle text-[var(--ll-rose-300)]" />
              </p>

              {/* Every tone's text sits invisibly in the same cell, so the paper
                  is always as tall as the longest letter and never jumps. */}
              <div className="grid mt-4 font-lucy text-[21px] md:text-[22px] leading-[32px] md:leading-[34px] text-[var(--ll-ink-900)] whitespace-pre-line">
                {Object.values(SAMPLE_LETTERS).map((l, i) => (
                  <p key={i} aria-hidden className="invisible [grid-area:1/1]">
                    {l.body}
                  </p>
                ))}
                <p className="[grid-area:1/1]" aria-live="polite">
                  <span className="sr-only">{done ? letter.body : ""}</span>
                  <span aria-hidden>{letter.body.slice(0, typed)}</span>
                  {seen && !done && (
                    <span
                      aria-hidden
                      className="inline-block w-[2px] h-[22px] align-[-3px] ml-[2px] bg-[var(--ll-rose-500)]"
                    />
                  )}
                </p>
              </div>

              <div className="mt-auto pt-5 flex items-end justify-between gap-3">
                <div className="transition-opacity duration-500" style={{ opacity: done ? 1 : 0 }}>
                  <p className="font-lucy text-[20px] leading-none text-[var(--ll-ink-500)]">{letter.signoff}</p>
                  <p className="font-lucy text-[26px] leading-tight text-[var(--ll-rose-600)] mt-1">{DEMO_FROM}</p>
                </div>
                <Link href="/templates" className="ll-btn ll-btn-primary shrink-0 !px-5 !py-3 !text-[15px]">
                  Write yours
                </Link>
              </div>
            </div>

            {/* phones: the tones, pinned to the bottom of the screen while the
                letter is in view, then resting under it */}
            <fieldset className="ll-tone-bar lg:hidden">
              <legend className="sr-only">Pick a tone</legend>
              <ToneChips group="ll-tone-m" tone={tone} onPick={pickTone} className="grid grid-cols-3 gap-1.5" compact />
            </fieldset>
          </div>
        </div>
      </div>
    </section>
  );
}

/** The six tones as native radios drawn as chips: arrow keys and screen readers work as usual. */
function ToneChips({
  group,
  tone,
  onPick,
  className,
  compact,
}: {
  group: string;
  tone: ToneId;
  onPick: (id: ToneId) => void;
  className?: string;
  compact?: boolean;
}) {
  return (
    <div className={className}>
      {TONES.map((t) => (
        <label key={t.id} className={compact ? "ll-chip ll-chip-compact" : "ll-chip"}>
          <input
            type="radio"
            name={group}
            value={t.id}
            checked={tone === t.id}
            onChange={() => onPick(t.id)}
            className="sr-only"
          />
          <span aria-hidden>{t.emoji}</span>
          {t.label}
        </label>
      ))}
    </div>
  );
}
