import { sceneFamily, type SceneFamily, type SceneId } from "@/lib/scenes";
import type { TrackName } from "./music";
import type { LetterSkin } from "./letterSkin";
import { christmasSkin } from "./skinChristmas";
import { newYearSkin } from "./skinNewYear";
import { rooftopSkin } from "./skinRooftop";
import { diwaliSkin } from "./skinDiwali";
import { loveSkin } from "./skinLove";
import { notebookSkin } from "./skinNotebook";
import type { ComponentType } from "react";
import { birthdaySkin } from "./skinBirthday";
import BirthdayAmbience from "./BirthdayAmbience";

/**
 * What a scene family decides outside the canvas: the letter it hands over
 * to, the music under it, the page the letter lands on, and the words around
 * it all.
 */
export interface FamilyLook {
  skin: LetterSkin;
  /** "music" families play their own recorded tracks instead of a synth drone. */
  drone: "tanpura" | "pad" | "music";
  /** The quiet song under the letter, for "music" looks. */
  letterTrack?: TrackName;
  /** CSS background for the card page once the scene has ended. */
  backdrop: string;
  /** The scene's stamp in the editor, when the page behind the letter is not night. */
  poster?: string;
  /** Drawn over the backdrop, pinned to the screen (e.g. the birthday balloons). */
  Ambience?: ComponentType<{ seed: string }>;
  /** Top-left of the scene, and the dialog's accessible name. */
  title: (from: string) => string;
  /** Used if a card somehow has no message. */
  messageFallback: string;
  /** Shown while the envelope opens. */
  caption: (from: string) => string;
  replay: string;
  replayClass: string;
  captionClass: string;
  /** Heading over the reactions and reply. */
  loopTitle: string;
  loopPanel: string;
  loopInnerBorder: string;
  loopTitleClass: string;
  loopRule: string;
  footerClass: string;
  /** Scene chrome: the title, the quiet "Read the letter", the lit finale button. */
  sceneTitleClass: string;
  ctaGhost: string;
  ctaLit: string;
  /** RGB triple for the lit button's pulsing glow. */
  ctaGlow: string;
}

const diwali: FamilyLook = {
  skin: diwaliSkin,
  drone: "tanpura",
  backdrop:
    "radial-gradient(120% 70% at 50% 100%, #3a160c 0%, transparent 60%), linear-gradient(180deg, #05030c 0%, #120a22 55%, #1d0c14 100%)",
  title: (from) => (from ? `A Diwali letter from ${from}` : "A Diwali letter for you"),
  messageFallback: "May this Diwali fill your home with light.",
  caption: (from) => (from ? `Opening your letter from ${from}…` : "Opening your letter…"),
  replay: "Play the Diwali opening again ✨",
  replayClass:
    "border-amber-200/25 bg-amber-950/40 text-amber-100/80 hover:bg-amber-950/60",
  captionClass: "text-amber-50/85",
  loopTitle: "Send a little light back",
  loopPanel:
    "border-amber-300/25 bg-[#1c0f08]/75 shadow-[0_30px_70px_-25px_rgba(0,0,0,0.8),0_0_90px_-30px_rgba(251,191,36,0.3)]",
  loopInnerBorder: "border-amber-300/10",
  loopTitleClass: "text-amber-100/85",
  loopRule: "#e0b44c",
  footerClass: "text-amber-100/70",
  sceneTitleClass: "text-amber-100/60",
  ctaGhost: "border-amber-100/20 bg-[#1a0d06]/55 text-amber-100/85 pointer-fine:hover:bg-[#1a0d06]/80",
  ctaLit: "bg-linear-to-r from-amber-300 via-amber-400 to-orange-400 text-amber-950",
  ctaGlow: "251 191 36",
};

const love: FamilyLook = {
  skin: loveSkin,
  drone: "pad",
  backdrop:
    "radial-gradient(120% 70% at 50% 100%, #4a1426 0%, transparent 60%), radial-gradient(80% 50% at 50% 0%, #2a1236 0%, transparent 70%), linear-gradient(180deg, #0b0614 0%, #1e0d24 55%, #2a0c1c 100%)",
  title: (from) => (from ? `A love letter from ${from}` : "A love letter for you"),
  messageFallback: "Every moment with you feels like magic.",
  caption: (from) => (from ? `Opening ${from}'s letter…` : "Opening your letter…"),
  replay: "Watch the opening again ♡",
  replayClass:
    "border-rose-200/25 bg-[#3a0f20]/45 text-rose-100/80 hover:bg-[#3a0f20]/65",
  captionClass: "text-rose-50/85",
  loopTitle: "Send some love back",
  loopPanel:
    "border-rose-300/25 bg-[#22091a]/75 shadow-[0_30px_70px_-25px_rgba(0,0,0,0.8),0_0_90px_-30px_rgba(244,114,182,0.32)]",
  loopInnerBorder: "border-rose-300/10",
  loopTitleClass: "text-rose-100/85",
  loopRule: "#e8a0ae",
  footerClass: "text-rose-100/70",
  sceneTitleClass: "text-rose-100/65",
  ctaGhost: "border-rose-100/20 bg-[#2a0b16]/55 text-rose-50/85 pointer-fine:hover:bg-[#2a0b16]/80",
  ctaLit: "bg-linear-to-r from-[#fcd5dc] via-[#f39bb0] to-[#e46b8a] text-[#3b0a1a]",
  ctaGlow: "244 114 182",
};

