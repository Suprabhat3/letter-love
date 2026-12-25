import { ImageResponse } from "next/og";
import { sceneLoan } from "@/lib/scenes";
import { ogArt, type SceneOg } from "../ogArt";
import { clip, googleFont, localFont, type Font } from "../ogFonts";

/**
 * Link previews for the Love family's painted openings: the card's own scene
 * with the recipient's name written into it in the scenes' "lucy" hand.
 *
 * - ribbonOg: the ribbon-tied bundle on sunlit linen, "For {name}" in ink on
 *   the envelope, the bow lying over it as on the card.
 * - paperBoatOg: the spring stream, the paper boat (the letter, folded) with
 *   "For {name}" written along its hull.
 *
 * Art is cut by scripts/og-art-love.py; the geometry constants below mirror
 * that script's. Names only, never the letter body.
 */

const INK = "#4d2a2a";
const BOAT_INK = "#4a3530";

/** Lucy averages ~0.36 em a character; leave a little room. */
const EM_PER_CHAR = 0.4;

/** Lucy's hairlines vanish at thumbnail size: thicken the stroke like a broader nib. */
const nib = (ink: string, px: number) =>
  `${px}px 0 0 ${ink}, -${px * 0.5}px ${px * 0.5}px 0 ${ink}, 0 ${px}px 0 ${ink}`;

type Lines = { lines: string[]; size: number };

/**
 * "For {name}" sized to a box: one line while it stays big, otherwise broken
 * at the space nearest the middle and set on two.
 */
function address(name: string, width: number, max: number, minOneLine: number, maxTwoLine: number): Lines {
  const text = `For ${name}`;
  const one = Math.min(max, width / (text.length * EM_PER_CHAR));
  if (one >= minOneLine) return { lines: [text], size: Math.floor(one) };
  const words = text.split(" ");
  let best = [text, ""];
  let bestLen = Infinity;
  for (let i = 1; i < words.length; i++) {
    const a = words.slice(0, i).join(" ");
    const b = words.slice(i).join(" ");
    const len = Math.max(a.length, b.length);
    if (len < bestLen) {
      bestLen = len;
      best = [a, b];
    }
  }
  const size = Math.min(maxTwoLine, width / (bestLen * EM_PER_CHAR));
  return { lines: best.filter(Boolean), size: Math.floor(size) };
}

/** `plain`: the letter only borrows the scene, so it may not be a love letter. */
function names(content: Record<string, string | undefined>, plain = false) {
  const recipient = clip(content.recipientName?.trim() || "you", 24);
  const sender = content.senderName?.trim();
  const kind = plain ? "A letter" : "A love letter";
  const line = sender ? `${kind} from ${clip(sender, 26)}` : `${kind}, just for you`;
  return { recipient, line };
}

async function loadFonts(lineText: string) {
  const [lucy, serif] = await Promise.all([
    localFont("Lucy.ttf"),
    googleFont("Cormorant+Garamond", "ital,wght@1,700", `${lineText}letterlove.fun`),
  ]);
  const fonts: Font[] = [];
  if (lucy) fonts.push({ name: "Lucy", data: lucy, weight: 400, style: "normal" });
  if (serif) fonts.push({ name: "Serif", data: serif, weight: 700, style: "italic" });
  return {
    fonts,
    hand: lucy ? "Lucy" : "serif",
    serif: serif ? "Serif" : lucy ? "Lucy" : "serif",
    serifSize: serif ? 1 : 0.92, // Lucy runs a touch larger than Cormorant
  };
}

// ---------------------------------------------------------------------------
// Ribbon bundle

const BUNDLE_W = 740;
const BUNDLE_H = Math.round((BUNDLE_W * 553) / 800);
const BUNDLE_CX = 600;
const BUNDLE_CY = 286;
const BUNDLE_TILT = -5;
/** bow.png: 43% of the bundle's width, padded 24 px for its baked shadow. */
const BOW = { w: 366, h: 449, pad: 24 };

