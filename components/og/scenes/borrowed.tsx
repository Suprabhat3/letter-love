/* eslint-disable @next/next/no-img-element -- Satori draws plain <img>; next/image does not exist there. */
// Link previews for openings drawn in code, when a letter borrows one from
// another family (LOANS in lib/scenes.ts). At home these scenes keep their
// family's own preview, which talks about love or Diwali; on loan the picture
// is a frame of the scene itself, and the words fit anyone: "A letter for Maa,
// from Riya".
//
// The backdrops are frames of the finished scene without a name in it, cut to
// 1200 × 630 with the subject left of centre (the lanterns: below it), so the
// words have clear sky. Names only, never the letter body.

import { ImageResponse } from "next/og";
import type { SceneId } from "@/lib/scenes";
import { ogArt, type SceneOg } from "../ogArt";
import { clip, googleFont, localFont, type Font } from "../ogFonts";

const BRAND = "letterlove.fun";

interface Ground {
  art: string;
  /** Middle of the words, and the width they may take. */
  x: number;
  y: number;
  width: number;
  /** The largest the name is set. */
  size: number;
  ink: string;
  name: string;
  shadow: string;
}

const night = { ink: "#f3dff0", name: "#fff6ee", shadow: "0 0 26px rgba(255,170,215,0.55), 0 1px 3px rgba(10,4,20,0.8)" };
const lamplight = { ink: "#f6dcb8", name: "#fff3d6", shadow: "0 0 26px rgba(255,176,84,0.6), 0 1px 3px rgba(10,4,0,0.8)" };
const daylight = { ink: "#8c2b4e", name: "#7a1f3d", shadow: "0 0 18px rgba(255,255,255,0.95), 0 0 4px rgba(255,255,255,0.8)" };

const beside = { x: 880, width: 560, size: 132 };
const above = { x: 600, y: 92, width: 760, size: 76 };

const stars = (art: string): Ground => ({ ...beside, y: 292, ...night, art });
const rangoli = (art: string): Ground => ({ ...beside, y: 292, ...lamplight, art });
const lanterns = (art: string): Ground => ({ ...above, ...lamplight, art });

/** Some show an occasion (its greeting, its moon), so those follow the template. */
function groundFor(scene: SceneId, templateId: string): Ground | undefined {
  switch (scene) {
    case "rose-bloom":
      return { ...beside, y: 210, ...daylight, art: "rose-bloom/backdrop.jpg" };
    case "petal-rain":
      return { ...beside, y: 210, ...daylight, art: "petal-rain/backdrop.jpg" };
    case "constellation":
      return stars(templateId === "karwa-chauth" ? "constellation/karwa-chauth.jpg" : "constellation/backdrop.jpg");
    case "rangoli":
      return rangoli(templateId === "holi" ? "rangoli/holi.jpg" : "rangoli/rakhi.jpg");
    case "phuljhari":
      return { ...beside, y: 292, ...lamplight, art: "phuljhari/congratulations.jpg" };
    case "lanterns":
      return lanterns(templateId === "eid" ? "lanterns/eid.jpg" : "lanterns/karwa-chauth.jpg");
  }
}

/** Rough width of `text` in the Lucy hand, in ems (measured on the font). */
function ems(text: string) {
  let w = 0;
  for (const ch of text) w += /[A-Z]/.test(ch) ? 0.66 : /[a-z]/.test(ch) ? 0.31 : ch === " " ? 0.24 : 0.5;
  return Math.max(w, 0.5);
}

export const borrowedOg = (scene: SceneId): SceneOg => async (card, size) => {
  const ground = groundFor(scene, card.templateId);
  const backdrop = ground && (await ogArt(ground.art));
  if (!backdrop) return null;

  const to = clip(card.content.recipientName?.trim() || "you", 24);
  const sender = clip(card.content.senderName?.trim() ?? "", 22);
  const from = sender ? `from ${sender}` : "Tap to open it";
  const [lucy, serif] = await Promise.all([
    localFont("Lucy.ttf"),
    googleFont("Playfair+Display", "ital,wght@1,500", `A letter for${from}${BRAND}`),
  ]);
  const fonts: Font[] = [];
  if (lucy) fonts.push({ name: "Lucy", data: lucy, weight: 400, style: "normal" });
  if (serif) fonts.push({ name: "Serif", data: serif, weight: 400, style: "italic" });
  const hand = lucy ? "Lucy" : "serif";
  const italic = { fontFamily: serif ? "Serif" : hand, fontStyle: "italic" as const };

  const px = Math.max(44, Math.min(ground.size, Math.floor(ground.width / ems(to))));
  const small = Math.round(24 + ground.size * 0.09);

  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", position: "relative", backgroundColor: "#1a1020" }}>
      <img src={backdrop} width={1200} height={630} style={{ position: "absolute", left: 0, top: 0 }} alt="" />
      <div
        style={{
          position: "absolute",
          left: ground.x - 400,
          top: ground.y - 200,
          width: 800,
          height: 400,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          whiteSpace: "nowrap",
          color: ground.ink,
          textShadow: ground.shadow,
        }}
      >
        <div style={{ display: "flex", ...italic, fontSize: small }}>A letter for</div>
        <div style={{ display: "flex", fontFamily: hand, fontSize: px, lineHeight: 1.1, color: ground.name }}>{to}</div>
        <div style={{ display: "flex", marginTop: 4, ...italic, fontSize: small }}>{from}</div>
      </div>
      <div style={{ position: "absolute", right: 26, bottom: 18, display: "flex", ...italic, fontSize: 18, color: "#ffffff", opacity: 0.75, textShadow: "0 1px 3px rgba(30,20,20,0.7)" }}>
        {BRAND}
      </div>
    </div>,
    { ...size, fonts },
  );
};
