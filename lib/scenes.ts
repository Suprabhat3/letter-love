// Full-screen "opening scenes" — the canvas experiences that replace the
// envelope for templates that have them.
//
// React-free and dependency-free so lib/cardStyle.ts (which the server uses to
// validate every stored row) can import the whitelist without pulling canvas
// code into the server bundle.

export type StationeryId = "ribbon-bundle";

export function isStationery(id: SceneId | undefined): id is StationeryId {
  return id === "ribbon-bundle";
}

export type SceneId =
  | "between-us"
  | "whole-city"
  | "from-where-i-stood"
  | "midnight"
  | "first-light"
  | StationeryId
  | "cafe-note"
  | "diya-chain"
  | "phuljhari"
  | "rangoli"
  | "lanterns"
  | "paper-boat"
  | "rose-bloom"
  | "petal-rain"
  | "constellation"
  | "drafts"
  | "heartbeat"
  | "butterflies"
  | "make-a-wish"
  | "surprise"
  | "balloon-release"
  | "dandelion";

/**
 * Which set a scene belongs to. Everything around the canvas — the letter's
 * stationery, the envelope, the page it hands over to — follows the family.
 */
export type SceneFamily = "christmas" | "new-year" | "diwali" | "love" | "confession" | "birthday";

export interface SceneOption {
  id: SceneId;
  family: SceneFamily;
  /** Plays on a bright sky, so the overlay text has to be dark to read. */
  daylight?: boolean;
  name: string;
  emoji: string;
  /** One line for the editor picker, written to the sender. */
  blurb: string;
}

