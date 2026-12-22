"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { useReducedMotion } from "motion/react";
import dynamic from "next/dynamic";
import type { SceneId } from "@/lib/scenes";
import { track } from "@/lib/analytics";
import SceneLetter from "./SceneLetter";
import LetterCeremony from "./LetterCeremony";
import type { SceneIO } from "./engine";
import { lookOf } from "./families";
import { Sound } from "./sound";
import { Volume2, VolumeX } from "lucide-react";

const MUTE_KEY = "ll.scene.muted";

// Loaded on demand: the canvas engine is only worth shipping to the cards
// that use it, and only once we know the scene is going to play.
const ScenePlayer = dynamic(() => import("./ScenePlayer"), {
  ssr: false,
  loading: () => <div className="fixed inset-0 z-100 bg-black" />,
});

/**
 * scene    → the interactive canvas, full screen
 * envelope → the envelope opens and the folded letter unfolds
 * stream   → the letter writes itself, word by word
 * read     → the whole letter, with the reactions and reply below it
 */
type Stage = "scene" | "envelope" | "stream" | "read";

// Shared with EnvelopeGate: "has this browser opened this card before".
// Here it only feeds analytics — every visit replays the whole experience.
const openedKey = (cardId: string) => `ll.opened.${cardId}`;
const subscribeNever = () => () => {};

export interface SceneGateProps {
  scene: SceneId;
  cardId: string;
  to: string;
  from: string;
  message: string;
  bridge?: SceneIO["bridge"];
  city?: SceneIO["city"];
  moments?: SceneIO["moments"];
  year?: string;
  wish?: string;
  /** Birthday cards: "Turning …". */
  age?: string;
  /** The framed line under the letter's message. */
  extra?: string;
  petName?: string;
  bodyFont: string;
  /** The letter is on screen (counts the open). */
  onOpen?: () => void;
  /** The letter has been read to the end; the page below can ask for things. */
  onRead?: () => void;
}

/**
 * EnvelopeGate's counterpart for cards with a full-screen opening scene.
 *
 * Unlike the envelope, a returning visitor gets the whole thing again from
 * the top: the scene is something to play with, not a gate to get past.
 * Reduced motion is the one exception — it lands straight on the full letter,
 * since fireworks and flicker are exactly what that setting asks us not to show.
 *
 * The letter is always in the DOM (crawlers, screen readers), just invisible
 * until its stage.
 */
