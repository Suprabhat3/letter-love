"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from "react";
import { useReducedMotion } from "motion/react";
import { ArrowRight, RotateCcw, X } from "lucide-react";
import ArtBand from "@/components/chapters/ArtBand";
import { useDemoName } from "@/components/chapters/demoName";

/**
 * Chapter 5, "Your turn" (night). The visitor addresses an envelope, seals
 * it, and posts it: it flies into the mailbox in the painting, the door
 * swings open and shut, the flag goes up, and paper lanterns rise. Then the
 * real call to action appears. The name is the one typed in chapter 2.
 *
 * The mailbox door and flag are cut out of public/ch5-night.webp in CSS
 * (same image, same scale, clipped), so they can move. Positions are in art
 * pixels; globals.css turns them into screen positions with --u.
 */

// ── the sky ─────────────────────────────────────────────────────────────
// Stars and lanterns are placed by a seeded random, so the server and the
// browser draw the same sky.
function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

function starLayer(seed: number, count: number) {
  const r = seeded(seed);
  return Array.from({ length: count }, () => {
    const x = (r() * 100).toFixed(1);
    const y = (r() * 62).toFixed(1);
    const size = (0.8 + r() * 1.3).toFixed(1);
    return `radial-gradient(${size}px ${size}px at ${x}% ${y}%, rgb(255 248 235 / 0.95), transparent)`;
  }).join(",");
}
const STARS_STEADY = starLayer(7, 46);
const STARS_TWINKLE = starLayer(31, 26);

type Lantern = { x: number; size: number; delay: number; dur: number; drift: number; top: number };
function lanterns(seed: number, count: number, spread: [number, number]): Lantern[] {
  const r = seeded(seed);
  return Array.from({ length: count }, (_, i) => ({
    // spread across the meadow, a little bunched toward the middle
    x: spread[0] + ((i + r() * 0.8) / count) * (spread[1] - spread[0]),
    size: 0.7 + r() * 0.6,
    delay: r() * 2.6,
    dur: 10 + r() * 6,
    drift: (r() - 0.5) * 120,
    // where it rests when motion is reduced
    top: 8 + r() * 40,
  }));
}
const RELEASED = lanterns(11, 14, [12, 88]);
const DRIFTING = lanterns(23, 4, [20, 80]);

// The fairy lights strung through the tree, in art pixels.
const BULBS: [number, number][] = [
  [271, 366],
  [350, 377],
  [425, 390],
  [509, 388],
  [585, 364],
  [650, 346],
  [717, 303],
  [789, 250],
];

const lanternStyle = (l: Lantern, i: number) =>
  ({
    "--x": `${l.x}%`,
    "--s": l.size,
    "--delay": `${l.delay}s`,
    "--dur": `${l.dur}s`,
    "--drift": `${l.drift}px`,
    "--rest": `${l.top}%`,
    "--i": i,
  }) as CSSProperties;

