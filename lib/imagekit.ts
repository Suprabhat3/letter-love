// ImageKit's REST API: the three calls we need, so no SDK.
//
// Uploads go through our server rather than straight from the browser. That
// keeps the private key here, and means every stored file is one we re-encoded
// ourselves (see lib/photos-server.ts).
import "server-only";

const UPLOAD = "https://upload.imagekit.io/api/v1/files/upload";
const FILES = "https://api.imagekit.io/v1/files";
const FOLDER = "/letterlove/cards";

export function hasImageKit(): boolean {
  return Boolean(process.env.IMAGEKIT_PRIVATE_KEY);
}

async function call(url: string, init: RequestInit): Promise<Response> {
  const key = process.env.IMAGEKIT_PRIVATE_KEY;
  if (!key) throw new Error("IMAGEKIT_PRIVATE_KEY is not set.");
  // The key is the basic-auth user name, with an empty password.
  const auth = "Basic " + Buffer.from(key + ":").toString("base64");
  return fetch(url, {
    ...init,
    headers: { ...init.headers, Authorization: auth },
    signal: AbortSignal.timeout(20_000),
  });
}

export async function uploadImage(
  bytes: Uint8Array<ArrayBuffer>,
): Promise<{ fileId: string; url: string }> {
  const form = new FormData();
  // Anyone with the URL can see the file, so the name must be unguessable.
  // Nothing about the sender or the card goes into it.
  const name = crypto.randomUUID() + ".webp";
  form.set("file", new Blob([bytes], { type: "image/webp" }), name);
  form.set("fileName", name);
  form.set("folder", FOLDER);

  const response = await call(UPLOAD, { method: "POST", body: form });
  if (!response.ok) throw new Error(`ImageKit upload failed (${response.status}).`);
  const { fileId, url } = (await response.json()) as { fileId?: unknown; url?: unknown };
  if (typeof fileId !== "string" || typeof url !== "string" || !url.startsWith("https://")) {
    throw new Error("ImageKit upload returned no file.");
  }
  return { fileId, url };
}

/** Deletes the file, then its cached copies. A file already gone counts as deleted. */
export async function deleteImage(fileId: string, url: string): Promise<void> {
  const response = await call(`${FILES}/${encodeURIComponent(fileId)}`, { method: "DELETE" });
  if (!response.ok && response.status !== 404) {
    throw new Error(`ImageKit delete failed (${response.status}).`);
  }
  // Deleting leaves the CDN's copies serving until they expire.
  const purge = await call(`${FILES}/purge`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url }),
  });
  if (!purge.ok) throw new Error(`ImageKit cache purge failed (${purge.status}).`);
}