/** 2 a.m. in a bedroom lit by a phone: indigo, with a blush of fairy lights. */
const confession: FamilyLook = {
  skin: notebookSkin,
  drone: "pad",
  backdrop:
    "radial-gradient(110% 60% at 50% 100%, #3b1636 0%, transparent 60%), radial-gradient(70% 45% at 80% 0%, #232a5c 0%, transparent 70%), linear-gradient(180deg, #080a1c 0%, #121433 55%, #1d1230 100%)",
  title: (from) => (from ? `${from} has something to tell you` : "Someone has something to tell you"),
  messageFallback: "I've typed and deleted this so many times. Not this time.",
  caption: (from) => (from ? `${from} finally sent it…` : "It's finally sent…"),
  replay: "Watch it again 🫣",
  replayClass: "border-pink-200/25 bg-[#1b1a3d]/50 text-pink-100/80 hover:bg-[#1b1a3d]/70",
  captionClass: "text-pink-50/85",
  loopTitle: "So… what do you say?",
  loopPanel:
    "border-pink-300/20 bg-[#131331]/75 shadow-[0_30px_70px_-25px_rgba(0,0,0,0.8),0_0_90px_-30px_rgba(249,168,212,0.3)]",
  loopInnerBorder: "border-pink-300/10",
  loopTitleClass: "text-pink-100/85",
  loopRule: "#f5a3bd",
  footerClass: "text-pink-100/70",
  sceneTitleClass: "text-pink-100/65",
  ctaGhost: "border-pink-100/20 bg-[#12122e]/55 text-pink-50/85 pointer-fine:hover:bg-[#12122e]/80",
  ctaLit: "bg-linear-to-r from-[#ffd6e2] via-[#ff9fbc] to-[#f0628f] text-[#3a0a22]",
  ctaGlow: "249 128 170",
};

/**
 * After the candles, the lights come back on: the card lies on warm,
 * blush-cream paper, washed at the edges with its own colours (teal, butter,
 * lavender, blush) and with its balloons drifting past.
 */
const birthday: FamilyLook = {
  skin: birthdaySkin,
  drone: "music",
  backdrop: "linear-gradient(180deg, #f8e6d9 0%, #f4dcd0 55%, #f0d5cc 100%)",
  poster:
    "radial-gradient(120% 65% at 50% 100%, #5a2a1c 0%, transparent 62%), radial-gradient(75% 45% at 50% 0%, #3a2150 0%, transparent 70%), linear-gradient(180deg, #120c1c 0%, #22142a 55%, #2e1820 100%)",
  Ambience: BirthdayAmbience,
  title: (from) => (from ? `A birthday letter from ${from}` : "A birthday letter for you"),
  messageFallback: "Happy birthday. I hope this year is every bit as lovely as you are.",
  caption: (from) => (from ? `Opening ${from}'s birthday card…` : "Opening your birthday card…"),
  replay: "Light the candles again 🎂",
  replayClass: "border-[#e2b98f]/70 bg-[#fffaf3]/80 text-[#8a4a2c] hover:bg-[#fff1e2]",
  captionClass: "text-orange-50/90",
  loopTitle: "Say thank you",
  loopPanel:
    "border-[#e6c7a4]/80 bg-[#fffaf2]/80 shadow-[0_30px_60px_-32px_rgba(150,80,40,0.45),0_0_90px_-30px_rgba(255,170,110,0.35)]",
  loopInnerBorder: "border-[#d9a86c]/30",
  loopTitleClass: "text-[#8a4a2c]",
  loopRule: "#c9953f",
  footerClass: "text-[#8a5a3c]/85",
  sceneTitleClass: "text-orange-100/65",
  ctaGhost: "border-orange-100/20 bg-[#1e1016]/55 text-orange-50/85 pointer-fine:hover:bg-[#1e1016]/80",
  ctaLit: "bg-linear-to-r from-[#ffe2b8] via-[#ffb98a] to-[#f78f7a] text-[#3d1608]",
  ctaGlow: "255 170 110",
};

