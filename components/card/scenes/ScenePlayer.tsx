"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { Mail, Volume2, VolumeX } from "lucide-react";
import type { SceneId } from "@/lib/scenes";
import { isStationery, sceneLoan, SCENES } from "@/lib/scenes";
import { borrowedTitle, lookOf } from "./families";
import { useScene, type SceneFactory, type SceneIO } from "./engine";
import { Sound } from "./sound";
import Stationery, { type StationeryProps } from "./Stationery";
import { FACTORIES } from "./factories";

const MUTE_KEY = "ll.scene.muted";

export interface ScenePlayerProps {
  scene: SceneId;
  /** The letter's template. If it borrows this scene, the words change to suit it. */
  templateId?: string;
  to: string;
  from: string;
  bridge?: SceneIO["bridge"];
  city?: SceneIO["city"];
  moments?: SceneIO["moments"];
  year?: string;
  wish?: string;
  age?: string;
  seed: string;
  /**
   * A Sound owned by the caller, which outlives the player. A family with
   * recorded music keeps playing it under the letter afterwards (SceneGate).
   */
  sound?: Sound;
  /** The scene finished (or was skipped) and the overlay has faded out. */
  onDone: (how: "finished" | "skipped") => void;
  /** Label on the finale button. */
  readLabel?: string;
  letter?: Pick<StationeryProps, "message" | "extra" | "petName" | "bodyFont">;
}

function SceneCanvas({ factory, io, label }: { factory: SceneFactory; io: SceneIO; label: string }) {
  const { ref, onKeyDown } = useScene(factory, io);
  return (
    <canvas
      ref={ref}
      tabIndex={0}
      aria-label={label}
      onKeyDown={onKeyDown}
      className="absolute inset-0 h-full w-full touch-none select-none outline-none"
    />
  );
}

/**
 * The full-screen stage a scene plays on, plus the only DOM it needs: a mute
 * toggle, a skip, one line of instruction, and the button that hands over to
 * the letter once the scene has had its moment.
 */
export default function ScenePlayer(props: ScenePlayerProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const painted = isStationery(props.scene);
  useEffect(() => {
    if (!painted) return;
    const el = dialog.current;
    el?.showModal();
    return () => el?.close();
  }, [painted]);
  if (isStationery(props.scene)) {
    return (
      <dialog ref={dialog} aria-label="Opening preview" onCancel={() => props.onDone("skipped")}
        className="fixed inset-0 m-0 h-svh max-h-none w-screen max-w-none overflow-y-auto p-0">
        <Stationery scene={props.scene} to={props.to} from={props.from} message={props.letter?.message ?? ""}
          extra={props.letter?.extra} petName={props.letter?.petName} bodyFont={props.letter?.bodyFont} />
        <button type="button" onClick={() => props.onDone("finished")} className="fixed right-4 top-4 rounded-full bg-[#fff7e6] px-4 py-2 text-sm text-[#463930] shadow">
          {props.readLabel ?? "Close preview"}
        </button>
      </dialog>
    );
  }
  return <CanvasPlayer {...props} scene={props.scene} />;
}

