// One link preview per painted opening scene: the card's own scene, with the
// names written into it. Scenes without painted art (and Diwali) keep their
// family's preview — see app/share/[id]/opengraph-image.tsx.

import type { SceneId } from "@/lib/scenes";
import type { SceneOg } from "../ogArt";
import { wishOg, surpriseOg, balloonsOg, dandelionOg } from "./birthday";
import { cafeOg, draftsOg, trainOg, butterfliesOg } from "./confession";
import { ribbonOg, paperBoatOg } from "./love";

export const SCENE_OG: Partial<Record<SceneId, SceneOg>> = {
  "make-a-wish": wishOg,
  surprise: surpriseOg,
  "balloon-release": balloonsOg,
  dandelion: dandelionOg,
  "cafe-note": cafeOg,
  drafts: draftsOg,
  heartbeat: trainOg,
  butterflies: butterfliesOg,
  "ribbon-bundle": ribbonOg,
  "paper-boat": paperBoatOg,
};
