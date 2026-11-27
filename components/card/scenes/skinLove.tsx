import type { CSSProperties } from "react";
import type { LetterSkin } from "./letterSkin";

/** Rose gold: the rules, the small caps, the foil on the envelope. */
const ROSE_GOLD = "#b76e79";
const FOIL = "#f3c3b0";
const WINE = "#9b2c4a";
const SAGE = "#8a9a6b";

const ROSE_HI = "#c2475f";
const ROSE = "#a3304a";
const ROSE_LO = "#5e1428";
const HEARTS = `radial-gradient(circle, rgba(243,195,176,0.32) 1px, transparent 1.5px) 0 0 / 12px 12px`;

const NOISE =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='220' height='220'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.8' numOctaves='3' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 0.45 0 0 0 0 0.22 0 0 0 0 0.2 0 0 0 0.18 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")";

/**
 * A torn, deckled edge as a clip-path. Offsets are in px from each edge and
 * positions in %, so the tear stays a few pixels deep on a sheet of any size.
 * Deterministic, so every fold panel of the ceremony tears identically.
 */
const DECKLE = (() => {
  let seed = 7;
  const r = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  const depth = () => (0.4 + r() * 2.6).toFixed(1);
  const pts: string[] = [];
  const H = 40;
  const V = 90;
  for (let i = 0; i <= H; i++) pts.push(`${((i / H) * 100).toFixed(2)}% ${depth()}px`);
  for (let i = 1; i <= V; i++) pts.push(`calc(100% - ${depth()}px) ${((i / V) * 100).toFixed(2)}%`);
  for (let i = H - 1; i >= 0; i--) pts.push(`${((i / H) * 100).toFixed(2)}% calc(100% - ${depth()}px)`);
  for (let i = V - 1; i >= 1; i--) pts.push(`${depth()}px ${((i / V) * 100).toFixed(2)}%`);
  return `polygon(${pts.join(",")})`;
})();

/** Aged cream paper, deckled, with a pressed-flower letterhead and a rose-gold rule. */
function LovePaper({ back = false }: { back?: boolean }) {
  if (back) {
    return (
      <div
        aria-hidden
        className="absolute inset-0"
        style={{ backgroundImage: `${NOISE}, linear-gradient(180deg, #f1dccd, #e6c9b6)`, clipPath: DECKLE }}
      />
    );
  }
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0" style={{ clipPath: DECKLE }}>
      <div
        className="absolute inset-0"
        style={{
          backgroundImage: `${NOISE}, radial-gradient(130% 70% at 50% 0%, #fffaf4 0%, #fcf1e6 45%, #f4dfd0 100%)`,
        }}
      />
      {/* Candlelight falling off at the edges, a touch of rose in it. */}
      <div className="absolute inset-0" style={{ boxShadow: "inset 0 0 90px rgba(160,70,80,0.2)" }} />

      {/* Thin rose-gold rule. */}
      <div className="absolute inset-4 rounded-[3px] border" style={{ borderColor: "rgba(183,110,121,0.55)" }} />
      <div className="absolute inset-[21px] rounded-[2px] border" style={{ borderColor: "rgba(183,110,121,0.22)" }} />

      {/* Pressed flowers, as if they had been kept between these pages. */}
      <Sprig className="-left-1 -top-1 h-28 w-28" />
      <Sprig className="-bottom-1 -right-1 h-24 w-24" style={{ transform: "rotate(180deg)" }} />

      {/* Letterhead. */}
      <div className="absolute inset-x-0 top-8 flex flex-col items-center">
        <Rosebud size={40} />
        <p className="mt-1 font-handwriting text-[19px] leading-none" style={{ color: WINE }}>
          with all my love
        </p>
        <p className="mt-2 font-sans text-[9px] font-semibold uppercase tracking-[0.42em]" style={{ color: ROSE_GOLD }}>
          A love letter
        </p>
        <HeartRule className="mt-3" />
      </div>

      <div className="absolute inset-x-0 bottom-7 flex justify-center">
        <HeartRule />
      </div>
    </div>
  );
}