export default function SceneGate({ scene, cardId, to, from, message, wish, bridge, city, moments, year, age, extra, petName, bodyFont, onOpen, onRead }: SceneGateProps) {
  const look = lookOf(scene);
  // A family with recorded music keeps one Sound across the scene, the letter
  // and any replay, so the scene's song can crossfade into the card's.
  const musical = look.drone === "music";
  const letterTrack = look.letterTrack;
  const [sound] = useState(() => (musical ? new Sound() : null));
  const [muted, setMuted] = useState(() => {
    try {
      return typeof window !== "undefined" && localStorage.getItem(MUTE_KEY) === "1";
    } catch {
      return false;
    }
  });
  useEffect(() => () => sound?.dispose(), [sound]);
  const reduceMotion = useReducedMotion();
  const mounted = useSyncExternalStore(
    subscribeNever,
    () => true,
    () => false,
  );

  const [override, setOverride] = useState<Stage | null>(null);
  const stage: Stage = override ?? (reduceMotion ? "read" : "scene");
  // Bumped on every replay so the letter remounts with a fresh stream.
  const [run, setRun] = useState(0);
  const [box, setBox] = useState<{ w: number; h: number } | null>(null);
  const paperRef = useRef<HTMLDivElement>(null);
  const announced = useRef(false);
  const readAnnounced = useRef(false);

  useEffect(() => {
    let returning = false;
    try {
      returning = localStorage.getItem(openedKey(cardId)) !== null;
    } catch {
      // Private mode.
    }
    track("card_opened", { card: cardId, returning, scene });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cardId]);

  const letterVisible = stage === "stream" || stage === "read";

  // Under the letter: the card's own quiet song, if the scene got the music going.
  useEffect(() => {
    if (!sound || stage === "scene") return;
    sound.setMuted(muted);
    if (!sound.audioContext) return;
    // A scene skipped mid-breath would otherwise leave the card's song ducked.
    sound.duckMusic(1, 0.6);
    if (letterTrack) sound.playMusic(letterTrack, { fadeIn: 2.5, crossfade: 2, volume: 0.55 });
  }, [sound, stage, muted, letterTrack]);

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    sound?.setMuted(next);
    try {
      localStorage.setItem(MUTE_KEY, next ? "1" : "0");
    } catch {
      // Not worth failing over.
    }
  };

  useEffect(() => {
    if (!mounted || !letterVisible || announced.current) return;
    announced.current = true;
    onOpen?.();
  }, [mounted, letterVisible, onOpen]);

  useEffect(() => {
    if (!mounted || stage !== "read" || readAnnounced.current) return;
    readAnnounced.current = true;
    onRead?.();
  }, [mounted, stage, onRead]);

  const sceneDone = useCallback(
    (how: "finished" | "skipped") => {
      track("envelope_opened", { card: cardId, skipped: how === "skipped", scene });
      try {
        localStorage.setItem(openedKey(cardId), String(Date.now()));
      } catch {
        // Private mode.
      }
      window.scrollTo({ top: 0 });
      // The player may have toggled sound; it wrote the choice down.
      try {
        setMuted(localStorage.getItem(MUTE_KEY) === "1");
      } catch {
        // Keep what we had.
      }
      // The ceremony folds a sheet the exact size of the letter, which is
      // already laid out underneath (invisible), so measure it now.
      if (scene === "heartbeat" || scene === "paper-boat") {
        setOverride("read");
        return;
      }
      const el = paperRef.current;
      if (el && el.offsetWidth > 0) {
        setBox({ w: el.offsetWidth, h: el.offsetHeight });
        setOverride("envelope");
      } else {
        setOverride("stream");
      }
    },
    [cardId, scene],
  );

  const ceremonyDone = useCallback(() => setOverride("stream"), []);
  const streamDone = useCallback(() => setOverride("read"), []);

  const replay = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
    setRun((n) => n + 1);
    setOverride("scene");
  };

  return (
    <div className="relative flex w-full max-w-xl flex-col items-center">
      <SceneLetter
        key={run}
        ref={paperRef}
        skin={look.skin}
        to={to}
        from={from}
        petName={petName}
        age={age}
        year={year}
        message={message}
        extra={extra}
        bodyFont={bodyFont}
        mode={stage === "read" ? "full" : stage === "stream" ? "stream" : "hidden"}
        onStreamEnd={streamDone}
        className={letterVisible ? "" : "invisible"}
      />

      {stage === "envelope" && box && (
        <>
          <LetterCeremony skin={look.skin} width={box.w} height={box.h} to={to} onDone={ceremonyDone} />
          <p
            aria-live="polite"
            className={`ll-rise-in pointer-events-none fixed bottom-[max(1.5rem,env(safe-area-inset-bottom))] left-1/2 z-30 -translate-x-1/2 max-w-[92vw] truncate rounded-full bg-black/40 px-4 py-1.5 text-[13px] tracking-wide backdrop-blur-sm ${look.captionClass}`}
            style={{ "--ll-delay": "300ms" } as CSSProperties}
          >
            {look.caption(from)}
          </p>
        </>
      )}

      {stage === "read" && (!reduceMotion || scene === "between-us") && (
        <button
          type="button"
          onClick={replay}
          className={`ll-rise-in mt-5 rounded-full border px-4 py-1.5 text-xs font-medium shadow-sm backdrop-blur-sm transition-[background-color,transform] duration-200 ease-out-strong active:scale-[0.97] ${look.replayClass}`}
        >
          {scene === "between-us" ? "Return to the islands" : look.replay}
        </button>
      )}

      {sound?.audioContext && stage !== "scene" && (
        <button
          type="button"
          onClick={toggleMute}
          aria-pressed={!muted}
          aria-label={muted ? "Play the music" : "Stop the music"}
          className={`ll-rise-in fixed right-4 top-4 z-40 grid h-9 w-9 place-items-center rounded-full border backdrop-blur-sm transition-[background-color,transform] duration-200 ease-out-strong active:scale-95 ${look.replayClass}`}
        >
          {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
        </button>
      )}

      {mounted &&
        stage === "scene" &&
        createPortal(
          <ScenePlayer
            key={run}
            scene={scene}
            to={to}
            from={from}
            wish={wish}
            bridge={bridge}
            city={city}
            moments={moments}
            year={year}
            age={age}
            seed={cardId}
            sound={sound ?? undefined}
            onDone={sceneDone}
          />,
          document.body,
        )}
    </div>
  );
}
