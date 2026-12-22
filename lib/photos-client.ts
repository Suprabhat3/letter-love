"use client";

import { authHeaders } from "./cards-client";
import { PHOTO_MAX_SIDE, type UploadedPhoto } from "./photos";

/**
 * Shrinks a photo in the browser before it is sent: a phone photo is 3–12 MB,
 * and this is about 300 KB. It also leaves the GPS position on the phone.
 */
async function shrink(file: File): Promise<Blob | null> {
  try {
    const image = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, PHOTO_MAX_SIDE / Math.max(image.width, image.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(image.width * scale);
    canvas.height = Math.round(image.height * scale);
    const c = canvas.getContext("2d");
    if (!c) return null;
    // JPEG has no transparency; without this a cut-out PNG turns black.
    c.fillStyle = "#fff";
    c.fillRect(0, 0, canvas.width, canvas.height);
    c.drawImage(image, 0, 0, canvas.width, canvas.height);
    image.close();
    return await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.86));
  } catch {
    return null;
  }
}

/** Uploads one photo. Save its `id` with the card to attach it. */
export async function uploadPhoto(file: File): Promise<UploadedPhoto | { error: string }> {
  const body = await shrink(file);
  if (!body) return { error: "We couldn't read that photo. Try a JPG or PNG." };
  try {
    const response = await fetch("/api/photos", {
      method: "POST",
      headers: await authHeaders("image/jpeg"),
      body,
    });
    const payload = await response.json().catch(() => null);
    if (response.ok && payload) return payload as UploadedPhoto;
    return { error: payload?.error ?? "Couldn't upload that photo. Please try again." };
  } catch {
    return { error: "Couldn't reach the server. Check your connection." };
  }
}
