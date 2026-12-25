// Telling the sender that something happened to their letter.
//
// Everything here is optional by design. Without the VAPID keys or migration
// 0007 the button never shows and nothing is sent, and no view, reaction or
// reply can fail or wait because of a notification.
import "server-only";

import { createECDH } from "node:crypto";
import { after } from "next/server";
import { sendNotification, setVapidDetails, WebPushError } from "web-push";

import { ApiError } from "./api";
import { readCardContent } from "./cardStyle";
import { pushMessage, type PushEvent, type PushKeys } from "./push-message";
import { enforceLimit } from "./rate-limit";
import { hasServerCredentials, supabaseAdmin } from "./supabase-server";

const SUBSCRIPTIONS = "card_push_subscriptions";

/** A phone that is off for the weekend still gets the news; after that it is stale. */
const TTL_SECONDS = 3 * 24 * 60 * 60;
const TIMEOUT_MS = 10_000;

function loadKeys(): boolean {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT;
  if (!publicKey || !privateKey || !subject || !hasServerCredentials()) return false;
  try {
    setVapidDetails(subject, publicKey, privateKey);
    // Two halves of different pairs look fine here and are refused by every
    // push service later, which would be a button that never does anything.
    const pair = createECDH("prime256v1");
    pair.setPrivateKey(privateKey, "base64url");
    if (pair.getPublicKey("base64url") !== publicKey) {
      throw new Error("the public and private VAPID keys don't belong together");
    }
    return true;
  } catch (error) {
    console.error("Notifications are off:", error instanceof Error ? error.message : error);
    return false;
  }
}

let ready: boolean | undefined;
const pushReady = () => (ready ??= loadKeys());

/**
 * Whether to offer the button at all, and whether this browser is already
 * listening. Reading the table answers both, since it isn't there until the
 * migration has been run.
 */
export async function pushStatus(
  cardId: string,
  endpoint: string,
): Promise<{ ready: boolean; on: boolean }> {
  if (!pushReady()) return { ready: false, on: false };
  const { data, error } = await supabaseAdmin()
    .from(SUBSCRIPTIONS)
    .select("card_id")
    .eq("card_id", cardId)
    .eq("endpoint", endpoint)
    .limit(1);
  return { ready: !error, on: Boolean(data?.length) };
}

/** Start telling one browser about one card. Only its sender may. */
export async function addSubscription(params: {
  cardId: string;
  userId: string | null;
  claimToken: string | null;
  viewerHash: string;
  keys: PushKeys;
}): Promise<void> {
  if (!pushReady()) throw new ApiError(503, "Notifications aren't available right now.");

  const { data, error } = await supabaseAdmin().rpc("add_card_push", {
    p_card_id: params.cardId,
    p_user_id: params.userId,
    p_claim_token: params.claimToken,
    p_endpoint: params.keys.endpoint,
    p_p256dh: params.keys.p256dh,
    p_auth: params.keys.auth,
    p_viewer_hash: params.viewerHash,
  });
  if (error) {
    console.error("add_card_push failed:", error.message);
    throw new ApiError(503, "Notifications aren't available right now.");
  }
  // The same words for a missing card and somebody else's, as in cards-server.ts.
  if (data !== true) throw new ApiError(404, "That card does not exist, or is not yours.");
}

/**
 * Stop telling one browser about one card.
 *
 * Knowing the endpoint is the proof: it is an unguessable address that only
 * that browser and this table hold. So turning it off works for a guest whose
 * claim token is long gone, or an owner who has signed out.
 */
export async function removeSubscription(cardId: string, endpoint: string): Promise<void> {
  const { error } = await supabaseAdmin()
    .from(SUBSCRIPTIONS)
    .delete()
    .eq("card_id", cardId)
    .eq("endpoint", endpoint);
  if (error) {
    console.error("removeSubscription failed:", error.message);
    throw new ApiError(500, "Couldn't turn that off. Please try again.");
  }
}

/**
 * Tell the sender, once the response has gone out.
 *
 * `viewerHash` is whoever did it, so the database can leave out the sender
 * looking at their own letter.
 */
export function notifySender(cardId: string, viewerHash: string, event: PushEvent): void {
  if (!pushReady()) return;
  after(async () => {
    try {
      await deliver(cardId, viewerHash, event);
    } catch (error) {
      console.error("Notification not sent:", error instanceof Error ? error.message : error);
    }
  });
}

async function deliver(cardId: string, viewerHash: string, event: PushEvent): Promise<void> {
  const admin = supabaseAdmin();

  // Claimed before sending. If a push service is down, the sender misses one
  // notification; the other order could tell them the same thing twice.
  const { data, error } = await admin.rpc("claim_card_push", {
    p_card_id: cardId,
    p_event: event.kind === "reply" ? "reply:" + event.replyId : event.kind,
    p_viewer_hash: viewerHash,
  });
  // PGRST202 is "no such function": migration 0007 hasn't been run.
  if (error?.code === "PGRST202") return;
  if (error) throw new Error(error.message);
  const browsers = data as PushKeys[];
  if (browsers.length === 0) return;

  // Opens and reactions happen once. Replies don't, and anyone with the link
  // can write one, so this is what keeps a stranger from buzzing a phone all day.
  if (event.kind === "reply") await enforceLimit("card:" + cardId, "push_reply");

  const { data: card } = await admin
    .from("cards")
    .select("template_id, data, user_id")
    .eq("id", cardId)
    .maybeSingle();
  if (!card) return;

  const payload = JSON.stringify(
    pushMessage(event, {
      id: cardId,
      owned: card.user_id !== null,
      garden: card.template_id === "wish-garden",
      recipientName: readCardContent(card.data).recipientName,
    }),
  );

  await Promise.all(
    browsers.map(async ({ endpoint, p256dh, auth }) => {
      try {
        await sendNotification({ endpoint, keys: { p256dh, auth } }, payload, {
          TTL: TTL_SECONDS,
          // Without this, Android holds it back until the phone is next picked up.
          urgency: "high",
          timeout: TIMEOUT_MS,
        });
      } catch (err) {
        const status = err instanceof WebPushError ? err.statusCode : undefined;
        if (status === 404 || status === 410) {
          // Notifications were turned off, or the browser is gone. For every card, not just this one.
          await admin.from(SUBSCRIPTIONS).delete().eq("endpoint", endpoint);
          return;
        }
        // The host only: the full address is a secret.
        console.error("Push refused by", new URL(endpoint).hostname, status ?? (err as Error).message);
      }
    }),
  );
}
