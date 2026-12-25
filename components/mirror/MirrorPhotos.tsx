"use client";

import { useEffect, useState } from "react";
import { track } from "@/lib/analytics";
import { makeStrip, STRIP_H, STRIP_W } from "./strip";
import s from "./mirror.module.css";

interface MirrorPhotosProps {
  shots: readonly HTMLCanvasElement[];
  line: string;
  from: string;
  to: string;
  onDelete: () => void;
}

const FILE_NAME = "mirror-letter.jpg";

/** The strip, under the letter. It exists only in this tab until they share or save it. */
export default function MirrorPhotos({ shots, line, from, to, onDelete }: MirrorPhotosProps) {
  const [strip, setStrip] = useState<{ file: File; url: string } | null>(null);

  useEffect(() => {
    let url: string | undefined;
    let live = true;
    makeStrip(shots, { line, from, to }).then((blob) => {
      if (!blob || !live) return;
      url = URL.createObjectURL(blob);
      setStrip({ file: new File([blob], FILE_NAME, { type: blob.type }), url });
    });
    return () => {
      live = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [shots, line, from, to]);

  if (!strip) return null;

  const canShare = typeof navigator.canShare === "function" && navigator.canShare({ files: [strip.file] });

  const share = async () => {
    try {
      await navigator.share({ files: [strip.file] });
      track("mirror_photo", { channel: "share" });
    } catch {
      // They closed the share sheet.
    }
  };

  return (
    <section className={s.photos} aria-labelledby="mirror-photos">
      <h2 id="mirror-photos" className="font-serif text-2xl text-foreground">This was you, reading it</h2>
      {/* A real <img>, so a long press can save it where sharing isn't offered. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={strip.url}
        width={STRIP_W}
        height={STRIP_H}
        alt={`Three photos of you reading the mirror, next to the words: ${line}`}
        className={s.strip}
      />
      <div className={s.photoActions}>
        {canShare && (
          <button type="button" onClick={share} className={s.primary}>
            {from ? `Send it to ${from}` : "Send it"}
          </button>
        )}
        <a
          href={strip.url}
          download={FILE_NAME}
          onClick={() => track("mirror_photo", { channel: "save" })}
          className={canShare ? s.plain : s.primary}
        >
          Save it
        </a>
        <button
          type="button"
          onClick={() => {
            track("mirror_photo", { channel: "delete" });
            onDelete();
          }}
          className={s.plain}
        >
          Delete the photos
        </button>
      </div>
      <p className="max-w-xs text-sm text-foreground/70">
        Only you can see this. Nothing was uploaded, and it&apos;s gone when you close the page.
      </p>
    </section>
  );
}