type Phase = "idle" | "sealing" | "flying" | "sent";

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export default function YourTurn() {
  const [name, setName] = useDemoName();
  const reduce = useReducedMotion();
  const [phase, setPhase] = useState<Phase>("idle");
  const [doorOpen, setDoorOpen] = useState(false);
  const [flagUp, setFlagUp] = useState(false);
  const [release, setRelease] = useState(0);

  const sectionRef = useRef<HTMLElement>(null);
  const envRef = useRef<HTMLDivElement>(null);
  const doorRef = useRef<HTMLDivElement>(null);
  const flyerRef = useRef<HTMLDivElement>(null);
  const supportRef = useRef<HTMLDialogElement>(null);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const who = name.trim();

  async function post(e: FormEvent) {
    e.preventDefault();
    if (phase !== "idle") return;

    if (reduce) {
      setPhase("sent");
      setFlagUp(true);
      setRelease((n) => n + 1);
      return;
    }

    // 1. the wax seal presses down
    setPhase("sealing");
    await wait(550);
    if (!alive.current) return;

    // 2. the door opens and the envelope flies to it
    const section = sectionRef.current;
    const env = envRef.current;
    const door = doorRef.current;
    const flyer = flyerRef.current;
    if (section && env && door && flyer) {
      const s = section.getBoundingClientRect();
      const a = env.getBoundingClientRect();
      const b = door.getBoundingClientRect();
      const W = 160; // the flyer's own width, in px
      const from = { x: a.left + a.width / 2 - s.left, y: a.top + a.height / 2 - s.top, k: a.width / W };
      const to = { x: b.left + b.width / 2 - s.left, y: b.top + b.height * 0.45 - s.top, k: (b.width * 0.8) / W };
      // a high arc: up and over, then down into the box
      const mid = { x: from.x + (to.x - from.x) * 0.55, y: Math.min(from.y, to.y) - 90, k: (from.k + to.k) / 2.4 };
      const at = (p: { x: number; y: number; k: number }, rot: number) =>
        `translate(${p.x - W / 2}px, ${p.y - (W * 0.65) / 2}px) scale(${p.k}) rotate(${rot}deg)`;

      setDoorOpen(true);
      setPhase("flying");
      const flight = flyer.animate(
        [
          { transform: at(from, 0), opacity: 1 },
          { transform: at(mid, -10), opacity: 1, offset: 0.5 },
          { transform: at(to, 0), opacity: 1, offset: 0.92 },
          { transform: at({ ...to, k: to.k * 0.6 }, 0), opacity: 0 },
        ],
        { duration: 1300, easing: "cubic-bezier(0.45, 0, 0.25, 1)", fill: "forwards" },
      );
      await flight.finished.catch(() => {});
      if (!alive.current) return;
      setDoorOpen(false);
      await wait(380);
      if (!alive.current) return;
      flight.cancel();
    }

    // 3. the flag goes up and the lanterns go
    setFlagUp(true);
    setPhase("sent");
    setRelease((n) => n + 1);
  }

  function again() {
    setPhase("idle");
    setFlagUp(false);
  }

  function openSupport() {
    const d = supportRef.current;
    if (d && !d.open) d.showModal();
  }

  const sent = phase === "sent";

  return (
    <section
      ref={sectionRef}
      id="your-turn"
      aria-labelledby="your-turn-title"
      className="ll-ch5 relative isolate overflow-clip"
      data-phase={phase}
    >
      {/* the sky: stars, then lanterns, then the painting */}
      <div aria-hidden className="ll-ch5-moon absolute inset-0 -z-20" />
      <div aria-hidden className="absolute inset-0 -z-20" style={{ background: STARS_STEADY }} />
      <div aria-hidden className="ll-twinkle absolute inset-0 -z-20" style={{ background: STARS_TWINKLE }} />

      <div aria-hidden className="ll-lanterns absolute inset-0 -z-10">
        {/* hidden by CSS under reduced motion, so server and client agree */}
        {DRIFTING.map((l, i) => (
          <span key={`d${i}`} className="ll-lantern ll-lantern-drift" style={lanternStyle(l, i)} />
        ))}
        {release > 0 &&
          RELEASED.map((l, i) => (
            <span
              key={`${release}-${i}`}
              className={`ll-lantern ${reduce ? "ll-lantern-rest" : "ll-lantern-rise"}`}
              style={lanternStyle(l, i)}
            />
          ))}
      </div>

      <ArtBand src="/ch5-night.webp" className="-z-10" />
      {/* phones: a close-up of the mailbox (globals.css) */}
      <div aria-hidden className="ll-ch5-phone-art -z-10" />

      {/* living bits of the painting: fairy lights, the post lantern, the
          mailbox door and flag */}
      <div aria-hidden className="ll-ch5-props absolute inset-0 -z-10 pointer-events-none">
        {BULBS.map(([x, y], i) => (
          <span
            key={i}
            className="ll-bulb"
            style={{ "--bx": x, "--by": y, "--i": i } as CSSProperties}
          />
        ))}
        <span className="ll-post-glow" data-lit={sent ? "" : undefined} />
        <div className="ll-mail-hole" />
        <div ref={doorRef} className="ll-mail-door" data-open={doorOpen ? "" : undefined}>
          <i />
        </div>
        <div className="ll-mail-patch" />
        <div className="ll-mail-flag" data-up={flagUp ? "" : undefined} />
      </div>

      {/* the envelope in flight */}
      <div ref={flyerRef} aria-hidden className="ll-flyer">
        <span className="ll-flyer-seal">♥</span>
      </div>

      <div className="ll-ch5-content px-4 sm:px-6 pt-20 lg:pt-28">
        <header className="ll-rise mx-auto max-w-[640px] text-center">
          <p className="text-[13px] tracking-[0.2em] uppercase font-semibold text-[var(--ll-night-ink-2)]">Tonight</p>
          <h2
            id="your-turn-title"
            className="font-valty text-[44px] leading-[1.05] md:text-[64px] text-[var(--ll-night-ink)] mt-3 text-balance"
          >
            Your <span className="text-[var(--ll-lantern)]">turn.</span>
          </h2>
          <p className="mt-4 text-[17px] md:text-[19px] leading-relaxed italic text-[var(--ll-night-ink-2)] text-pretty">
            Somebody out there deserves a letter. Write their name on the envelope, seal it, and post it. We&apos;ll help
            you with every word inside.
          </p>
        </header>

        <div className="ll-rise ll-post-area mx-auto mt-10 w-full max-w-[460px]">
          {!sent ? (
            <form onSubmit={post} className="flex flex-col items-center">
              <div ref={envRef} className="ll-post-env" data-hide={phase === "flying" ? "" : undefined}>
                <span aria-hidden className="ll-post-env-flap" />
                <span aria-hidden className="ll-post-env-stamp">
                  ♥
                </span>
                <span aria-hidden className="ll-post-env-seal" />
                <label className="ll-post-env-to">
                  <span className="font-lucy">To:</span>
                  <input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="their name"
                    maxLength={28}
                    autoComplete="off"
                    spellCheck={false}
                    disabled={phase !== "idle"}
                    aria-label="Who is the letter for?"
                    className="font-lucy"
                  />
                </label>
              </div>
              <button type="submit" className="ll-btn ll-btn-primary mt-7" disabled={phase !== "idle"}>
                Seal it and post it
              </button>
            </form>
          ) : (
            <div className="ll-rise-in text-center">
              <p className="font-valty text-[34px] md:text-[40px] leading-tight text-[var(--ll-night-ink)]">
                Posted{who ? ` to ${who}` : ""}. <span className="text-[var(--ll-lantern)]">♥</span>
              </p>
              <p className="mt-3 text-[17px] leading-relaxed text-[var(--ll-night-ink-2)] text-pretty">
                Now the part that matters: what&apos;s inside. Tell us one small thing about them, and we&apos;ll help with the
                rest.
              </p>
              <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
                <Link href="/templates" className="ll-btn ll-btn-primary">
                  {who ? `Write ${who}'s letter` : "Write their letter"} <ArrowRight className="w-4 h-4" aria-hidden />
                </Link>
                <button type="button" onClick={again} className="ll-btn ll-btn-night">
                  <RotateCcw className="w-4 h-4" aria-hidden /> Post another
                </button>
              </div>
            </div>
          )}
          <p aria-live="polite" className="sr-only">
            {sent ? `Posted${who ? ` to ${who}` : ""}. Now write the letter.` : ""}
          </p>
        </div>

        {/* the one quiet line about support */}
        <p id="support" className="ll-support-line mt-8 mx-auto max-w-[520px] text-center text-[14px] leading-relaxed">
          LetterLove is free, and made by one person. If it helped you say something, you can{" "}
          <button type="button" onClick={openSupport} className="ll-text-link ll-text-link-night">
            buy me a chai
          </button>
          .
        </p>
      </div>

      <dialog
        ref={supportRef}
        className="ll-support"
        aria-labelledby="support-title"
        onClick={(e) => {
          // a tap on the backdrop closes it
          if (e.target === e.currentTarget) e.currentTarget.close();
        }}
        {...({ closedby: "any" } as Record<string, string>)}
      >
        <div className="ll-support-body">
          <button
            type="button"
            onClick={() => supportRef.current?.close()}
            aria-label="Close"
            className="ll-frame-btn absolute top-3 right-3"
          >
            <X className="w-4 h-4" aria-hidden />
          </button>
          <p id="support-title" className="font-valty text-[30px] text-[var(--ll-ink-900)]">
            Thank you <span className="text-[var(--ll-rose-600)]">♥</span>
          </p>
          <p className="mt-1 text-[15px] text-[var(--ll-ink-700)]">Scan with any UPI app.</p>
          <Image
            src="https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=upi%3A%2F%2Fpay%3Fpa%3Dchintu914908%40okaxis%26pn%3DLetterLove&color=2a2326"
            alt="UPI QR code to support LetterLove"
            width={220}
            height={220}
            unoptimized
            className="mt-4 mx-auto rounded-xl"
          />
        </div>
      </dialog>
    </section>
  );
}