function HeartRule({ className = "" }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 160 14" className={`h-3.5 w-40 ${className}`} fill="none">
      <path d="M2 7h62M96 7h62" stroke={ROSE_GOLD} strokeOpacity=".6" strokeWidth="1" />
      <path
        d="M80 12.5C74 8.6 71.5 6.2 71.5 3.9 71.5 2.2 72.8 1 74.4 1c1.4 0 2.6.8 3.2 2 .3.6 2.5.6 2.8 0 .6-1.2 1.8-2 3.2-2 1.6 0 2.9 1.2 2.9 2.9 0 2.3-2.5 4.7-8.5 8.6Z"
        transform="translate(0 0.5)"
        fill={WINE}
        fillOpacity=".85"
      />
      <circle cx="67" cy="7" r="1.4" fill={ROSE_GOLD} />
      <circle cx="93" cy="7" r="1.4" fill={ROSE_GOLD} />
    </svg>
  );
}

/** A small pressed sprig: a curved stem, sage leaves, two dried roses and buds. */
function Sprig({ className, style }: { className: string; style?: CSSProperties }) {
  return (
    <svg aria-hidden viewBox="0 0 100 100" className={`absolute ${className}`} style={{ opacity: 0.85, ...style }} fill="none">
      <path d="M8 8C26 22 38 36 46 58" stroke={SAGE} strokeOpacity=".7" strokeWidth="1.3" strokeLinecap="round" />
      <path d="M22 18c-2-8 4-12 9-10-1 6-4 9-9 10Z" fill={SAGE} fillOpacity=".55" />
      <path d="M31 30c6-4 12-2 13 3-6 2-10 1-13-3Z" fill={SAGE} fillOpacity=".5" />
      <path d="M38 42c-5 2-9 8-6 12 5-2 7-7 6-12Z" fill={SAGE} fillOpacity=".5" />
      <path d="M16 12c4-1 8 1 8 1" stroke={SAGE} strokeOpacity=".5" strokeWidth="1" />
      <g transform="translate(46 60)">
        <circle r="8" fill="#c96a7d" fillOpacity=".55" />
        <path d="M-5-2c2-4 8-4 10 0-3 4-7 4-10 0Z" fill="#a3304a" fillOpacity=".5" />
        <circle r="2.6" fill="#7e1d36" fillOpacity=".55" />
      </g>
      <g transform="translate(27 14)">
        <circle r="5" fill="#d98a96" fillOpacity=".5" />
        <circle r="1.8" fill="#9b2c4a" fillOpacity=".5" />
      </g>
      <ellipse cx="40" cy="26" rx="2.6" ry="3.8" transform="rotate(-30 40 26)" fill="#c96a7d" fillOpacity=".55" />
      <circle cx="52" cy="46" r="1.6" fill={ROSE_GOLD} fillOpacity=".5" />
      <circle cx="14" cy="30" r="1.2" fill={ROSE_GOLD} fillOpacity=".45" />
    </svg>
  );
}

/** A rosebud on a short stem: the letterhead mark. */
export function Rosebud({ size = 40 }: { size?: number }) {
  return (
    <svg aria-hidden viewBox="0 0 48 48" width={size} height={size}>
      <path d="M24 46V26" stroke={SAGE} strokeWidth="1.6" strokeLinecap="round" />
      <path d="M24 38c-6-1-9-5-9-8 5 0 8 3 9 8Z" fill={SAGE} fillOpacity=".8" />
      <path d="M24 34c5-1 8-4 8-7-4 0-7 2-8 7Z" fill={SAGE} fillOpacity=".7" />
      <path d="M15 14c0 8 4 13 9 13s9-5 9-13c-3 3-6 3-9 0-3 3-6 3-9 0Z" fill="#a3304a" />
      <path d="M18 9c2 3 6 5 6 9 0-4 4-6 6-9-2-3-10-3-12 0Z" fill="#c2475f" />
      <path d="M20 13c2 1 3 3 4 5 1-2 2-4 4-5" stroke="#5e1428" strokeOpacity=".55" strokeWidth="1" fill="none" />
      <path d="M15 14c2 4 5 6 9 6" stroke="#5e1428" strokeOpacity=".35" strokeWidth="1" fill="none" />
    </svg>
  );
}

