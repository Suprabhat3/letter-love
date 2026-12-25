"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { MIRROR_LEAD_IN, mirrorFontSize } from "@/lib/mirror";
import { createMirrorCamera, SHOTS, type MirrorCamera } from "./camera";
import s from "./mirror.module.css";

/**
 * camera → waiting for the permission prompt to be answered
 * hello  → "can you read this?", so nothing is spent on someone still walking
 * lead   → "look at the person holding this phone"
 * line   → the sender's line writes itself, and the photos are taken
 * turn   → "now turn me around", with a button that reads the right way once they do
 */
type Step = "camera" | "hello" | "lead" | "line" | "turn";

const LEAD_MS = 3600;
const WORD_MS = 280;

export interface MirrorDialogProps {
  to: string;
  line: string;
  /** Ask for the front camera and take the stills. */
  photos: boolean;
  /** Label of the last button. */
  doneLabel: string;
  onDone: (shots: readonly HTMLCanvasElement[]) => void;
  /** Escape or the back gesture, before the end. */
  onCancel: () => void;
}

/**
 * The screen that is held up to the mirror. Everything on it is written
 * backwards except the controls for someone who isn't at a mirror after all.
 *
 * Mount it to start and unmount it to stop: each run begins from the top, and
 * unmounting turns the camera off.
 */
export default function MirrorDialog({ to, line, photos, doneLabel, onDone, onCancel }: MirrorDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const cameraRef = useRef<MirrorCamera | null>(null);
  const finished = useRef(false);
  const [step, setStep] = useState<Step>(photos ? "camera" : "hello");
  const [written, setWritten] = useState(false);

  const words = line.split(/\s+/).filter(Boolean);
  const writeMs = words.length * WORD_MS + 500;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
    if (!photos || !videoRef.current) return;
    const camera = createMirrorCamera(videoRef.current);
    cameraRef.current = camera;
    let live = true;
    // Either answer moves on. Without photos it is still the letter.
    camera.start().then(() => {
      if (live) setStep("hello");
    });
    return () => {
      live = false;
      camera.stop();
    };
  }, [photos]);

  useEffect(() => {
    if (step === "lead") {
      const timer = setTimeout(() => setStep("line"), LEAD_MS);
      return () => clearTimeout(timer);
    }
    if (step === "line") {
      const shoot = () => cameraRef.current?.shoot();
      const timers = [
        setTimeout(shoot, writeMs * 0.45),
        setTimeout(() => setWritten(true), writeMs),
        setTimeout(shoot, writeMs + 500),
        setTimeout(() => {
          shoot();
          cameraRef.current?.stop();
        }, writeMs + 2000),
        setTimeout(() => setStep("turn"), writeMs + 4200),
      ];
      return () => timers.forEach(clearTimeout);
    }
    if (step === "turn") cameraRef.current?.stop();
  }, [step, writeMs]);

  const done = () => {
    finished.current = true;
    onDone(cameraRef.current?.shots ?? []);
  };

  const next = () => {
    if (step === "hello") setStep("lead");
    else if (step === "lead") setStep("line");
    // A thumb resting on the screen mustn't cost them the line or the photos.
    else if (step === "line" && written && (cameraRef.current?.shots.length ?? SHOTS) >= SHOTS) setStep("turn");
    else if (step === "turn") done();
  };

  const spoken = {
    camera: "",
    hello: `${to ? `${to}, can` : "Can"} you read this? Tap anywhere.`,
    lead: MIRROR_LEAD_IN,
    line,
    turn: "Now turn me around.",
  }[step];

  return (
    <dialog
      ref={dialogRef}
      className={s.dialog}
      aria-label="Your mirror letter"
      onClose={() => {
        if (!finished.current) onCancel();
      }}
    >
      {/* In the page, not display:none, or iPhones stop delivering frames. */}
      {photos && <video ref={videoRef} className={s.video} playsInline muted aria-hidden />}

      {step === "camera" ? (
        <p className={s.asking}>
          Your phone is asking about the camera. Say yes for the photos, or no to just read.
        </p>
      ) : (
        <button type="button" className={s.glass} onClick={next} autoFocus aria-label="Continue">
          {step === "hello" && (
            <span key="hello" className={`font-valty ${s.words}`} style={{ fontSize: mirrorFontSize(to || "Can you") }}>
              {to && <span className={s.name}>{to},</span>}
              <span className={s.small}>can you read this?</span>
              <span className={s.hint}>Tap anywhere</span>
            </span>
          )}
          {step === "lead" && (
            <span key="lead" className={`font-valty ${s.words} ${s.small}`}>{MIRROR_LEAD_IN}</span>
          )}
          {step === "line" && (
            <span key="line" className={`font-valty ${s.words}`} style={{ fontSize: mirrorFontSize(line) }}>
              {words.map((word, i) => (
                <span key={i} className={s.word} style={{ "--at": `${i * WORD_MS}ms` } as CSSProperties}>
                  {word}{" "}
                </span>
              ))}
            </span>
          )}
          {step === "turn" && (
            <span key="turn" className={`font-valty ${s.words} ${s.small}`}>Now turn me around.</span>
          )}
        </button>
      )}

      <p className="sr-only" aria-live="polite">{spoken}</p>

      <div className={s.upright}>
        {step === "turn" ? (
          <button type="button" className={s.primary} onClick={done}>{doneLabel}</button>
        ) : (
          <button type="button" className={s.quiet} onClick={() => dialogRef.current?.close()}>
            {step === "line" ? "Stop" : "Not at a mirror? Go back"}
          </button>
        )}
      </div>
    </dialog>
  );
}
