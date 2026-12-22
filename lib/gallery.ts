// What a template looks like before anyone has written in it.
//
// A cover has to be honest: a painting is shown only when the letter really
// opens with that scene. Every other template arrives in an envelope, so an
// envelope in the template's own colours is its cover. Used by the gallery,
// the editor's opening picker and the dashboard.

import { defaultSceneFor, scenesForTemplate, type SceneId } from "./scenes";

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

export function sceneArt(id: SceneId): CoverArt {
  return SCENE_ART[id];
}

/** Letters that play something before they are read, rather than an envelope. */
export function hasOpening(templateId: string): boolean {
  return templateId === "wish-garden" || scenesForTemplate(templateId).length > 0;
}

/** The painting for a template, or undefined when its cover is an envelope. */
export function coverArt(templateId: string): CoverArt | undefined {
  if (templateId === "wish-garden") return { src: "/openings/garden.jpg", position: "50% 20%" };
  const first = defaultSceneFor(templateId);
  return first && SCENE_ART[first];
}
