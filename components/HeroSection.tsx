"use client";

import { useEffect, useRef, useState } from "react";
import { preload } from "react-dom";
import Link from "next/link";
import { useReducedMotion } from "motion/react";
import { ChevronDown } from "lucide-react";
import { SparklesIcon } from "./SparklesIcon";
import HeroLetter, { LETTER_BODY } from "./hero/HeroLetter";
import { supportsHtmlInCanvas } from "@/lib/html-in-canvas";

const TYPE_MS = 26;

/** Where the letter lives: drawn into the canvas, or laid over it. */
type LetterMode = "canvas" | "dom";

// The canvas opts in to HTML-in-Canvas. `layoutsubtree` is the pre-157 name;
// it's harmless where the current `content="drawable"` is understood.
const DRAWABLE_CANVAS = { content: "drawable", layoutsubtree: "" } as Record<string, string>;

/**
 * The hero: a spring afternoon under a cherry tree, painted in code (see
 * hero/scene.ts and DESIGN.md §6–8). The section is tall and its stage is
 * sticky. While it's pinned, scrolling plays the letter story: the mailbox
 * flag pops up, an envelope floats out on the wind, its seal breaks, and the
 * letter rises and writes itself.
 */
export default function HeroSection() {
  // the painted backdrop is the first thing anyone sees: fetch it early
  preload("/hero-background.webp", { as: "image", fetchPriority: "high" });
  const reduce = useReducedMotion() ?? false;
  const sectionRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const letterRef = useRef<HTMLDivElement>(null);
  const copyRef = useRef<HTMLDivElement>(null);
  const cueRef = useRef<HTMLDivElement>(null);

  // null until we know what this browser can do. The server renders the
  // letter inside the canvas, so its words are in the HTML either way.
  const [mode, setMode] = useState<LetterMode | null>(null);
  const [writing, setWriting] = useState(false);
  const [typed, setTyped] = useState(0);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- feature detection needs the DOM
    setMode(supportsHtmlInCanvas() ? "canvas" : "dom");
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const stage = stageRef.current;
    const section = sectionRef.current;
    if (!mode || !canvas || !stage || !section) return;
    let scene: { destroy(): void } | null = null;
    let cancelled = false;
    import("./hero/scene").then(({ createHeroScene }) => {
      if (cancelled) return;
      scene = createHeroScene({
        canvas,
        stage,
        section,
        letter: () => letterRef.current,
        drawable: mode === "canvas",
        reduced: reduce,
        copy: () => copyRef.current,
        cue: () => cueRef.current,
        onLetterOpen: () => setWriting(true),
        onDrawableFailed: () => setMode("dom"),
      });
    });
    return () => {
      cancelled = true;
      scene?.destroy();
    };
  }, [mode, reduce]);

  // the words arrive once the letter is out
  useEffect(() => {
    if (!writing) return;
    if (reduce) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- reduced motion: show it all at once
      setTyped(LETTER_BODY.length);
      return;
    }
    const id = window.setInterval(() => {
      setTyped((n) => {
        if (n >= LETTER_BODY.length) {
          window.clearInterval(id);
          return n;
        }
        return n + 1;
      });
    }, TYPE_MS);
    return () => window.clearInterval(id);
  }, [writing, reduce]);

  return (
    <section ref={sectionRef} className="ll-hero relative h-[300vh]">
      <div
        ref={stageRef}
        className="sticky top-0 h-svh overflow-hidden"
        style={{ background: "linear-gradient(to bottom, var(--ll-sky-top), var(--ll-sky-bottom))" }}
      >
        <canvas ref={canvasRef} className="absolute inset-0 block w-full h-full touch-pan-y" {...DRAWABLE_CANVAS}>
          {mode !== "dom" && <HeroLetter ref={letterRef} typed={typed} drawable />}
        </canvas>

        {mode === "dom" && (
          <HeroLetter
            ref={letterRef}
            typed={typed}
            className="absolute left-0 top-0 invisible will-change-transform"
            style={{
              transformOrigin: "0 0",
              boxShadow: "var(--ll-shadow-md)",
              outline: "1px solid rgb(91 84 87 / 0.35)",
            }}
          />
        )}

        {/* The words over the scene. Only the buttons take the pointer, so the
            rest of the stage is free for stirring petals. */}
        <div
          ref={copyRef}
          className="ll-hero-copy absolute inset-0 flex flex-col items-center justify-start md:justify-center text-center px-6 pt-[16vh] md:pt-24 md:pb-[4vh] pointer-events-none"
        >
          {/* a div, not a p: the icon renders a div, and a div inside a p is invalid HTML (a hydration error) */}
          <div className="ll-badge mb-6 md:mb-8">
            <SparklesIcon className="w-4 h-4 text-[var(--ll-rose-600)]" />
            AI-Powered Love Letters
          </div>

          <h1 className="font-valty text-[2.75rem] leading-[0.95] sm:text-6xl md:text-7xl lg:text-[5.25rem] text-[var(--ll-ink-900)] max-w-4xl">
            Know Your Heart,
            <br />
            <span className="text-[var(--ll-rose-600)]">Share Your Love.</span>
          </h1>

          <p className="mt-5 md:mt-7 max-w-[38rem] text-[17px] md:text-xl leading-relaxed italic text-[var(--ll-ink-700)]">
            Transform your scattered thoughts and memories into beautifully crafted love letters, poems, and notes.
            The perfect way to say exactly what you mean.
          </p>

          <div className="mt-8 md:mt-10 flex flex-col sm:flex-row gap-3 sm:gap-4 pointer-events-auto">
            <Link href="/templates" className="ll-btn ll-btn-primary">
              Write a Letter
            </Link>
            <Link href="/templates" className="ll-btn ll-btn-secondary">
              View Templates
            </Link>
          </div>
        </div>

        {/* Scroll cue: there's a letter in the mailbox */}
        <div
          ref={cueRef}
          className="ll-hero-cue absolute bottom-5 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1 text-[var(--ll-rose-600)] pointer-events-none"
        >
          <span className="text-xs tracking-[0.2em] uppercase font-medium">You&apos;ve got mail</span>
          <ChevronDown className="w-5 h-5 motion-safe:animate-bounce" />
        </div>
      </div>
    </section>
  );
}
