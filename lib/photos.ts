// Photos on cards: what the browser and the server both need to agree on.

/** Longest side we store, in pixels. Sharp on a phone, and quick on mobile data. */
export const PHOTO_MAX_SIDE = 1600;
/** Below this a photo is a blur once a scene fills the screen with it. */
export const PHOTO_MIN_SIDE = 320;
/** Request cap. The browser shrinks photos first, so real ones are far smaller. */
export const PHOTO_MAX_BYTES = 4_000_000;

export interface CardPhoto {
  /** Which of the template's photo slots it fills, from 0. */
  slot: number;
  url: string;
  width: number;
  height: number;
}

/** A photo that has been uploaded but may not be on a card yet. */
export interface UploadedPhoto extends Omit<CardPhoto, "slot"> {
  id: string;
}

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

/**
 * The photo ids posted with a card, one per slot, `null` for an empty slot.
 * Returns null when the list is not something this template accepts.
 */
export function readPhotoIds(value: unknown, slots: number): (string | null)[] | null {
  if (!Array.isArray(value) || value.length > slots) return null;
  const ids = value.filter((id) => id !== null);
  if (!ids.every((id) => typeof id === "string" && UUID.test(id))) return null;
  return new Set(ids).size === ids.length ? value : null;
}