function CanvasPlayer({ scene, templateId, to, from, wish, bridge, city, moments, year, age, seed, onDone, readLabel, sound: shared }: ScenePlayerProps & { scene: keyof typeof FACTORIES }) {
  const [own] = useState(() => (shared ? null : new Sound()));
  const sound = shared ?? own!;
  const [muted, setMuted] = useState(() => {
    try {
      return typeof window !== "undefined" && localStorage.getItem(MUTE_KEY) === "1";
    } catch {
      return false;
    }
  });
  const [hint, setHint] = useState("");
  const [soundTip, setSoundTip] = useState(true);
  useEffect(() => {
    const t = setTimeout(() => setSoundTip(false), 6000);
    return () => clearTimeout(t);
  }, []);
  const [finale, setFinale] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const unlocked = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    sound.setMuted(muted);
  }, [sound, muted]);

  useEffect(() => {
    // The scene owns the screen; the page underneath must not scroll.
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
      if (timer.current) clearTimeout(timer.current);
      if (own) sound.dispose();
    };
  }, [sound, own]);

  const leave = useCallback(
    (how: "finished" | "skipped") => {
      if (leaving) return;
      setLeaving(true);
      sound.fadeOut(0.7);
      // Our own Sound dies with us; a shared one hands its music on.
      if (own) sound.stopMusic(0.7);
      timer.current = setTimeout(() => onDone(how), 750);
    },
    [leaving, onDone, sound, own],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") leave("skipped");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [leave]);

  const meta = SCENES.find((s) => s.id === scene)!;
  const look = lookOf(scene);
  const loan = sceneLoan(templateId, scene);
  const title = loan ? borrowedTitle(to, from) : look.title(from);

  /** Audio can only start inside a gesture, so the first touch anywhere unlocks it. */
  const unlock = () => {
    if (unlocked.current) return;
    unlocked.current = true;
    sound.unlock();
    sound.setMuted(muted);
    sound.startDrone(look.drone);
  };

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    try {
      localStorage.setItem(MUTE_KEY, next ? "1" : "0");
    } catch {
      // Not worth failing over.
    }
  };


  const io: SceneIO = {
    to,
    from,
    wish: wish?.trim() || loan?.words?.wish,
    words: loan && (loan.words ?? {}),
    bridge,
    city,
    moments,
    year,
    age,
    seed,
    sound,
    hint: setHint,
    finale: () => setFinale(true),
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onPointerDownCapture={unlock}
      onKeyDownCapture={unlock}
      className={`fixed inset-0 z-100 overflow-hidden bg-black transition-opacity duration-700 ease-out-soft ${
        leaving ? "pointer-events-none opacity-0" : "opacity-100"
      }`}
    >
      <SceneCanvas key={scene} factory={FACTORIES[scene]} io={io} label={scene === "between-us" ? "Somewhere Between Us. " + hint : `${meta.name}: ${loan?.blurb ?? meta.blurb}`} />

      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-3 p-4 md:p-6">
        <p
          className={`ll-rise-in max-w-[60%] font-serif text-sm italic tracking-wide ${
            meta.daylight ? "text-[#7a1f3d]/85 [text-shadow:0_1px_10px_rgba(255,255,255,0.8)]" : look.sceneTitleClass
          }`}
        >
          {title}
        </p>
        <div className="pointer-events-auto relative flex items-center gap-2">
          {/* Sound is opt-in and inaudible until the first touch, so say it
              exists — briefly, under the button, then get out of the way. */}
          {soundTip && scene !== "between-us" && (
            <span className="ll-rise-in pointer-events-none absolute right-0 top-full mt-2 whitespace-nowrap rounded-full bg-black/40 px-3 py-1 text-[11px] tracking-wide text-amber-100/75 backdrop-blur-sm">
              {muted ? "Sound is off · tap to turn on" : "Best with sound 🔊"}
            </span>
          )}
          <button
            type="button"
            onClick={toggleMute}
            aria-pressed={!muted}
            aria-label={muted ? "Turn sound on" : "Turn sound off"}
            className={`grid h-9 w-9 place-items-center rounded-full border backdrop-blur-sm transition-[background-color,transform] duration-200 ease-out-strong active:scale-95 ${
              meta.daylight
                ? "border-[#7a1f3d]/15 bg-white/45 text-[#7a1f3d]/80 hover:bg-white/65"
                : "border-amber-100/15 bg-white/5 text-amber-100/70 hover:bg-white/10"
            }`}
          >
            {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
          </button>
        </div>
      </div>

      {/* The hint, then the way out — always there, so nobody has to finish
          playing to get to their letter, but quiet until the scene has had its
          finale, when it lights up and becomes the obvious next step. */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-col items-center gap-3 px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-center">
        {/* Keyed on the text so each new step re-enters, which is what makes
            a changed instruction noticeable rather than a silent swap. */}
        <div aria-live="polite" className="flex min-h-8 items-end justify-center">
          {hint && (
            <p
              key={hint}
              className="ll-rise-in max-w-[min(92vw,26rem)] rounded-full bg-black/40 px-4 py-1.5 text-[13px] leading-snug tracking-wide text-amber-50/90 shadow-[0_4px_20px_rgba(0,0,0,0.35)] backdrop-blur-sm sm:text-sm"
            >
              {hint}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={() => leave(finale ? "finished" : "skipped")}
          style={{ "--ll-delay": "1200ms", "--ll-glow": look.ctaGlow } as CSSProperties}
          className={`ll-rise-in pointer-events-auto flex items-center gap-2 rounded-full transition-[background-color,color,box-shadow,transform,padding] duration-500 ease-out-strong active:scale-[0.97] ${
            finale
              ? `ll-cta-glow px-7 py-3.5 text-base font-semibold pointer-fine:hover:scale-[1.03] ${look.ctaLit}`
              : `border px-5 py-2.5 text-sm font-medium backdrop-blur-md ${look.ctaGhost}`
          }`}
        >
          <Mail size={finale ? 18 : 15} aria-hidden />
          {readLabel ?? (finale ? (from ? `Open ${from}'s letter` : "Open your letter") : "Read the letter")}
        </button>
      </div>
    </div>
  );
}