const newYear: FamilyLook = {
  ...diwali,
  skin: newYearSkin,
  drone: "pad",
  backdrop: "linear-gradient(#07163180, #071631dd), url(/og/midnight.jpg) center / cover, #071631",
  title: (from) => from ? "A New Year letter from " + from : "A New Year letter for you",
  messageFallback: "Happy New Year. I'm glad you're in mine.",
  caption: () => "Opening your New Year letter…",
  replay: "Welcome the year again",
  loopTitle: "Send a wish back",
  loopPanel: "border-amber-200/25 bg-[#091931]/90 shadow-xl",
  replayClass: "border-sky-100/25 bg-sky-950/60 text-sky-100",
  sceneTitleClass: "text-amber-50/90",
  ctaGhost: "border-white/25 bg-[#071631]/75 text-amber-50",
};

/** The morning side of the drive: the lit tree of streets, dimmed behind the letter. */
const christmas: FamilyLook = {
  ...diwali,
  skin: christmasSkin,
  drone: "music",
  letterTrack: "city-bed",
  backdrop: "linear-gradient(#0a0c2ab8, #0a0c2ae0), url(/og/whole-city.jpg) center / cover, #0a0c2a",
  poster: "url(/og/whole-city.jpg) center / cover",
  title: (from) => (from ? `A Christmas letter from ${from}` : "A Christmas letter for you"),
  messageFallback: "Merry Christmas. The lights look better with you around.",
  caption: (from) => (from ? `Opening ${from}'s Christmas letter…` : "Opening your Christmas letter…"),
  replay: "Drive through the city again",
  replayClass: "border-indigo-100/25 bg-[#141842]/70 text-indigo-50/90 hover:bg-[#1d2358]/80",
  captionClass: "text-indigo-50/90",
  loopTitle: "Light one back",
  loopPanel: "border-amber-200/25 bg-[#0e1136]/88 shadow-xl",
  footerClass: "text-indigo-100/75",
  sceneTitleClass: "text-indigo-50/85 [text-shadow:0_1px_8px_rgba(8,8,36,0.9)]",
  ctaGhost: "border-white/20 bg-[#0e1136]/70 text-indigo-50/90 pointer-fine:hover:bg-[#0e1136]/90",
  ctaLit: "bg-linear-to-r from-[#ffe7ac] via-[#ffcf6b] to-[#ffb04a] text-[#3a1a08]",
  ctaGlow: "255 190 90",
};

/** Mirror-ball midnight, for the rooftop scene only. */
const rooftop: FamilyLook = {
  ...newYear,
  drone: "music",
  letterTrack: "roof-frozen-bed",
  skin: rooftopSkin,
  backdrop: "linear-gradient(#1c124ab0, #1c124ae0), url(/og/rooftop.jpg) center / cover, #1c124a",
  poster: "url(/og/rooftop.jpg) center / cover",
  messageFallback: "Happy New Year. The view was better with you in it.",
  caption: (from) => (from ? `Midnight's over. Here's ${from}'s letter…` : "Midnight's over. Here's your letter…"),
  replay: "Go back to midnight",
  replayClass: "border-violet-100/25 bg-[#1c124a]/70 text-violet-50/90 hover:bg-[#2b2063]/80",
  captionClass: "text-violet-50/90",
  loopTitle: "Tell them what you saw",
  loopPanel: "border-amber-200/25 bg-[#1c124a]/90 shadow-xl",
  footerClass: "text-violet-100/75",
  sceneTitleClass: "text-amber-50/90 [text-shadow:0_1px_8px_rgba(20,10,60,0.9)]",
  ctaGhost: "border-white/20 bg-[#1c124a]/70 text-violet-50/90 pointer-fine:hover:bg-[#1c124a]/90",
  ctaLit: "bg-linear-to-r from-[#fff0c9] via-[#ffcf80] to-[#ffa968] text-[#32124a]",
  ctaGlow: "255 190 120",
};

export const FAMILIES: Record<SceneFamily, FamilyLook> = { christmas, "new-year": newYear, diwali, love, confession, birthday };

/** Scenes that bring their own stationery instead of their family's. */
const SCENE_LOOKS: Partial<Record<SceneId, FamilyLook>> = { "from-where-i-stood": rooftop };

/**
 * The line over a borrowed scene, in place of its family's `title`: "A love
 * letter from Riya" is not something to say to Maa.
 */
export const borrowedTitle = (to: string, from: string) =>
  `A letter for ${to.trim() || "you"}${from.trim() ? `, from ${from.trim()}` : ""}`;

export const lookOf = (scene: SceneId): FamilyLook => SCENE_LOOKS[scene] ?? FAMILIES[sceneFamily(scene)];