export const SCENES: readonly SceneOption[] = [
  {
    id: "whole-city",
    family: "christmas",
    name: "The Whole City",
    emoji: "🛺",
    blurb: "They drive your star through a dark, snowy city. Everything they pass lights up, and the signs say what you wrote.",
  },
  {
    id: "from-where-i-stood",
    family: "new-year",
    name: "From Where I Stood",
    emoji: "🪩",
    blurb: "Midnight stops halfway. They look around the frozen party until the broken mirror ball lines up into your photos.",
  },
  {
    id: "midnight",
    family: "new-year",
    name: "Midnight in Venice",
    emoji: "🎆",
    blurb: "They start the last three seconds of the year. At midnight, fireworks bloom over the canal around their name.",
  },
  {
    id: "first-light",
    family: "new-year",
    name: "First Light",
    emoji: "🌄",
    blurb: "They lift the first sun of the year over snowy peaks and find your wish in the sky.",
  },
  {
    id: "between-us",
    family: "new-year",
    name: "Somewhere Between Us",
    emoji: "🌉",
    blurb: "Draw half a bridge between two floating islands. They hear your bell, send a paper plane and draw the rest.",
  },
  {
    id: "diya-chain",
    family: "diwali",
    name: "Diya Chain",
    emoji: "🪔",
    blurb: "They carry your flame from diya to diya, then the sky spells their name in fireworks.",
  },
  {
    id: "phuljhari",
    family: "diwali",
    name: "Phuljhari",
    emoji: "🎇",
    blurb: "In the dark, they hold a sparkler and write their own name in light.",
  },
  {
    id: "rangoli",
    family: "diwali",
    name: "Rangoli",
    emoji: "🌸",
    blurb: "They light one diya and a rangoli made just for them pours itself around it.",
  },
  {
    id: "lanterns",
    family: "diwali",
    name: "Sky Lanterns",
    emoji: "🏮",
    blurb: "Each lantern they release carries part of your wish into the sky, until the whole sky glows.",
  },
  {
    id: "ribbon-bundle",
    family: "love",
    daylight: true,
    name: "The Ribbon Bundle",
    emoji: "🎀",
    blurb: "They untie a rose ribbon and find your letter in a bundle on the windowsill.",
  },
  {
    id: "paper-boat",
    family: "love",
    daylight: true,
    name: "The Paper Boat",
    emoji: "⛵",
    blurb: "Send ripples through a spring stream and guide a folded paper boat. The little boat carries your letter.",
  },
  {
    id: "rose-bloom",
    family: "love",
    daylight: true,
    name: "Blooming Rose",
    emoji: "🌹",
    blurb: "They hold a rosebud until it opens, petal by petal — then the petals drift off and spell their name.",
  },
  {
    id: "petal-rain",
    family: "love",
    daylight: true,
    name: "Petal Rain",
    emoji: "🌸",
    blurb: "Petals fall from a cherry tree in spring. Every one they catch whispers a little love word, until the petals gather into a heart around their name.",
  },
  {
    id: "constellation",
    family: "love",
    name: "Constellation",
    emoji: "✨",
    blurb: "They join the stars one by one. The lines become a heart, and their name lights up in the sky.",
  },
  {
    id: "cafe-note",
    family: "confession",
    daylight: true,
    name: "Across the Table",
    emoji: "☕",
    blurb: "On a rainy café table, your note is tucked under their cup. They slide the cup aside and unfold it, fold by fold.",
  },
  {
    id: "drafts",
    family: "confession",
    name: "The Drafts",
    emoji: "📱",
    blurb: "2 a.m., your phone, a message typed and deleted over and over. They give you the courage — and press send.",
  },
  {
    id: "heartbeat",
    family: "confession",
    name: "The Last Train",
    emoji: "🚉",
    blurb: "They wipe the train window, slide the latch and catch your note as the platform slips away.",
  },
  {
    id: "butterflies",
    family: "confession",
    name: "Jar of Butterflies",
    emoji: "🦋",
    blurb: "All the butterflies they give you, kept in a jar. They open it — and the butterflies spell their name.",
  },
  {
    id: "make-a-wish",
    family: "birthday",
    name: "Make a Wish",
    emoji: "🎂",
    blurb: "A dark kitchen and a cake with their age in candles. They strike a match, light every candle and blow them out, and the smoke writes their name.",
  },
  {
    id: "surprise",
    family: "birthday",
    name: "The Surprise",
    emoji: "🎉",
    blurb: "They feel for the light switch in a dark room. The lights come on, poppers go off, and the bunting they pull spells Happy Birthday.",
  },
  {
    id: "balloon-release",
    family: "birthday",
    daylight: true,
    name: "Balloon Release",
    emoji: "🎈",
    blurb: "Balloons tied to a fence post at golden hour. Each one they let go carries a word of your wish into the sky.",
  },
  {
    id: "dandelion",
    family: "birthday",
    name: "Dandelion",
    emoji: "🌼",
    blurb: "A dandelion against a dusk sky. They blow, and the seeds drift up and gather into their name.",
  },
];

/** Which templates offer scenes. Keyed by template id. */
const TEMPLATE_SCENES: Record<string, readonly SceneId[]> = {
  "whole-city": ["whole-city"],
  "from-where-i-stood": ["from-where-i-stood"],
  "new-year": ["midnight", "first-light", "between-us"],
  diwali: SCENES.filter((s) => s.family === "diwali").map((s) => s.id),
  "love-letter": SCENES.filter((s) => s.family === "love").map((s) => s.id),
  "crush-confession": SCENES.filter((s) => s.family === "confession").map((s) => s.id),
  "birthday-wish": SCENES.filter((s) => s.family === "birthday").map((s) => s.id),
};

export function isSceneId(value: unknown): value is SceneId {
  return typeof value === "string" && SCENES.some((s) => s.id === value);
}

export function scenesForTemplate(templateId: string): readonly SceneOption[] {
  const ids = TEMPLATE_SCENES[templateId];
  return ids ? SCENES.filter((s) => ids.includes(s.id)) : [];
}

/** The scene a fresh card of this template starts on, if any. */
export function defaultSceneFor(templateId: string): SceneId | undefined {
  return TEMPLATE_SCENES[templateId]?.[0];
}

export function sceneFamily(id: SceneId): SceneFamily {
  return SCENES.find((s) => s.id === id)?.family ?? "diwali";
}
