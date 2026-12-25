"use client";

// The browser half of "Tell me when it's opened". See lib/push-server.ts.

import { call } from "./cards-client";

const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;

const SUBSCRIBE_TIMEOUT_MS = 30_000;

const path = (cardId: string) => `/api/cards/${encodeURIComponent(cardId)}/notify`;

// Safari on an iPhone has no PushManager outside an installed app, and the
// browsers inside Instagram and Facebook have no Notification, so they stop here.
function supported(): boolean {
  return Boolean(publicKey) &&
    "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
}

/** This browser's subscription, if it has one. One subscription serves every letter. */
async function current(): Promise<PushSubscription | null> {
  const registration = await navigator.serviceWorker.getRegistration("/");
  return (await registration?.pushManager.getSubscription()) ?? null;
}

/** Whether this browser is listening to a card, or null when it can't be offered. */
export async function notifyStatus(cardId: string): Promise<"on" | "off" | null> {
  if (!supported()) return null;
  try {
    const subscription = Notification.permission === "granted" ? await current() : null;
    const response = await fetch(path(cardId), {
      cache: "no-store",
      // In a header, not the URL: the address is a secret and URLs end up in logs.
      headers: subscription ? { "X-Push-Endpoint": subscription.endpoint } : {},
    });
    if (!response.ok) return null;
    const { ready, on } = (await response.json()) as { ready: boolean; on: boolean };
    return ready ? (on ? "on" : "off") : null;
  } catch {
    return null;
  }
}

async function subscribe(): Promise<PushSubscription> {
  // updateViaCache: the worker is one small file, and an old copy should never
  // outlive a deploy.
  await navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" });
  const { pushManager } = await navigator.serviceWorker.ready;

  const existing = await pushManager.getSubscription();
  if (existing) {
    // A subscription made with an older key can't be used with the new one, and
    // the browser refuses a second one until the first is gone.
    const key = existing.options?.applicationServerKey;
    const used = key && btoa(String.fromCharCode(...new Uint8Array(key)))
      .replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    if (!used || used === publicKey) return existing;
    await existing.unsubscribe();
  }
  return pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: publicKey });
}

/** Call once permission is granted. */
export async function startNotify(
  cardId: string,
  /** What proves a guest wrote the letter. Signed-in senders don't need it. */
  claimToken?: string,
): Promise<{ on: true } | { error: string }> {
  let subscription: PushSubscription;
  try {
    // The first time, a browser may need ten seconds or more to reach its push
    // service, and on a network that blocks the service it never answers at all.
    // Trying again after this picks up whatever finished in the meantime.
    subscription = await Promise.race([
      subscribe(),
      new Promise<never>((_, reject) => setTimeout(reject, SUBSCRIBE_TIMEOUT_MS)),
    ]);
  } catch {
    return { error: "Your browser couldn’t turn this on. Check your connection and try again." };
  }
  return call<{ on: true }>("POST", path(cardId), { subscription: subscription.toJSON(), claimToken });
}

/** For this letter only: the subscription itself stays, other letters may be using it. */
export async function stopNotify(cardId: string): Promise<{ on: false } | { error: string }> {
  const subscription = await current().catch(() => null);
  if (!subscription) return { on: false };
  return call<{ on: false }>("DELETE", path(cardId), { endpoint: subscription.endpoint });
}
