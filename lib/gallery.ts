// What a template looks like before anyone has written in it.
//
// A cover has to be honest: a painting is shown only when the letter really
// opens with that scene. Every other template arrives in an envelope, so an
// envelope in the template's own colours is its cover. Used by the gallery,
// the editor's opening picker and the dashboard.

import { MIRROR_TEMPLATE } from "./mirror";
import { defaultSceneFor, type SceneId } from "./scenes";

export interface CoverArt {
  src: string;
  /** CSS object-position: keeps the subject in frame when the art is cropped. */
  position?: string;
}

/**
 * One picture per opening. Scenes painted as artwork use that artwork; the ones
 * drawn in code use a frame of the scene itself, in public/openings/covers/.
 */
const SCENE_ART: Record<SceneId, CoverArt> = {
  "whole-city": { src: "/og/whole-city.jpg" },
  "from-where-i-stood": { src: "/og/rooftop.jpg" },
  midnight: { src: "/og/midnight.jpg", position: "50% 85%" },
  "first-light": { src: "/og/first-light.jpg", position: "50% 70%" },
  "between-us": { src: "/openings/bridge-sky.webp" },
  "diya-chain": { src: "/openings/covers/diya-chain.webp" },
  phuljhari: { src: "/openings/covers/phuljhari.webp" },
  rangoli: { src: "/openings/covers/rangoli.webp" },
  lanterns: { src: "/openings/covers/lanterns.webp" },
  "rose-bloom": { src: "/openings/covers/rose-bloom.webp" },
  "petal-rain": { src: "/openings/covers/petal-rain.webp" },
  constellation: { src: "/openings/covers/constellation.webp", position: "30% 50%" },
  "ribbon-bundle": { src: "/og/ribbon/backdrop.jpg" },
  "paper-boat": { src: "/og/paper-boat/backdrop.jpg" },
  "cafe-note": { src: "/og/cafe/backdrop.jpg" },
  drafts: { src: "/og/drafts/backdrop.jpg" },
  heartbeat: { src: "/og/train/backdrop.jpg" },
  butterflies: { src: "/og/butterflies/backdrop.jpg" },
  "make-a-wish": { src: "/og/wish/backdrop.jpg" },
  surprise: { src: "/og/surprise/backdrop.jpg" },
  "balloon-release": { src: "/og/balloons/backdrop.jpg", position: "20% 50%" },
  dandelion: { src: "/og/dandelion/backdrop.jpg", position: "20% 50%" },
};

/**
 * A borrowed scene paints the template's own words and moon, so where those
 * show in the picture it needs a frame of its own: the usual lanterns wish
 * someone a good Diwali, and Karwa Chauth is no night for a crescent.
 */
const LOAN_ART: Record<string, Partial<Record<SceneId, CoverArt>>> = {
  holi: { rangoli: { src: "/openings/covers/rangoli-holi.webp" } },
  congratulations: { phuljhari: { src: "/openings/covers/phuljhari-congratulations.webp" } },
  eid: { lanterns: { src: "/openings/covers/lanterns-eid.webp" } },
  "karwa-chauth": {
    constellation: { src: "/openings/covers/constellation-karwa-chauth.webp" },
    lanterns: { src: "/openings/covers/lanterns-karwa-chauth.webp" },
  },
};

export function sceneArt(id: SceneId, templateId = ""): CoverArt {
  return LOAN_ART[templateId]?.[id] ?? SCENE_ART[id];
}

/**
 * The painting for a template, or undefined when its cover is an envelope: it
 * has no opening, or this letter was sent without one ("").
 */
export function coverArt(
  templateId: string,
  scene: SceneId | "" | undefined = defaultSceneFor(templateId),
): CoverArt | undefined {
  if (templateId === "wish-garden") return { src: "/openings/garden.jpg", position: "50% 20%" };
  if (templateId === MIRROR_TEMPLATE) return { src: "/openings/covers/mirror.webp" };
  return scene ? sceneArt(scene, templateId) : undefined;
}
