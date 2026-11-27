import type { CSSProperties } from "react";

/**
 * A wide painted band (ART-BRIEFS.md) along the bottom of a chapter, fitted
 * to any screen the same way as the hero: the left 46% of the art is pinned
 * to the left edge, the right 16% to the right edge, and the middle (meadow
 * and hills only) stretches or squeezes to fill what's left.
 *
 * Pure CSS. The band's height is `--ll-bh`, set per chapter in globals.css.
 */
export default function ArtBand({ src, className = "" }: { src: string; className?: string }) {
  return (
    <div
      aria-hidden
      className={`ll-band ${className}`}
      style={{ "--ll-band-src": `url("${src}")` } as CSSProperties}
    >
      <span className="ll-band-l" />
      <span className="ll-band-m">
        <i />
      </span>
      <span className="ll-band-r" />
    </div>
  );
}
