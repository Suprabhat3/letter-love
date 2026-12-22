"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useReducedMotion } from "motion/react";
import { Play, RotateCcw, Volume2, VolumeX } from "lucide-react";
import { isStationery, SCENES, type SceneFamily, type SceneId } from "@/lib/scenes";
import StampPicker, { posterFor } from "./chapters/StampPicker";
import { lookOf } from "@/components/card/scenes/families";
import { Sound } from "@/components/card/scenes/sound";
import type { SceneIO } from "@/components/card/scenes/engine";
import ArtBand from "./chapters/ArtBand";
import { citySigns } from "@/lib/city";
import { roofMoments } from "@/lib/rooftop";
import { DEMO_FROM, useDemoName } from "./chapters/demoName";

// The scene code (all ten scenes) downloads only once the window is near the screen.
const SceneStage = dynamic(() => import("./chapters/SceneStage"), { ssr: false });

const DEFAULT_SCENE: SceneId = "petal-rain"; // the hero's cherry tree, at sunset
/** The template each family's scenes come with; the rooftop has its own (lib/scenes.ts TEMPLATE_SCENES). */
const TEMPLATE_FOR: Record<SceneFamily, string> = {
  love: "love-letter",
  confession: "crush-confession",
  christmas: "whole-city",
  "new-year": "new-year",
  diwali: "diwali",
  birthday: "birthday-wish",
};

/**
 * Chapter 3, sunset: "How they'll open it".
 *
 * The opening scenes are the product's biggest difference, so they're shown
 * as themselves: the real scene plays in a framed window over the sunset
 * meadow, and the visitor can play it to its finale. It spells the name typed
 * in chapter 2. Only one scene runs, and only while the window is near the
 * screen; sound stays off until asked for. See DESIGN.md §11.
 */
