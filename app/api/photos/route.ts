import { after } from "next/server";
import { ApiError, clientKey, withHandler } from "@/lib/api";
import { getUser } from "@/lib/auth-server";
import { PHOTO_MAX_BYTES } from "@/lib/photos";
import { storePhoto, sweepPhotos } from "@/lib/photos-server";
import { enforceLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";

/** Reads the body, giving up at the cap instead of trusting Content-Length. */
async function readBytes(request: Request): Promise<Uint8Array> {
  const chunks: Uint8Array[] = [];
  let size = 0;
  if (request.body) {
    for await (const chunk of request.body as unknown as AsyncIterable<Uint8Array>) {
      size += chunk.byteLength;
      if (size > PHOTO_MAX_BYTES) throw new ApiError(413, "That photo is too large.");
      chunks.push(chunk);
    }
  }
  if (size === 0) throw new ApiError(400, "Choose a photo first.");
  return Buffer.concat(chunks);
}

/**
 * Upload one photo (the raw image is the body). It belongs to no card until a
 * card is saved with its id, and is deleted if that never happens. Open to
 * signed-out senders, because creating a card is.
 */
export const POST = withHandler(async (request) => {
  const user = await getUser(request);
  await enforceLimit(user ? `user:${user.id}` : `ip:${await clientKey(request)}`, "photo_upload");
  const photo = await storePhoto(await readBytes(request));
  after(sweepPhotos);
  return photo;
});