export const ribbonOg: SceneOg = async (card, size) => {
  const [backdrop, bow] = await Promise.all([ogArt("ribbon/backdrop.jpg"), ogArt("ribbon/bow.png")]);
  if (!backdrop || !bow) return null;

  const { recipient, line } = names(card.content);
  const addr = address(recipient, 420, 124, 76, 84);
  const { fonts, hand, serif, serifSize } = await loadFonts(line);

  const left = BUNDLE_CX - BUNDLE_W / 2;
  const top = BUNDLE_CY - BUNDLE_H / 2;
  // The bow, as the card lays it: 43% wide, centred in a box 12%–98% down.
  const bowH = BOW.h - BOW.pad * 2;
  const bowTop = BUNDLE_H * 0.12 + (BUNDLE_H * 0.86 - bowH) / 2;
  const lineSize = Math.round((line.length > 34 ? 34 : 38) * serifSize);

  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", position: "relative", backgroundColor: "#d9c0aa" }}>
      {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text */}
      <img src={backdrop} width={1200} height={630} style={{ position: "absolute", left: 0, top: 0 }} />

      <div
        style={{
          position: "absolute",
          left,
          top,
          width: BUNDLE_W,
          height: BUNDLE_H,
          display: "flex",
          transform: `rotate(${BUNDLE_TILT}deg)`,
        }}
      >
        {/* The address, written on the envelope right of the bow. */}
        <div
          style={{
            position: "absolute",
            left: BUNDLE_W * 0.33,
            width: BUNDLE_W * 0.56,
            top: BUNDLE_H * 0.26,
            height: BUNDLE_H * 0.42,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            fontFamily: hand,
            fontSize: addr.size,
            lineHeight: 1.08,
            color: INK,
            textShadow: nib(INK, 1.1),
          }}
        >
          {addr.lines.map((l, i) => (
            <div key={i} style={{ display: "flex", whiteSpace: "nowrap" }}>
              {l}
            </div>
          ))}
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text */}
        <img
          src={bow}
          width={BOW.w}
          height={BOW.h}
          style={{
            position: "absolute",
            left: BUNDLE_W * 0.01 - BOW.pad,
            top: bowTop - BOW.pad,
          }}
        />
      </div>

      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 22,
          display: "flex",
          justifyContent: "center",
          fontFamily: serif,
          fontStyle: "italic",
          fontWeight: 700,
          fontSize: lineSize,
          color: "#fff6ec",
          textShadow: "0 1px 2px rgba(60,28,24,0.55), 0 0 18px rgba(70,34,28,0.55)",
        }}
      >
        {line}
      </div>
      <div
        style={{
          position: "absolute",
          right: 26,
          top: 18,
          display: "flex",
          fontFamily: serif,
          fontStyle: "italic",
          fontSize: 19,
          color: "#fff4ea",
          opacity: 0.8,
          textShadow: "0 1px 3px rgba(60,28,24,0.5)",
        }}
      >
        letterlove.fun
      </div>
    </div>,
    { ...size, fonts },
  );
};

// ---------------------------------------------------------------------------
// Paper boat

const BOAT_W = 860;
const BOAT_H = Math.round((BOAT_W * 333) / 760);
const BOAT_CX = 600;
const BOAT_CY = 250;
const BOAT_TILT = -3;

export const paperBoatOg: SceneOg = async (card, size) => {
  const backdrop = await ogArt("paper-boat/backdrop.jpg");
  if (!backdrop) return null;

  const { recipient, line } = names(card.content, Boolean(sceneLoan(card.templateId, "paper-boat")));
  const addr = address(recipient, 380, 84, 58, 50);
  const { fonts, hand, serif, serifSize } = await loadFonts(line);
  const lineSize = Math.round((line.length > 34 ? 36 : 40) * serifSize);

  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", position: "relative", backgroundColor: "#5f9c88" }}>
      {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text */}
      <img src={backdrop} width={1200} height={630} style={{ position: "absolute", left: 0, top: 0 }} />

      <div
        style={{
          position: "absolute",
          left: BOAT_CX - BOAT_W / 2,
          top: BOAT_CY - BOAT_H / 2,
          width: BOAT_W,
          height: BOAT_H,
          display: "flex",
          transform: `rotate(${BOAT_TILT}deg)`,
        }}
      >
        {/* Written along the hull's broad front panel. */}
        <div
          style={{
            position: "absolute",
            // Sprite coordinates (760 wide) scaled to the drawn boat.
            left: (436 - 190) * (BOAT_W / 760),
            width: 380 * (BOAT_W / 760),
            top: (234 - 66) * (BOAT_W / 760),
            height: 132 * (BOAT_W / 760),
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            transform: "rotate(-7deg)",
            fontFamily: hand,
            fontSize: addr.size,
            lineHeight: 0.98,
            color: BOAT_INK,
            opacity: 0.92,
            textShadow: nib(BOAT_INK, 1),
          }}
        >
          {addr.lines.map((l, i) => (
            <div key={i} style={{ display: "flex", whiteSpace: "nowrap" }}>
              {l}
            </div>
          ))}
        </div>
      </div>

      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 30,
          display: "flex",
          justifyContent: "center",
          fontFamily: serif,
          fontStyle: "italic",
          fontWeight: 700,
          fontSize: lineSize,
          color: "#fffbea",
          textShadow: "0 1px 2px rgba(8,40,34,0.6), 0 0 20px rgba(8,44,36,0.6)",
        }}
      >
        {line}
      </div>
      <div
        style={{
          position: "absolute",
          right: 26,
          bottom: 12,
          display: "flex",
          fontFamily: serif,
          fontStyle: "italic",
          fontSize: 18,
          color: "#f4fbef",
          opacity: 0.75,
        }}
      >
        letterlove.fun
      </div>
    </div>,
    { ...size, fonts },
  );
};
