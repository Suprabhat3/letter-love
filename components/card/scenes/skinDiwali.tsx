import type { CSSProperties } from "react";
import type { LetterSkin } from "./letterSkin";

const GOLD = "#b8860b";
const FOIL = "#e0b44c";
const RED_HI = "#9b2335";
const RED = "#6e1626";
const RED_LO = "#3d0a14";
const DOTS = `radial-gradient(circle, rgba(224,180,76,0.38) 1.1px, transparent 1.6px) 0 0 / 13px 13px`;

const NOISE =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='220' height='220'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 0.45 0 0 0 0 0.3 0 0 0 0 0.1 0 0 0 0.22 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")";

/** Handmade paper, a double gold rule, and a printed "Shubh Deepavali" letterhead. */
function DiwaliPaper({ back = false }: { back?: boolean }) {
  if (back) {
    return (
      <div
        aria-hidden
        className="absolute inset-0"
        style={{ backgroundImage: `${NOISE}, linear-gradient(180deg, #ecd9b0, #e2c994)` }}
      />
    );
  }
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0">
      <div
        className="absolute inset-0"
        style={{
          backgroundImage: `${NOISE}, radial-gradient(130% 70% at 50% 0%, #fffaf0 0%, #fbf0d9 45%, #f1dfba 100%)`,
        }}
      />
      {/* Warm vignette, like lamplight falling off at the edges. */}
      <div className="absolute inset-0" style={{ boxShadow: "inset 0 0 90px rgba(150,90,20,0.22)" }} />

      {/* Double gold rule. */}
      <div className="absolute inset-3 rounded-[10px] border-[1.5px]" style={{ borderColor: "rgba(184,134,11,0.75)" }} />
      <div className="absolute inset-[18px] rounded-[7px] border" style={{ borderColor: "rgba(184,134,11,0.35)" }} />

      <Corner className="left-2 top-2" />
      <Corner className="right-2 top-2" style={{ transform: "scaleX(-1)" }} />
      <Corner className="bottom-2 left-2" style={{ transform: "scaleY(-1)" }} />
      <Corner className="bottom-2 right-2" style={{ transform: "scale(-1)" }} />

      {/* Letterhead. */}
      <div className="absolute inset-x-0 top-8 flex flex-col items-center">
        <Diya size={44} />
        <p className="mt-1 text-[13px] leading-none tracking-wide" style={{ color: "#8a2a12" }} lang="hi">
          शुभ दीपावली
        </p>
        <p className="mt-1.5 font-sans text-[9px] font-semibold uppercase tracking-[0.42em]" style={{ color: GOLD }}>
          Shubh Deepavali
        </p>
        <Divider className="mt-3" />
      </div>

      {/* Footer flourish. */}
      <div className="absolute inset-x-0 bottom-7 flex justify-center">
        <Divider />
      </div>
    </div>
  );
}

function Corner({ className, style }: { className: string; style?: CSSProperties }) {
  return (
    <svg aria-hidden viewBox="0 0 64 64" className={`absolute h-14 w-14 ${className}`} style={style} fill="none">
      <path d="M6 62V24Q6 6 24 6h38" stroke={GOLD} strokeWidth="1.6" />
      <path d="M12 62V27q0-15 15-15h35" stroke={GOLD} strokeOpacity=".5" strokeWidth="1" />
      <path d="M22 31c-7 0-8-10-1-14s12 6 6 10c-2 1-3 2-5 4Z" fill={GOLD} fillOpacity=".75" />
      <circle cx="38" cy="18" r="1.6" fill={GOLD} />
      <circle cx="46" cy="18" r="1.2" fill={GOLD} fillOpacity=".7" />
      <circle cx="18" cy="38" r="1.6" fill={GOLD} />
      <circle cx="18" cy="46" r="1.2" fill={GOLD} fillOpacity=".7" />
    </svg>
  );
}

