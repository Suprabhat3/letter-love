// Every opening scene, by id. Shared by the full-screen ScenePlayer and the
// landing page's chapter 3 window, so a new scene only gets registered once.

import type { SceneId, StationeryId } from "@/lib/scenes";
import type { SceneFactory } from "./engine";
import { createBridge } from "./bridge";
import { createWholeCity } from "./wholeCity";
import { createRooftop } from "./rooftop";
import { createMidnight, createFirstLight } from "./newYear";
import { createDiyaChain } from "./diyaChain";
import { createPhuljhari } from "./phuljhari";
import { createRangoli } from "./rangoli";
import { createLanterns } from "./lanterns";
import { createRoseBloom } from "./roseBloom";
import { createPetalRain } from "./petalRain";
import { createConstellation } from "./constellation";
import { createDrafts } from "./drafts";
import { createLastTrain } from "./lastTrain";
import { createPaperBoat } from "./paperBoat";
import { createButterflies } from "./butterflies";
import { createCafeNote } from "./cafeNote";
import { createMakeAWish } from "./makeAWish";
import { createSurprise } from "./surprise";
import { createBalloonRelease } from "./balloonRelease";
import { createDandelion } from "./dandelion";

export const FACTORIES: Record<Exclude<SceneId, StationeryId>, SceneFactory> = {
  "between-us": createBridge,
  "whole-city": createWholeCity,
  "from-where-i-stood": createRooftop,
  midnight: createMidnight,
  "first-light": createFirstLight,
  "diya-chain": createDiyaChain,
  phuljhari: createPhuljhari,
  rangoli: createRangoli,
  lanterns: createLanterns,
  "rose-bloom": createRoseBloom,
  "petal-rain": createPetalRain,
  constellation: createConstellation,
  drafts: createDrafts,
  heartbeat: createLastTrain,
  "paper-boat": createPaperBoat,
  butterflies: createButterflies,
  "cafe-note": createCafeNote,
  "make-a-wish": createMakeAWish,
  surprise: createSurprise,
  "balloon-release": createBalloonRelease,
  dandelion: createDandelion,
};
