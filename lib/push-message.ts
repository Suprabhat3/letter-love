// What a push subscription may look like, and what a notification says.
//
// Pure, so both can be checked without a database or a push service.

/** What a browser hands over when it agrees to be notified. */
export interface PushKeys {
  endpoint: string;
  p256dh: string;
  auth: string;
}

// The endpoint is a URL from the visitor's browser that OUR server will POST
// to, so anything not on this list is a way to make us call an address of
// somebody else's choosing. Chrome, Edge on Android, Samsung Internet, Opera
// and Brave all use Google's; jmt17 is its second host, seen in some builds.
const PUSH_HOSTS: ReadonlySet<string> = new Set([
  "fcm.googleapis.com",
  "jmt17.google.com",
  "updates.push.services.mozilla.com",
]);
/** Apple and Windows give each region its own subdomain. */
const PUSH_DOMAINS = [".push.apple.com", ".notify.windows.com"];

const MAX_ENDPOINT = 1024;

export function isPushEndpoint(value: unknown): value is string {
  if (typeof value !== "string" || value.length > MAX_ENDPOINT) return false;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  return (
    // Already in the parser's own form: no backslashes, stray spaces, hidden
    // ports or odd hosts for two pieces of code to read differently.
    url.href === value &&
    url.protocol === "https:" &&
    url.port === "" && url.username === "" && url.password === "" && url.hash === "" &&
    (PUSH_HOSTS.has(url.hostname) || PUSH_DOMAINS.some((domain) => url.hostname.endsWith(domain)))
  );
}

/** `PushSubscription.toJSON()` as it came over the wire, or null if it isn't one. */
export function readPushSubscription(value: unknown): PushKeys | null {
  const { endpoint, keys } = (value ?? {}) as { endpoint?: unknown; keys?: unknown };
  const { p256dh, auth } = (keys ?? {}) as { p256dh?: unknown; auth?: unknown };
  if (!isPushEndpoint(endpoint)) return null;
  // An uncompressed P-256 point (65 bytes, the first always 4) and a 16-byte
  // secret, both base64url without padding.
  if (typeof p256dh !== "string" || !/^B[A-P][A-Za-z0-9_-]{85}$/.test(p256dh)) return null;
  if (typeof auth !== "string" || !/^[A-Za-z0-9_-]{22}$/.test(auth)) return null;
  return { endpoint, p256dh, auth };
}

export type PushEvent =
  | { kind: "open" | "reaction" | "flower" }
  | { kind: "reply"; replyId: string };

/** What public/sw.js receives. */
export interface PushMessage {
  title: string;
  body: string;
  /** Always a path on this site. */
  url: string;
  tag: string;
}

const MAX_NAME = 40;

/** A name fit for a lock screen: one line, and never cut through a Hindi letter or an emoji. */
function shortName(name: string): string {
  const line = name
    .slice(0, 400)
    // Control characters, and the ones that flip the direction of the text around them.
    .replace(/[\p{Cc}\u202a-\u202e\u2066-\u2069]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
  const letters = Array.from(new Intl.Segmenter("en").segment(line), ({ segment }) => segment);
  return letters.length > MAX_NAME ? letters.slice(0, MAX_NAME).join("").trimEnd() + "…" : line;
}

/**
 * The words on the lock screen, where anyone nearby can read them: at most the
 * name on the envelope, never a word of the letter or of the reply. "Your
 * letter was opened", not "Maya opened it": a link can be forwarded, and all we
 * know is that somebody did.
 */
export function pushMessage(
  event: PushEvent,
  card: { id: string; owned: boolean; garden: boolean; recipientName?: string },
): PushMessage {
  const share = (id: string) => "/share/" + encodeURIComponent(id);
  if (event.kind === "reply") {
    const name = shortName(card.recipientName ?? "");
    return {
      title: "You have a letter back",
      body: name ? `It answers the one you wrote to ${name}.` : "Someone answered your letter.",
      url: share(event.replyId),
      tag: "reply-" + event.replyId,
    };
  }

  const place = {
    // A guest has no dashboard, so their letter is the page that shows the news.
    url: card.owned ? "/dashboard" : share(card.id),
    tag: event.kind + "-" + card.id,
  };
  if (event.kind === "flower") {
    return { title: "Someone planted a flower in your garden", body: "Tap to see it.", ...place };
  }
  if (card.garden) {
    const title = event.kind === "open" ? "Your garden has a visitor" : "Someone reacted to your garden";
    return { title, body: "Tap to see it.", ...place };
  }
  const name = shortName(card.recipientName ?? "");
  return {
    title: event.kind === "open" ? "Your letter was opened" : "Someone reacted to your letter",
    body: name ? `The one you wrote to ${name}.` : "Your words found their way.",
    ...place,
  };
}
