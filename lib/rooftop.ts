// The three moments hidden in "From Where I Stood", shared by the editor and
// the scene. Each is a photo with a line under it, or just the line.

export const ROOF_FIELDS = ["moment1", "moment2", "moment3"] as const;
/** Longest line that is still easy to read on a phone. */
export const ROOF_LINE_MAX = 60;

export interface RoofMoment {
  /** The sender's photo. Without one, the line itself is what lines up. */
  src?: string;
  line: string;
}

const FALLBACKS = ["You laughed first", "You stayed late", "You came back"];

/** Always three. `photos` holds one URL per slot, in slot order; gaps are fine. */
export function roofMoments(
  content: Record<string, string | undefined>,
  photos: readonly (string | null | undefined)[] = [],
): RoofMoment[] {
  return ROOF_FIELDS.map((field, i) => {
    const line = [...(content[field] ?? "").replace(/\s+/g, " ").trim()].slice(0, ROOF_LINE_MAX).join("").trim();
    const src = photos[i] || undefined;
    // A photo can stand on its own; an empty moment needs words to show.
    return { src, line: line || (src ? "" : FALLBACKS[i]) };
  });
}