/** Embossed into the wax: a heart with a little highlight. */
function SealHeart({ size }: { size: number }) {
  return (
    <svg aria-hidden viewBox="0 0 40 40" width={size} height={size}>
      <path
        d="M20 33C9 25 5 20 5 14.5 5 10.4 8.2 7.5 12 7.5c3.3 0 5.9 2 7 4.6.4.9 1.6.9 2 0 1.1-2.6 3.7-4.6 7-4.6 3.8 0 7 2.9 7 7 0 5.5-4 10.5-15 18.5Z"
        fill="#5e1428"
        fillOpacity=".55"
        stroke="#f3c3b0"
        strokeOpacity=".45"
        strokeWidth="1.2"
      />
      <path d="M10 14c0-2.4 1.6-3.8 3.6-3.8" stroke="#ffe4ea" strokeOpacity=".55" strokeWidth="1.4" strokeLinecap="round" fill="none" />
    </svg>
  );
}

export const loveSkin: LetterSkin = {
  ink: "#4a2530",
  script: WINE,
  foil: ROSE_GOLD,
  radius: 4,
  paperShadow: "shadow-[0_30px_80px_-24px_rgba(20,0,10,0.8),0_0_140px_-30px_rgba(244,114,182,0.45)]",
  padTop: 156,
  Paper: LovePaper,

  salutation: (to, petName) => {
    const name = petName?.trim() || to;
    return name ? `My dearest ${name},` : "My dearest,";
  },
  closing: "Forever yours,",
  signatureFallback: "Yours, always",
  extra: {
    label: "♡ Remember when… ♡",
    background: "rgba(183,110,121,0.08)",
    border: "rgba(183,110,121,0.35)",
    text: "#7a2a3e",
  },
  skipClass:
    "border-rose-200/25 bg-[#2a0b16]/80 text-rose-50/85 hover:bg-[#2a0b16]/95",

  envelope: {
    back: `${HEARTS}, linear-gradient(180deg, ${ROSE_LO}, #74192f)`,
    pocket: `linear-gradient(180deg, ${ROSE} 0%, #7d1f37 100%)`,
    flap: `linear-gradient(180deg, ${ROSE_HI}, ${ROSE})`,
    lining: `${HEARTS}, linear-gradient(0deg, #6a1730, ${ROSE_LO})`,
    line: FOIL,
    label: { color: "#fde3dc", textShadow: "0 0 18px rgba(253,164,175,0.55)" },
    shadow: "0 30px 60px -18px rgba(20,0,10,0.8), 0 0 120px -20px rgba(244,114,182,0.4)",
    seal: {
      background: "radial-gradient(circle at 35% 30%, #d6566f, #8e1b34 58%, #4f0c1d)",
      boxShadow: "0 8px 18px -6px rgba(0,0,0,0.6), inset 0 -3px 8px rgba(40,0,10,0.55), 0 0 0 3px rgba(142,27,52,0.35)",
      // Wax is never a perfect circle.
      borderRadius: "48% 52% 50% 50% / 52% 48% 52% 48%",
    },
    burst: "radial-gradient(circle, rgba(255,228,234,0.95), rgba(244,114,182,0.4) 40%, transparent 70%)",
    cover: "linear-gradient(180deg, #fbefe6, #f2dccd)",
    coverInk: WINE,
    shade: "from-[#5e1428]/50",
  },
  SealMark: ({ size }) => <SealHeart size={size} />,
  CoverMark: ({ size }) => <Rosebud size={size} />,
};
