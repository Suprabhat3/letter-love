import { ApiError, clientKey, readJson, withHandler } from "@/lib/api";
import { getPublicCard } from "@/lib/cards-server";
import { bedSize, validSeed, visitorName, type GardenState } from "@/lib/garden";
import { notifySender } from "@/lib/push-server";
import { enforceLimit } from "@/lib/rate-limit";
import { supabaseAdmin } from "@/lib/supabase-server";
import { getOrCreateViewerId, isBotRequest, viewerHash } from "@/lib/viewer";

type Context = { params: Promise<{ id: string }> };

async function garden(id: string) {
  const card = await getPublicCard(id);
  if (card?.templateId !== "wish-garden") throw new ApiError(404, "Garden not found.");
  const hash = await viewerHash(id, await getOrCreateViewerId());
  const db = supabaseAdmin();

  async function read(bed: number | null): Promise<GardenState> {
    const { data, error } = await db.rpc("garden_bed", {
      p_card_id: id, p_viewer_hash: hash, p_bed: bed,
    });
    if (error || !data) {
      console.error("garden_bed failed", error?.code);
      throw new ApiError(503, "The garden couldn’t load. Please try again.");
    }
    return data;
  }
  return { db, hash, read };
}

export const GET = withHandler<GardenState, Context>(async (request, { params }) => {
  const { id } = await params;
  const page = new URL(request.url).searchParams.get("bed");
  if (page !== null && !/^\d{1,8}$/.test(page)) throw new ApiError(400, "Invalid flower bed.");
  return (await garden(id)).read(page === null ? null : Number(page));
});

export const POST = withHandler<GardenState, Context>(async (request, { params }) => {
  const { id } = await params;
  if (isBotRequest(request)) throw new ApiError(403, "Not available.");
  const body = await readJson(request);
  const name = visitorName(body.name ?? "");
  const { seed, slot } = body;
  if (name === null || !validSeed(seed) || typeof slot !== "number" ||
      !Number.isSafeInteger(slot) || slot < 0 || slot > 2147483647) {
    throw new ApiError(400, "Check your name, seed and planting spot.");
  }
  await enforceLimit("ip:" + await clientKey(request), "garden_plant");
  const { db, hash, read } = await garden(id);
  const bed = Math.floor(slot / bedSize);
  const current = await read(bed);
  if (current.mine !== null) return read(null);
  if (current.bed !== bed) throw new ApiError(400, "Choose an open bed.");
  const { error } = await db.from("garden_flowers").insert({
    card_id: id, viewer_hash: hash, slot, seed, name,
  });
  // The two unique keys settle simultaneous submissions, including a retry
  // after the browser lost the response to a successful insert.
  if (error && error.code !== "23505") {
    console.error("Planting failed", error.code);
    throw new ApiError(503, "Couldn’t plant your flower. Please try again.");
  }
  if (!error) notifySender(id, hash, { kind: "flower" });
  const updated = await read(null);
  if (updated.mine === null) throw new ApiError(409, "That spot just bloomed. Pick another one.");
  return updated;
});
