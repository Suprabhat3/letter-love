import type { ComponentType, CSSProperties } from "react";

/**
 * Everything that makes a scene card's letter and envelope *look* like its
 * family — Diwali's sindoor and gold, love's cream and rose. The letter
 * (SceneLetter) and the envelope (LetterCeremony) are shared; a skin is only
 * colours, words and a few SVG marks.
 */
export interface LetterSkin {
  /** Body text. */
  ink: string;
  /** Salutation and signature. */
  script: string;
  /** Small caps labels and rules. */
  foil: string;
  /** Corner radius of the sheet and the envelope, px. */
  radius: number;
  /** Drop shadow and glow around the sheet (Tailwind arbitrary shadow). */
  paperShadow: string;
  /** Room left above the first line for the letterhead, px. */
  padTop: number;
  /**
   * The stationery: everything on the sheet that is not the letter. The
   * envelope ceremony slices it into fold panels, so it must depend on nothing
   * but the box it fills. `back` is the plain reverse side.
   */
  Paper: ComponentType<{ back?: boolean }>;
  /** Drawn over the paper at the top of the letter (not folded by the ceremony). */
  Letterhead?: ComponentType<{ age?: string; year?: string }>;
  /** Side and bottom padding when the stationery has a painted border, px. */
  pad?: { x: number; bottom: number };

  salutation: (to: string, petName?: string) => string;
  closing: string;
  signatureFallback: string;
  /** The framed box under the message: Diwali's wish, love's memory. */
  extra: { label: string; background: string; border: string; text: string };
  /** "Show the whole letter" button. */
  skipClass: string;

  envelope: {
    /** The envelope's back, seen behind the sheet. */
    back: string;
    pocket: string;
    flap: string;
    /** The inside of the flap. */
    lining: string;
    /** Foil lines on the pocket and flap. */
    line: string;
    /** "For …" written on the pocket. */
    label: CSSProperties;
    shadow: string;
    seal: CSSProperties;
    burst: string;
    /** The outermost fold of the sheet, wearing "For …". */
    cover: string;
    coverInk: string;
    /** Shade on a fold still turning towards the light. */
    shade: string;
  };
  SealMark: ComponentType<{ size: number }>;
  CoverMark: ComponentType<{ size: number }>;
}
