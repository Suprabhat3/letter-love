"use client";

// Browser-side calls to the card API.
//
// Writes go through route handlers rather than the anon-key client directly:
// the server is the only place that can rate-limit, generate an unguessable
// id, and normalise `data` before it is stored.

import { supabase } from "./supabase";
import type { StoredCardData } from "./cardStyle";
import { rememberClaimToken } from "./claim";

export async function authHeaders(contentType = "application/json"): Promise<HeadersInit> {
  const headers: HeadersInit = { "Content-Type": contentType };
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (session?.access_token) {
    headers.Authorization = `Bearer ${session.access_token}`;
  }
  return headers;
}

export async function call<T>(
  method: string,
  path: string,
  body: unknown,
): Promise<T | { error: string }> {
  try {
    const response = await fetch(path, {
      method,
      headers: await authHeaders(),
      body: JSON.stringify(body),
    });
    const payload = await response.json().catch(() => null);
    if (!response.ok) {
      return {
        error:
          (payload as { error?: string } | null)?.error ??
          "Something went wrong. Please try again.",
      };
    }
    return payload as T;
  } catch {
    return { error: "Couldn't reach the server. Check your connection." };
  }
}

export interface CreatedCard {
  id: string;
  /** Guests only. It proves they wrote the card, so never put it in a link. */
  claimToken?: string;
}

export async function createCard(
  templateId: string,
  data: StoredCardData,
  /** The card this one answers, when it was started from a "Reply" button. */
  replyTo?: string | null,
  /** Ids from `uploadPhoto`, one per slot. */
  photos?: (string | null)[],
): Promise<CreatedCard | { error: string }> {
  const result = await call<CreatedCard>(
    "POST",
    "/api/cards",
    { templateId, data, replyTo: replyTo ?? undefined, photos },
  );
  if ("error" in result) return result;

  // Anonymous card: hold the token so signing in later can attach it.
  if (result.claimToken) rememberClaimToken(result.claimToken);
  return result;
}

export async function updateCard(
  id: string,
  data: StoredCardData,
  /** Replaces every photo on the card. Leave out to keep them. */
  photos?: (string | null)[],
): Promise<{ success: true } | { error: string }> {
  const result = await call<{ success: true }>("PATCH", "/api/cards", {
    id,
    data,
    photos,
  });
  return "error" in result ? result : { success: true };
}

/** Delete one of your cards, and any photos on it. */
export async function deleteCard(id: string): Promise<boolean> {
  return !("error" in (await call<{ success: true }>("DELETE", "/api/cards", { id })));
}

/**
 * Attach any anonymous cards this browser created to the signed-in account.
 * Safe to call on every sign-in: with no tokens it is a no-op and makes no
 * request.
 */
export async function claimPendingCards(
  tokens: string[],
): Promise<{ claimed: number }> {
  if (tokens.length === 0) return { claimed: 0 };
  const result = await call<{ claimed: number }>("POST", "/api/cards/claim", {
    tokens,
  });
  return "error" in result ? { claimed: 0 } : result;
}
