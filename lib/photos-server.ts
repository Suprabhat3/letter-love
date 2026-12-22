// Storing, attaching and deleting card photos. Files live in ImageKit, and
// `card_photos` (migration 0006) remembers their URLs.
import "server-only";

import sharp from "sharp";
import { ApiError } from "./api";
import { deleteImage, hasImageKit, uploadImage } from "./imagekit";
import { PHOTO_MAX_SIDE, PHOTO_MIN_SIDE, type CardPhoto, type UploadedPhoto } from "./photos";
import { supabaseAdmin } from "./supabase-server";

const FORMATS = new Set(["jpeg", "png", "webp"]);
/** How long an uploaded photo waits for its card before it is cleaned up. */
const DRAFT_HOURS = 48;

interface PhotoRow {
  id: string;
  file_id: string;
  url: string;
  width: number;
  height: number;
  attached_at: string | null;
}
const ROW = "id, file_id, url, width, height, attached_at";

/**
 * Decode and re-encode, never store what was sent. The result is certainly an
 * image, is a sane size, and has lost its metadata: phone photos carry the GPS
 * position of where they were taken.
 */
export async function cleanPhoto(input: Uint8Array) {
  try {
    const image = sharp(input, { limitInputPixels: 50_000_000 });
    const { format } = await image.metadata();
    if (!format || !FORMATS.has(format)) throw new Error("Unsupported format");
    const { data, info } = await image
      .rotate() // apply the camera's orientation before the tag is dropped
      .resize({ width: PHOTO_MAX_SIDE, height: PHOTO_MAX_SIDE, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer({ resolveWithObject: true });
    return { bytes: new Uint8Array(data), width: info.width, height: info.height };
  } catch {
    throw new ApiError(400, "We couldn't read that photo. Try a JPG or PNG.");
  }
}

export async function storePhoto(input: Uint8Array): Promise<UploadedPhoto> {
  if (!hasImageKit()) {
    console.error("Photo upload refused: IMAGEKIT_PRIVATE_KEY is not set.");
    throw new ApiError(503, "Photos aren't available right now.");
  }
  const { bytes, width, height } = await cleanPhoto(input);
  if (Math.min(width, height) < PHOTO_MIN_SIDE) {
    throw new ApiError(400, "That photo is too small. Please pick a larger one.");
  }

  const failed = new ApiError(502, "Couldn't upload that photo. Please try again.");
  let file: Awaited<ReturnType<typeof uploadImage>>;
  try {
    file = await uploadImage(bytes);
  } catch (error) {
    console.error("storePhoto:", error);
    throw failed;
  }

  const { data, error } = await supabaseAdmin()
    .from("card_photos")
    .insert({ file_id: file.fileId, url: file.url, width, height })
    .select("id")
    .single();
  if (error || !data) {
    console.error("storePhoto insert failed:", error?.message);
    // With no row, nothing would ever find this file again.
    await deleteImage(file.fileId, file.url).catch(console.error);
    throw failed;
  }
  return { id: data.id, url: file.url, width, height };
}

/** Makes these exactly the photos on the card. See `set_card_photos`. */
export async function setCardPhotos(cardId: string, ids: (string | null)[]): Promise<void> {
  const { data, error } = await supabaseAdmin().rpc("set_card_photos", {
    p_card_id: cardId,
    p_photo_ids: ids,
  });
  if (error) {
    console.error("setCardPhotos failed:", error.message);
    throw new ApiError(500, "Could not save your photos. Please try again.");
  }
  if (data !== true) {
    throw new ApiError(409, "One of your photos has expired. Please add it again.", "photo_expired");
  }
}

/** The photos a visitor sees. A failure costs the photos, never the letter. */
export async function getCardPhotos(cardId: string): Promise<CardPhoto[]> {
  const { data, error } = await supabaseAdmin()
    .from("card_photos")
    .select("slot, url, width, height")
    .eq("card_id", cardId)
    .order("slot");
  if (error) {
    console.error("getCardPhotos failed:", error.message);
    return [];
  }
  return data as CardPhoto[];
}

/**
 * Deletes photos that belong to no card: at once if their card was deleted or
 * they were swapped out, after a grace period if the card was never saved.
 *
 * Runs after uploads, edits and deletes instead of on a schedule. Never throws;
 * whatever fails is picked up next time.
 */
export async function sweepPhotos(): Promise<void> {
  const db = supabaseAdmin();
  const cutoff = new Date(Date.now() - DRAFT_HOURS * 3_600_000).toISOString();
  const loose = await db
    .from("card_photos")
    .select("id")
    .is("card_id", null)
    .or(`attached_at.not.is.null,created_at.lt.${cutoff}`)
    .limit(20);
  if (loose.error || loose.data.length === 0) {
    if (loose.error) console.error("sweepPhotos:", loose.error.message);
    return;
  }

  // Take the rows out first, still only if they are loose, so a card being
  // saved this instant can't end up pointing at a deleted file.
  const taken = await db
    .from("card_photos")
    .delete()
    .in("id", loose.data.map((row) => row.id))
    .is("card_id", null)
    .select(ROW);
  if (taken.error) {
    console.error("sweepPhotos:", taken.error.message);
    return;
  }

  await Promise.all(
    (taken.data as PhotoRow[]).map(async (row) => {
      try {
        await deleteImage(row.file_id, row.url);
      } catch (error) {
        console.error("sweepPhotos:", error);
        // Put it back, marked for deletion, or the file is stranded.
        const { error: lost } = await db
          .from("card_photos")
          .insert({ ...row, attached_at: row.attached_at ?? new Date().toISOString() });
        if (lost) console.error("sweepPhotos stranded file:", row.file_id, lost.message);
      }
    }),
  );
}
