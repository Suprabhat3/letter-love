"use client";

import { useEffect, useState } from "react";
import { Bell, Check } from "lucide-react";
import { notifyStatus, startNotify, stopNotify } from "@/lib/push-client";

type State = "off" | "asking" | "starting" | "on" | "stopping" | "blocked";

/**
 * "Tell me when it's opened", for the person who just made a letter.
 *
 * Renders nothing until it knows the button can work here. That includes
 * iPhones: Safari only allows notifications for a site on the Home Screen, and
 * installing it now would not help, because the installed copy doesn't share
 * this page or the proof that a guest wrote this letter.
 */
export default function NotifyMe({ cardId, claimToken, garden = false }: {
  cardId: string;
  /** Guests only. See `createCard`. */
  claimToken?: string;
  garden?: boolean;
}) {
  const [state, setState] = useState<State | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    notifyStatus(cardId).then((status) => {
      if (active) setState(status);
    });
    return () => { active = false; };
  }, [cardId]);

  if (!state) return null;

  const on = state === "on" || state === "stopping";
  const busy = state === "asking" || state === "starting" || state === "stopping";

  async function toggle() {
    if (busy) return;
    setError("");
    if (on) {
      setState("stopping");
      const result = await stopNotify(cardId);
      if ("error" in result) setError(result.error);
      setState("error" in result ? "on" : "off");
      return;
    }

    // Nothing asks before this tap. A "no" is remembered by the browser for
    // good, so the question has to come from the person.
    setState("asking");
    const permission = await Notification.requestPermission().catch(() => "default" as const);
    if (permission !== "granted") {
      // Closing the question without answering leaves it open for another try.
      setState(permission === "denied" ? "blocked" : "off");
      return;
    }
    setState("starting");
    const result = await startNotify(cardId, claimToken);
    if ("error" in result) setError(result.error);
    setState("error" in result ? "off" : "on");
  }

  const hint: Record<State, string> = {
    off: "You’ll get a notification on this device.",
    asking: "Choose Allow when your browser asks.",
    starting: "Turning it on. The first time can take a few seconds…",
    on: garden
      ? "We’ll tell you about the first visitor and the first flower. Tap again to turn it off."
      : "We’ll also tell you when someone reacts or writes back. Tap again to turn it off.",
    stopping: "Turning it off…",
    blocked: "Notifications are blocked for LetterLove. Allow them in your browser’s settings for this site, then tap again.",
  };

  return (
    <div className="mt-4">
      {/* aria-disabled, not disabled: the button keeps its focus while it works. */}
      <button type="button" aria-pressed={on} aria-disabled={busy} onClick={toggle}
        className={"ll-btn ll-btn-secondary min-h-12 px-5! py-3! text-base! " + (on ? "bg-(--ll-rose-100)! shadow-none!" : "")}>
        {on ? <Check size={18} aria-hidden /> : <Bell size={18} aria-hidden />}
        {garden ? "Tell me when someone visits" : "Tell me when it’s opened"}
      </button>
      <p role="status" className="mx-auto mt-2 max-w-sm text-sm text-balance text-(--ll-ink-700)">
        {error || hint[state]}
      </p>
    </div>
  );
}
