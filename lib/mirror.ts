// The Mirror Letter: one line that arrives written backwards, so the only way
// to read it is in a mirror, right beside their own face.
//
// React-free: the editor, the share page, the link preview and the prompts all
// need these.

export const MIRROR_TEMPLATE = "mirror-letter";

/** It is read at arm's length, in reflection. Longer than this stops fitting. */
export const MIRROR_LINE_MAX = 60;

/** The line always follows this one, which is what makes "that's who" land. */
export const MIRROR_LEAD_IN = "Look at the person holding this phone.";

export const MIRROR_FALLBACK = "That's who I'm in love with.";

/** Starting points in the editor. None of them assumes who is reading. */
export const MIRROR_LINES = [
  "That's who I'm in love with.",
  "That's my favourite person.",
  "That's who got me through this year.",
  "That's who I want to marry.",
  "That's the strongest person I know.",
  "Bas, isi se pyaar hai.",
] as const;

export function mirrorLine(content: Record<string, string>): string {
  return content.mirrorLine?.trim().slice(0, MIRROR_LINE_MAX) || MIRROR_FALLBACK;
}

/** The same for a name on the little mirror in the intro, whose glass is about 200px wide. */
export function nameOnGlassSize(name: string): string {
  const longest = Math.max(1, ...name.split(/\s+/).map((word) => word.length));
  return `${Math.min(76, 200 / (0.58 * longest)).toFixed(0)}px`;
}

/**
 * A font size, in CSS, at which the line fills the screen without breaking a
 * word. Valty's letters average about 0.58em.
 */
export function mirrorFontSize(text: string): string {
  const longest = Math.max(1, ...text.split(/\s+/).map((word) => word.length));
  const byLength = text.length <= 18 ? 22 : text.length <= 36 ? 19 : 15.5;
  const byWord = 84 / (0.58 * longest);
  return `min(${Math.min(byLength, byWord).toFixed(1)}vw, 15svh, 7rem)`;
}