export default function OpeningScenes() {
  const reduce = useReducedMotion() ?? false;
  const [name] = useDemoName();
  const to = name.trim() || "you";
  const frameRef = useRef<HTMLDivElement>(null);

  const [scene, setScene] = useState<SceneId>(DEFAULT_SCENE);
  const [run, setRun] = useState(0); // bumped to replay
  const [near, setNear] = useState(false);
  const [allowed, setAllowed] = useState(false); // reduced motion: plays on request only
  const [hint, setHint] = useState("");
  const [finale, setFinale] = useState(false);
  const [soundOn, setSoundOn] = useState(false);

  const meta = SCENES.find((s) => s.id === scene)!;
  const look = lookOf(scene);
  const playing = near && (!reduce || allowed);
  const light = meta.daylight; // a bright scene needs dark chrome

  // A fresh sound engine per run, closed when the run ends.
  const sound = useMemo(() => new Sound(), [scene, run, to]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => sound.dispose(), [sound]);
  // silent unless asked for, and never while the window is off screen
  useEffect(() => {
    sound.setMuted(!(soundOn && playing));
  }, [sound, soundOn, playing]);

  // run only while the window is (nearly) on screen
  useEffect(() => {
    const el = frameRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setNear(e.isIntersecting), { rootMargin: "120px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const restart = () => {
    setHint("");
    setFinale(false);
  };
  const pick = (id: SceneId) => {
    restart();
    setScene(id);
  };
  const replay = () => {
    restart();
    setRun((n) => n + 1);
    setAllowed(true);
  };
  const wakeSound = () => {
    sound.unlock();
    sound.setMuted(false);
    sound.startDrone(look.drone);
  };
  const toggleSound = () => {
    const next = !soundOn;
    setSoundOn(next);
    if (next) wakeSound(); // the click is the gesture browsers need
  };

  const io: SceneIO = {
    to,
    from: DEMO_FROM,
    // The birthday scenes light the age in candles and carry the wish in balloons.
    // (Only for them: the Diwali lanterns carry a wish of their own.)
    ...(meta.family === "birthday" && { age: "25", wish: "May this year be your happiest yet" }),
    ...(scene === "whole-city" && { city: { signs: citySigns({}, to) } }),
    ...(scene === "from-where-i-stood" && { moments: roofMoments({}) }),
    seed: "landing",
    sound,
    hint: setHint,
    finale: () => setFinale(true),
  };

  return (
    <section id="openings" aria-labelledby="openings-title" className="ll-ch3 relative isolate overflow-clip">
      <div aria-hidden className="ll-ch3-sun absolute inset-0 -z-10" />
      <ArtBand src="/ch3-sunset.webp" className="-z-10" />

      <div className="ll-ch3-content px-4 sm:px-6 pt-20 lg:pt-28">
        <header className="ll-rise mx-auto max-w-[640px] text-center">
          <p className="text-[13px] tracking-[0.2em] uppercase font-semibold text-[var(--ll-ink-700)]">
            The opening
          </p>
          <h2
            id="openings-title"
            className="font-valty text-[40px] leading-[1.05] md:text-[56px] text-[var(--ll-ink-900)] mt-3 text-balance"
          >
            How they&apos;ll <span className="text-[var(--ll-rose-600)]">open it.</span>
          </h2>
          <p className="mt-4 text-[17px] md:text-[19px] leading-relaxed italic text-[var(--ll-ink-700)] text-pretty">
            Before they read a word, they get a moment made just for them. These are the real openings. Pick one
            and play.
          </p>
        </header>

        {/* every opening as a stamp, with family tabs; grows with the catalogue */}
        <div className="ll-rise mt-8">
          <StampPicker scene={scene} onPick={pick} />
        </div>

        {/* The window: a polaroid. The scene has the whole picture to itself;
            everything else (who it's from, the scene's hint, replay, sound,
            "Use this opening") lives on the paper strip underneath, so no
            scene's layout can collide with the controls. */}
        <div
          ref={frameRef}
          onPointerDownCapture={() => {
            if (soundOn) wakeSound();
          }}
          className="ll-rise ll-frame mt-4 mx-auto w-full sm:w-[min(100%,1000px,calc(68svh*1.6))]"
        >
          <div
            className="relative overflow-hidden rounded-[12px] h-[min(70svh,660px)] sm:h-auto sm:aspect-[16/10]"
            style={{ background: posterFor(scene) }}
          >
            {playing ? (
              <SceneStage key={`${scene}-${run}-${to}`} scene={scene} io={io} label={`${meta.name}: ${meta.blurb}`} />
            ) : (
              <div className="absolute inset-0 grid place-items-center text-center p-6">
                <div>
                  <p aria-hidden className="text-[56px] leading-none">
                    {meta.emoji}
                  </p>
                  <p className={`font-valty text-[32px] mt-3 ${light ? "text-[var(--ll-ink-900)]" : "text-rose-50"}`}>
                    {meta.name}
                  </p>
                  {reduce && (
                    <button type="button" onClick={() => setAllowed(true)} className="ll-btn ll-btn-primary mt-5">
                      <Play className="w-4 h-4" aria-hidden /> Play the opening
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="ll-frame-caption">
            <div className="min-w-0 flex-1">
              <p className="text-[12px] italic text-[var(--ll-ink-500)]">{look.title(DEMO_FROM)}</p>
              {/* the scene's one line of instruction */}
              <p aria-live="polite" className="min-h-[1.4em] text-[15px] leading-snug font-medium text-[var(--ll-ink-900)]">
                {hint && playing ? (
                  <span key={hint} className="ll-rise-in inline-block">
                    {hint}
                  </span>
                ) : (
                  <span className="text-[var(--ll-ink-500)]">{meta.name}</span>
                )}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {finale && (
                <Link
                  href={`/templates/${scene === "from-where-i-stood" ? scene : TEMPLATE_FOR[meta.family]}?scene=${scene}`}
                  className="ll-rise-in ll-btn ll-btn-primary !px-5 !py-3 !text-[15px]"
                >
                  Use this opening
                </Link>
              )}
              <button type="button" onClick={replay} aria-label="Play it again" className="ll-frame-btn">
                <RotateCcw className="w-4 h-4" aria-hidden />
              </button>
              {!isStationery(scene) && <button
                type="button"
                onClick={toggleSound}
                aria-pressed={soundOn}
                aria-label={soundOn ? "Turn sound off" : "Turn sound on"}
                className="ll-frame-btn"
              >
                {soundOn ? <Volume2 className="w-4 h-4" aria-hidden /> : <VolumeX className="w-4 h-4" aria-hidden />}
              </button>}
            </div>
          </div>
        </div>

        <p className="mt-5 mx-auto max-w-[600px] text-center text-[15px] md:text-[17px] italic leading-relaxed text-[var(--ll-ink-700)] text-pretty">
          {meta.blurb}
        </p>
      </div>
    </section>
  );
}
