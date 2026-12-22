import { useSyncExternalStore } from "react";
import { readCardContent, readCardStyle } from "@/lib/cardStyle";
import { hashString } from "@/lib/rand";
import { getTemplateById } from "@/lib/templates";
import type { SharedCard } from "@/lib/types";

/** Everything the collection shows and searches for one saved card. */
export function describe(card: SharedCard) {
  const content = readCardContent(card.data);
  const garden = card.template_id === "wish-garden";
  const template = getTemplateById(card.template_id);
  const name = garden ? content.gardenName : content.recipientName;
  const title = name?.trim() || template?.name || "Untitled letter";
  const excerpt = content.message || content.reason || template?.name;
  // The OG response is cached for an hour. Refresh on visual edits without
  // putting names or the letter body in the URL, or invalidating on opens.
  const { scene, palette, themeId } = readCardStyle(card.data);
  const version = hashString(JSON.stringify([
    card.template_id, name, content.senderName, content.age, content.years, scene, palette, themeId,
  ]));
  return {
    card, garden, title, excerpt, template, scene,
    recipient: garden ? undefined : content.recipientName?.trim(),
    cover: `/share/${card.id}/opengraph-image?v=${version}`,
    search: [title, excerpt, template?.name, content.recipientName].join(" ").toLowerCase(),
  };
}

export type Letter = ReturnType<typeof describe>;

export type View = "cards" | "list";
const viewKey = "letterlove:dashboard-view";
const listeners = new Set<() => void>();
let chosen: View | undefined;

function readView(): View {
  if (!chosen) {
    try {
      chosen = localStorage.getItem(viewKey) === "list" ? "list" : "cards";
    } catch {
      chosen = "cards";
    }
  }
  return chosen;
}

export function changeView(next: View) {
  chosen = next;
  try {
    localStorage.setItem(viewKey, next);
  } catch {
    // The switch still works when browser storage is disabled.
  }
  listeners.forEach(notify => notify());
}

function subscribe(notify: () => void) {
  listeners.add(notify);
  return () => { listeners.delete(notify); };
}

/** The remembered layout. The prerendered skeleton always starts as cards. */
export const useView = () => useSyncExternalStore(subscribe, readView, () => "cards" as View);
