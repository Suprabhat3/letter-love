/**
 * Turn a generated preview image into a response link crawlers can rely on.
 *
 * `ImageResponse` streams its PNG (chunked, no Content-Length) and the route
 * is rendered fresh on every hit — ~1s+ of database read and font fetching.
 * Discord and Twitter wait for that; WhatsApp's crawler is impatient and
 * quietly shows no image. So the bytes are buffered (a real Content-Length),
 * and the CDN is told to keep them, making every fetch after the first an
 * instant cache hit.
 *
 * `stale-while-revalidate` keeps an edited card's preview correct within the
 * hour without ever making a crawler wait on a regeneration.
 */
export async function crawlerFriendly(
  image: Response,
  { maxAgeSec = 3600 }: { maxAgeSec?: number } = {},
): Promise<Response> {
  const png = Buffer.from(await image.arrayBuffer());
  // Satori only writes PNG, and a painted scene as PNG is ~2 MB: past what
  // WhatsApp will show. As JPEG it is ~150 KB. If sharp cannot load (it is a
  // native module), the PNG still goes out.
  let body: Uint8Array = png;
  let type = image.headers.get("Content-Type") ?? "image/png";
  try {
    const { default: sharp } = await import("sharp");
    body = await sharp(png).jpeg({ quality: 84, mozjpeg: true, chromaSubsampling: "4:4:4" }).toBuffer();
    type = "image/jpeg";
  } catch {
    /* Keep the PNG. */
  }
  return new Response(body as BodyInit, {
    status: image.status,
    headers: {
      "Content-Type": type,
      "Content-Length": String(body.byteLength),
      "Cache-Control": `public, max-age=${maxAgeSec}, s-maxage=${maxAgeSec}, stale-while-revalidate=604800`,
    },
  });
}
