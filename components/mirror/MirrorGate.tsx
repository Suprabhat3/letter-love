"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { track } from "@/lib/analytics";
import { nameOnGlassSize } from "@/lib/mirror";
import { cameraSupported } from "./camera";
import MirrorDialog from "./MirrorDialog";
import MirrorPhotos from "./MirrorPhotos";
import s from "./mirror.module.css";

type Stage = "intro" | "mirror" | "letter";

const subscribeNever = () => () => {};

export interface MirrorGateProps {
  cardId: string;
  to: string;
  from: string;
  line: string;
  /** The letter is on screen (counts the open). */
  onOpen: () => void;
  /** The letter itself. */
  children: ReactNode;
}

/**
 * EnvelopeGate's counterpart for the Mirror Letter.
 *
 * Every visit starts at the intro: plenty of people will first open the link
 * nowhere near a mirror, read it plainly, and come back to it at home.
 */
export default function MirrorGate({ cardId, to, from, line, onOpen, children }: MirrorGateProps) {
  const [stage, setStage] = useState<Stage>("intro");
  const [photos, setPhotos] = useState(false);
  const [shots, setShots] = useState<readonly HTMLCanvasElement[]>([]);
  const letterRef = useRef<HTMLDivElement>(null);
  const canPhotograph = useSyncExternalStore(subscribeNever, cameraSupported, () => true);

  useEffect(() => {
    track("card_opened", { card: cardId, returning: hasOpened(cardId) });
  }, [cardId]);

  const showLetter = useCallback((skipped: boolean) => {
    track("envelope_opened", { card: cardId, skipped });
    try {
      localStorage.setItem(openedKey(cardId), String(Date.now()));
    } catch {
      // Private browsing.
    }
    setStage("letter");
    onOpen();
  }, [cardId, onOpen]);

  useEffect(() => {
    if (stage !== "letter") return;
    window.scrollTo(0, 0);
    letterRef.current?.focus({ preventScroll: true });
  }, [stage]);

  const start = (withPhotos: boolean) => {
    track("mirror_start", { source: withPhotos ? "photos" : "plain" });
    setPhotos(withPhotos);
    setStage("mirror");
  };

  const sender = from || "Someone";

  return (
    <>
      {stage !== "letter" && (
        <section className={s.room} aria-labelledby="mirror-title">
          <div className={s.scene}>
            <div className={s.mirror} aria-hidden>
              <span className={`font-valty ${s.onGlass}`} style={{ fontSize: nameOnGlassSize(to || "You") }}>
                {to || "You"}
              </span>
              <i className={s.bindi} /><i className={s.bindi} /><i className={s.bindi} />
            </div>

            <div className={s.ask}>
              <h1 id="mirror-title" className={s.title}>
                {to && <span className="sr-only">{to}, </span>}
                {sender} wrote you something only a mirror can read.
              </h1>
              <p className={s.how}>
                <span className={s.onPhone}>
                  Go and stand in front of one. Hold this screen up to it, and read what the mirror says.
                </span>
                <span className={s.onDesk}>
                  It works on a phone. Open this link on yours, stand in front of a mirror and hold the screen up to it.
                </span>
              </p>

              <div className={`${s.choices} ${s.onPhone}`}>
                {canPhotograph && (
                  <button type="button" className={s.primary} onClick={() => start(true)}>
                    I&apos;m at a mirror. Take my photo too
                  </button>
                )}
                <button type="button" className={canPhotograph ? s.secondary : s.primary} onClick={() => start(false)}>
                  {canPhotograph ? "I'm at a mirror. No photos" : "I'm at a mirror"}
                </button>
                {canPhotograph && (
                  <p className={s.note}>
                    Three photos of you while you read. They stay on this phone unless you share them.
                  </p>
                )}
              </div>
              <button
                type="button"
                className={s.quiet}
                onClick={() => {
                  track("mirror_start", { source: "none" });
                  showLetter(true);
                }}
              >
                Read it without a mirror
              </button>
            </div>
          </div>
        </section>
      )}

      {stage === "mirror" && (
        <MirrorDialog
          to={to}
          line={line}
          photos={photos}
          doneLabel="Read the rest"
          onCancel={() => setStage("intro")}
          onDone={(taken) => {
            setShots(taken);
            showLetter(false);
          }}
        />
      )}

      {/* Always in the page, so it is there the instant they choose to read it. */}
      <div ref={letterRef} tabIndex={-1} hidden={stage !== "letter"} className="w-full outline-none">
        {children}
      </div>

      {stage === "letter" && shots.length > 0 && (
        <MirrorPhotos shots={shots} line={line} from={from} to={to} onDelete={() => setShots([])} />
      )}

      {stage === "letter" && (
        <button
          type="button"
          onClick={() => {
            setShots([]);
            setStage("intro");
          }}
          className="mt-2 min-h-11 rounded-full border border-foreground/10 bg-white/60 px-5 text-sm font-medium text-foreground/70 shadow-sm transition-[background-color,transform] duration-200 ease-out-strong hover:bg-white/90 active:scale-[0.97]"
        >
          Take it to a mirror again
        </button>
      )}
    </>
  );
}

// Shared with the envelope and the scenes: "has this browser opened this card".
const openedKey = (cardId: string) => `ll.opened.${cardId}`;

function hasOpened(cardId: string): boolean {
  try {
    return localStorage.getItem(openedKey(cardId)) !== null;
  } catch {
    return false;
  }
}
