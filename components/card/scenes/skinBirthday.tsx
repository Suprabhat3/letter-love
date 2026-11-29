import type { LetterSkin } from "./letterSkin";

/**
 * The birthday letter is a greeting card: the painted card (balloons, a bow,
 * wildflowers, three candles) framing the message. The card art is cut nine
 * ways (border-image), so its corners stay true at any letter length and only
 * the plain vines along the sides repeat.
 */
const CARD = "/openings/birthday-card/card-cover.webp";
/** Slices of the 1200 × 1680 card: the garland, the side vines, the candles. */
const SLICE = { top: 470, side: 200, bottom: 560 };
/** Drawn at 0.3 of the painting, so the vines stay slim on a phone. */
const SCALE = 0.3;
const B = {
  top: Math.round(SLICE.top * SCALE),
  side: Math.round(SLICE.side * SCALE),
  bottom: Math.round(SLICE.bottom * SCALE),
};

const INK = "#4a3226";
const SCRIPT = "#b0503c";
const GOLD = "#b8873a";
const CONFETTI =
  "radial-gradient(circle, rgba(255,226,190,0.38) 1.2px, transparent 1.8px) 0 0 / 14px 14px, radial-gradient(circle, rgba(255,196,170,0.25) 1px, transparent 1.6px) 7px 7px / 14px 14px";

function CardPaper({ back = false }: { back?: boolean }) {
  if (back) {
    return (
      <div
        aria-hidden
        className="absolute inset-0"
        style={{ background: "linear-gradient(180deg, #f8ecd9, #efdcc2)" }}
      />
    );
  }
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0"
      style={{
        borderStyle: "solid",
        borderColor: "transparent",
        borderWidth: `${B.top}px ${B.side}px ${B.bottom}px`,
        borderImageSource: `url("${CARD}")`,
        borderImageSlice: `${SLICE.top} ${SLICE.side} ${SLICE.bottom} fill`,
        borderImageRepeat: "stretch round",
      }}
    />
  );
}

/** "Happy Birthday" in foil small caps, with the age in gold if we have one. */
function Letterhead({ age }: { age?: string }) {
  const n = age?.replace(/[^\d]/g, "").slice(0, 3);
  return (
    <div aria-hidden className="pointer-events-none absolute inset-x-0 flex flex-col items-center" style={{ top: B.top - 28 }}>
      <p className="font-sans text-[10px] font-semibold uppercase tracking-[0.42em]" style={{ color: GOLD }}>
        Happy Birthday
      </p>
      {n ? (
        <p
          className="mt-1 font-serif text-[54px] font-semibold leading-none"
          style={{
            backgroundImage: "linear-gradient(170deg, #f8dc95 0%, #c9953f 38%, #fff0c4 52%, #b07a2c 70%, #e8bd6a 100%)",
            WebkitBackgroundClip: "text",
            backgroundClip: "text",
            color: "transparent",
            filter: "drop-shadow(0 1px 0 rgba(120,70,20,0.25))",
          }}
        >
          {n}
        </p>
      ) : (
        <CandleMark size={40} />
      )}
    </div>
  );
}

export function CandleMark({ size }: { size: number }) {
  return (
    <svg aria-hidden viewBox="0 0 32 48" width={size * (32 / 48)} height={size}>
      <path d="M16 3c3 4 4 7 4 9a4 4 0 0 1-8 0c0-2 1-5 4-9Z" fill="#f5b041" />
      <path d="M16 8c1.4 2 2 3.4 2 4.4a2 2 0 0 1-4 0c0-1 .6-2.4 2-4.4Z" fill="#fff3c4" />
      <rect x="12" y="18" width="8" height="27" rx="2" fill="#f7c9b8" />
      <path d="M12 23l8-3M12 30l8-3M12 37l8-3M12 44l8-3" stroke="#e0755f" strokeWidth="1.6" />
    </svg>
  );
}

/** Pressed into the wax: a candle flame. */
function SealFlame({ size }: { size: number }) {
  return (
    <svg aria-hidden viewBox="0 0 40 40" width={size} height={size}>
      <path
        d="M20 6c5 6 8 11 8 15a8 8 0 0 1-16 0c0-4 3-9 8-15Z"
        fill="#6b1a10"
        fillOpacity=".5"
        stroke="#ffd9a8"
        strokeOpacity=".45"
        strokeWidth="1.2"
      />
      <path d="M20 16c2 2.6 3 4.6 3 6a3 3 0 0 1-6 0c0-1.4 1-3.4 3-6Z" fill="#ffe7c2" fillOpacity=".5" />
    </svg>
  );
}

export const birthdaySkin: LetterSkin = {
  ink: INK,
  script: SCRIPT,
  foil: GOLD,
  radius: 0,
  // The card's deckled edge is in the painting, so no box shadow to betray the rectangle.
  paperShadow: "drop-shadow-[0_24px_40px_rgba(10,0,5,0.55)]",
  padTop: B.top + 96,
  pad: { x: B.side, bottom: B.bottom + 24 },
  Paper: CardPaper,
  Letterhead,

  salutation: (to) => (to ? `Dear ${to},` : "Dear you,"),
  closing: "With love, on your day,",
  signatureFallback: "Someone who's glad you were born",
  extra: {
    label: "✦ My wish for you ✦",
    background: "rgba(248,220,149,0.16)",
    border: "rgba(184,135,58,0.4)",
    text: "#8a4a2c",
  },
  skipClass: "border-orange-200/25 bg-[#2a1410]/80 text-orange-50/85 hover:bg-[#2a1410]/95",

  envelope: {
    back: `${CONFETTI}, linear-gradient(180deg, #c8644a, #a64a38)`,
    pocket: "linear-gradient(180deg, #e98a68 0%, #c9654b 100%)",
    flap: "linear-gradient(180deg, #f4a17f, #e3825f)",
    lining: `${CONFETTI}, linear-gradient(0deg, #f2c27a, #e8a65c)`,
    line: "#ffe0a8",
    label: { color: "#fff1dc", textShadow: "0 0 18px rgba(255,190,130,0.6)" },
    shadow: "0 30px 60px -18px rgba(20,5,0,0.8), 0 0 120px -20px rgba(255,170,110,0.4)",
    seal: {
      background: "radial-gradient(circle at 35% 30%, #e2563f, #a3261a 58%, #5c1009)",
      boxShadow:
        "0 8px 18px -6px rgba(0,0,0,0.6), inset 0 -3px 8px rgba(40,5,0,0.55), 0 0 0 3px rgba(212,160,70,0.45)",
      borderRadius: "48% 52% 50% 50% / 52% 48% 52% 48%",
    },
    burst: "radial-gradient(circle, rgba(255,240,210,0.95), rgba(255,170,110,0.45) 40%, transparent 70%)",
    cover: "linear-gradient(180deg, #fdf3e3, #f4e0c6)",
    coverInk: SCRIPT,
    shade: "from-[#5c2010]/45",
  },
  SealMark: ({ size }) => <SealFlame size={size} />,
  CoverMark: ({ size }) => <CandleMark size={size} />,
};
