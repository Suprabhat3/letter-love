// What Umami is allowed to see.
//
// Umami is a third party and, left alone, sends the full URL and title of every
// page. Here a URL can be the key to someone's letter: /share/<id> itself, or
// `?replyTo=<id>` and `?editId=<id>` in the editor. After a Google sign-in it
// can even be an access token, in the hash. So every request is rebuilt from a
// short list of harmless fields before it goes out.
//
// The website id and the filter are handed over in one `window.umamiConfig`
// object on purpose. Umami's `data-before-send` attribute fails open: if the
// named function is missing, the tracker sends everything unfiltered. Without
// this object there is no website id either, and then the tracker sends nothing.

interface UmamiPayload {
  website?: string;
  hostname?: string;
  screen?: string;
  language?: string;
  name?: string;
  url: string;
  referrer?: string;
  data?: Record<string, unknown>;
}

interface UmamiConfig {
  websiteId: string;
  domains: string;
  excludeHash: boolean;
  beforeSend(type: string, payload: UmamiPayload): UmamiPayload | false;
}

/**
 * Runs in the browser, before Umami's script. components/Analytics.tsx sends
 * this function as text, so it must not use anything defined outside it.
 */
export function configureUmami(
  websiteId: string,
  domains: string,
  safeProps: readonly string[],
): void {
  const safeParams = ["scene", "category", "for", "utm_source", "utm_medium", "utm_campaign"];

  const cleanUrl = (value: string): string => {
    const url = new URL(value, location.origin);
    // Another site: which one is enough. Its path or query may hold our link.
    if (url.origin !== location.origin) return url.protocol + "//" + url.host + "/";

    // Our own pages are lowercase words and hyphens. Any other segment is
    // taken for a letter id, so a mistyped link like /aB3xY8kLmn is covered.
    // A new page with a digit in its path would be counted as "[id]" too.
    const path = url.pathname
      .replace(/^\/share\/.+/, "/share/[id]")
      .replace(/[^/]*[^a-z/-][^/]*/g, "[id]");

    const kept = new URLSearchParams();
    for (const key of safeParams) {
      const param = url.searchParams.get(key);
      if (param) kept.set(key, param);
    }
    const search = kept.toString();
    return path + (search ? "?" + search : "");
  };

  const config: UmamiConfig = {
    websiteId,
    domains,
    // Dropped by cleanUrl anyway. This also stops a jump to /#how-it-works
    // from being counted as another view of the homepage.
    excludeHash: true,
    beforeSend(type, payload) {
      // Page views and track() calls. Nothing else is in use, so nothing else
      // is let through unread.
      if (type !== "event") return false;
      try {
        const data: Record<string, unknown> = {};
        for (const key of safeProps) {
          const value = payload.data?.[key];
          if (value === undefined) continue;
          data[key] = typeof value === "string" && /^(\/|https?:)/.test(value) ? cleanUrl(value) : value;
        }
        // Built up, never copied. The page title is left out because on a
        // letter it has been the names of two people.
        return {
          website: payload.website,
          hostname: payload.hostname,
          screen: payload.screen,
          language: payload.language,
          name: payload.name,
          url: cleanUrl(payload.url),
          referrer: payload.referrer && cleanUrl(payload.referrer),
          data: payload.data && data,
        };
      } catch {
        // Not a URL we can read, so not one we can clean.
        return false;
      }
    },
  };

  (window as unknown as { umamiConfig?: UmamiConfig }).umamiConfig = config;
}