function Divider({ className = "" }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 160 12" className={`h-3 w-40 ${className}`} fill="none">
      <path d="M2 6h60M98 6h60" stroke={GOLD} strokeOpacity=".6" strokeWidth="1" />
      <path d="M80 1l5 5-5 5-5-5z" fill={GOLD} />
      <circle cx="68" cy="6" r="1.6" fill={GOLD} />
      <circle cx="92" cy="6" r="1.6" fill={GOLD} />
    </svg>
  );
}

export function Diya({ size = 40, className = "" }: { size?: number; className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 48 48" width={size} height={size} className={className}>
      <defs>
        <radialGradient id="ll-diya-flame" cx="50%" cy="70%" r="60%">
          <stop offset="0%" stopColor="#fffbe6" />
          <stop offset="45%" stopColor="#fcd34d" />
          <stop offset="100%" stopColor="#f97316" />
        </radialGradient>
        <linearGradient id="ll-diya-bowl" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#c2410c" />
          <stop offset="100%" stopColor="#7c2d12" />
        </linearGradient>
      </defs>
      <circle cx="24" cy="22" r="13" fill="#fbbf24" opacity=".18" className="ll-diya-halo" />
      <g className="ll-diya-flame" style={{ transformOrigin: "24px 30px" }}>
        <path d="M24 12c4 6 6 10 4 14-1 3-7 3-8 0-2-4 0-8 4-14Z" fill="url(#ll-diya-flame)" />
      </g>
      <path d="M8 30h32c-2 8-9 12-16 12S10 38 8 30Z" fill="url(#ll-diya-bowl)" />
      <path d="M8 30h32" stroke="#fcd34d" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M14 35h20" stroke="#fcd34d" strokeOpacity=".5" strokeWidth="1" strokeDasharray="1 3" strokeLinecap="round" />
    </svg>
  );
}

export const diwaliSkin: LetterSkin = {
  ink: "#4a1d12",
  script: "#8a2a12",
  foil: GOLD,
  radius: 14,
  paperShadow: "shadow-[0_30px_80px_-24px_rgba(0,0,0,0.75),0_0_140px_-30px_rgba(251,191,36,0.45)]",
  padTop: 148,
  Paper: DiwaliPaper,

  salutation: (to) => (to ? `Dear ${to},` : "Dear you,"),
  closing: "With love and light,",
  signatureFallback: "Someone who loves you",
  extra: {
    label: "✦ My wish for you ✦",
    background: "rgba(184,134,11,0.09)",
    border: "rgba(184,134,11,0.35)",
    text: "#7a3b08",
  },
  skipClass:
    "border-amber-200/25 bg-[#1a0d06]/80 text-amber-100/85 hover:bg-[#1a0d06]/95",

  envelope: {
    back: `${DOTS}, linear-gradient(180deg, ${RED_LO}, #57101e)`,
    pocket: `linear-gradient(180deg, ${RED} 0%, #561020 100%)`,
    flap: `linear-gradient(180deg, ${RED_HI}, ${RED})`,
    lining: `${DOTS}, linear-gradient(0deg, #4a0d19, ${RED_LO})`,
    line: FOIL,
    label: { color: FOIL, textShadow: "0 0 18px rgba(224,180,76,0.45)" },
    shadow: "0 30px 60px -18px rgba(0,0,0,0.8), 0 0 120px -20px rgba(251,191,36,0.35)",
    seal: {
      background: "radial-gradient(circle at 35% 30%, #f6d77e, #c99428 55%, #8a5a0e)",
      boxShadow: "0 8px 18px -6px rgba(0,0,0,0.6), inset 0 -3px 8px rgba(90,50,0,0.5), 0 0 0 3px rgba(201,148,40,0.35)",
    },
    burst: "radial-gradient(circle, rgba(255,236,170,0.9), rgba(251,191,36,0.35) 40%, transparent 70%)",
    cover: "linear-gradient(180deg, #f6e7c6, #ecd6a6)",
    coverInk: "#8a2a12",
    shade: "from-[#5a3410]/60",
  },
  SealMark: ({ size }) => <Diya size={size} />,
  CoverMark: ({ size }) => <Diya size={size} />,
};
