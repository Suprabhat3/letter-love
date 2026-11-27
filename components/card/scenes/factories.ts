// Every opening scene, by id. Shared by the full-screen ScenePlayer and the
// landing page's chapter 3 window, so a new scene only gets registered once.

import type { SceneId } from "@/lib/scenes";
import type { SceneFactory } from "./engine";
import { createDiyaChain } from "./diyaChain";
import { createPhuljhari } from "./phuljhari";
import { createRangoli } from "./rangoli";
import { createLanterns } from "./lanterns";
import { createRoseBloom } from "./roseBloom";
import { createPetalRain } from "./petalRain";
import { createConstellation } from "./constellation";
import { createDrafts } from "./drafts";
import { createHeartbeat } from "./heartbeat";
import { createButterflies } from "./butterflies";

export const FACTORIES: Record<SceneId, SceneFactory> = {
  "diya-chain": createDiyaChain,
  phuljhari: createPhuljhari,
  rangoli: createRangoli,
  lanterns: createLanterns,
  "rose-bloom": createRoseBloom,
  "petal-rain": createPetalRain,
  constellation: createConstellation,
  drafts: createDrafts,
  heartbeat: createHeartbeat,
  butterflies: createButterflies,
};
