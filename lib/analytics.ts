// Thin, typed wrapper over Umami. No-ops when the script is blocked or absent
// (~30% of Indian mobile traffic runs an adblocker), so call sites never guard.

export type AnalyticsEvent =
  // create funnel
  | "template_view"
  | "editor_start"
  | "editor_manual"
  | "ai_enhance_click"
  | "ai_tone_select"
  // memory interview funnel: how many people who open it reach a letter, and
  // how many of those keep it. The drop-off between the last two is the only
  // honest measure of whether the AI is any good.
  | "interview_open"
  | "interview_lang"
  | "interview_answer"
  | "interview_generate"
  | "interview_variants"
  | "interview_apply"
  | "card_created"
  | "share_channel_click"
  // loop funnel
  | "card_opened"
  | "envelope_opened"
  | "scene_select"
  | "reaction_added"
  | "reply_click"
  // the line under a letter, and the garden's invitation to start another
  | "brand_click"
  // the Mirror Letter: did they take it to a mirror, and what became of the photos
  | "mirror_start"
  | "mirror_photo"
  | "signup_completed";

/**
 * The only event details that leave the browser. Umami is a third party, and
 * whoever holds a letter's id can read the letter, so nothing on this list may
 * ever be an id, a name or something a visitor typed. The filter itself is in
 * lib/umami-config.ts.
 */
export const SAFE_PROPS = [
  "template", "scene", "tone", "lang", "field", "step", "edit",
  "channel", "source", "from", "href",
  "returning", "skipped", "interaction", "refusals", "emoji",
] as const;

/** Callers may still pass `card`, the letter's id. It is dropped, never sent. */
type EventProps = Partial<
  Record<(typeof SAFE_PROPS)[number] | "card", string | number | boolean>
>;

type UmamiGlobal = {
  track: (name: string, data?: Record<string, unknown>) => void;
};

export function track(
  event: AnalyticsEvent,
  props?: EventProps,
): void {
  if (typeof window === "undefined") return;
  const umami = (window as unknown as { umami?: UmamiGlobal }).umami;
  if (!umami || typeof umami.track !== "function") return;
  try {
    umami.track(event, props);
  } catch {
    // Analytics must never break a render or a submit.
  }
}

const SOURCE_KEY = "ll.signup_source";

/**
 * Remember what sent someone toward signing up.
 *
 * The reply loop is the one feature meant to compound, and the only way to
 * know whether it does is to attribute the signups it produces. The journey
 * from "Reply with a letter" to an account crosses several pages and can span
 * days, so it cannot be carried in a URL — but it is worth one localStorage
 * key.
 *
 * First writer wins: someone who arrived via a reply and then wandered the
 * site is still a reply signup.
 */
export function markSignupSource(source: string): void {
  if (typeof window === "undefined") return;
  try {
    if (!localStorage.getItem(SOURCE_KEY)) {
      localStorage.setItem(SOURCE_KEY, source);
    }
  } catch {
    // Private mode. The signup still works; it is just unattributed.
  }
}

/** Read the source and clear it, so one signup is attributed exactly once. */
export function takeSignupSource(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const value = localStorage.getItem(SOURCE_KEY);
    if (value) localStorage.removeItem(SOURCE_KEY);
    return value;
  } catch {
    return null;
  }
}
