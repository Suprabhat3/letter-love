import { ApiError, clientKey, readJson, withHandler } from "@/lib/api";
import { getUser } from "@/lib/auth-server";
import { isPushEndpoint, readPushSubscription } from "@/lib/push-message";
import { addSubscription, pushStatus, removeSubscription } from "@/lib/push-server";
import { enforceLimit } from "@/lib/rate-limit";
import { getOrCreateViewerId, viewerHash } from "@/lib/viewer";

// Node, not edge: web-push signs and encrypts with Node's crypto.
export const runtime = "nodejs";

interface RouteContext {
  params: Promise<{ id: string }>;
}

/** Can the button be offered, and is this browser already listening? */
export const GET = withHandler<{ ready: boolean; on: boolean }, RouteContext>(
  async (request, { params }) => {
    const { id } = await params;
    const endpoint = request.headers.get("x-push-endpoint");
    return pushStatus(id, isPushEndpoint(endpoint) ? endpoint : "");
  },
);

/**
 * Tell this browser when the card is opened, reacted to or answered.
 *
 * Only for the sender, who is the signed-in owner or, for a guest, whoever
 * holds the claim token that was handed out when the card was created. Without
 * that check anyone with a link could watch when somebody else's letter is read.
 */
export const POST = withHandler<{ on: true }, RouteContext>(async (request, { params }) => {
  const { id } = await params;
  const body = await readJson(request);
  const keys = readPushSubscription(body.subscription);
  if (!keys) throw new ApiError(400, "Notifications from this browser aren't supported.");

  const user = await getUser(request);
  await enforceLimit(user ? `user:${user.id}` : `ip:${await clientKey(request)}`, "push_subscribe");

  await addSubscription({
    cardId: id,
    userId: user?.id ?? null,
    claimToken: typeof body.claimToken === "string" ? body.claimToken : null,
    // A guest who opens their own link carries this same cookie, which is how
    // the open is known to be theirs.
    viewerHash: await viewerHash(id, await getOrCreateViewerId()),
    keys,
  });
  return { on: true };
});

/** Turn it off again. Not rate limited: that must always work. */
export const DELETE = withHandler<{ on: false }, RouteContext>(async (request, { params }) => {
  const { id } = await params;
  const { endpoint } = await readJson(request);
  if (!isPushEndpoint(endpoint)) throw new ApiError(400, "That isn't a push subscription.");
  await removeSubscription(id, endpoint);
  return { on: false };
});
