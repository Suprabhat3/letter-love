// Painted art for the scene link previews, as data URLs Satori can draw.
//
// Satori draws PNG and JPEG but not WebP, so each scene's preview art is cut
// ahead of time (scripts/og-art-*.py) into public/og/<scene>/: a JPEG
// backdrop at 1200 × 630 plus small PNG sprites for the parts that change
// per card (candles for the age, flags for the name...).

import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { ImageResponse } from "next/og";

const cache = new Map<string, Promise<string | null>>();

/** `ogArt("wish/backdrop.jpg")` → a data URL, or null if the file is missing. */
export function ogArt(rel: string): Promise<string | null> {
  let p = cache.get(rel);
  if (!p) {
    const type = rel.endsWith(".png") ? "image/png" : "image/jpeg";
    p = readFile(join(process.cwd(), "public", "og", rel))
      .then((buf) => `data:${type};base64,${buf.toString("base64")}`)
      .catch(() => null);
    cache.set(rel, p);
  }
  return p;
}

/** What a scene preview gets: the card, as the share page reads it. */
export interface OgCard {
  id: string;
  templateId: string;
  content: Record<string, string | undefined>;
}

export type SceneOg = (card: OgCard, size: { width: number; height: number }) => Promise<ImageResponse | null>;
