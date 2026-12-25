// The LetterLove worker: it shows notifications, and nothing else.
//
// There is no fetch handler and no cache here on purpose. Pages load exactly as
// they do without it, and there is nothing that could go stale.

// A new version takes over at once instead of waiting for every tab to close.
// Safe because no page depends on which version is running.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

const text = (value, fallback) => (typeof value === "string" && value ? value : fallback);

self.addEventListener("push", (event) => {
  let message = {};
  try {
    message = event.data?.json() ?? {};
  } catch {
    // Fall through. Browsers want something shown for every push.
  }
  event.waitUntil(
    self.registration.showNotification(text(message.title, "News about your letter"), {
      body: text(message.body, "Open LetterLove to see it."),
      tag: text(message.tag, "letterlove"),
      icon: "/android-chrome-192x192.png",
      // Android uses only the shape of this one, for the status bar.
      badge: "/android-chrome-192x192.png",
      data: { url: text(message.url, "/") },
    }),
  );
});

async function open(url) {
  const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
  // Reuse a tab only if it is already on that page. Any other one might have a
  // half-written letter in it.
  const tab = windows.find((client) => client.url === url);
  if (!tab) return self.clients.openWindow(url);
  await tab.focus();
  // Reload it, or it would still say "not opened yet".
  return tab.navigate(url).catch(() => {});
}

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.url ?? "/", self.location.origin);
  event.waitUntil(open(url.origin === self.location.origin ? url.href : self.location.origin + "/"));
});
