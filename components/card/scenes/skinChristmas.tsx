import type { LetterSkin } from "./letterSkin";
import { diwaliSkin } from "./skinDiwali";

const PINE = "#1d5a43";
const BERRY = "#8a1230";
const BRASS = "#a8741f";
const SNOW = "radial-gradient(circle, #ffffff2e 1.3px, transparent 1.9px) 0 0 / 22px 22px, radial-gradient(circle, #ffffff1f 1px, transparent 1.5px) 11px 9px / 22px 22px";

/** The five-line star, drawn without lifting the pen. */
function PenStar({ size, color = "#fff0bd" }: { size: number; color?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 100 100" width={size} height={size} fill="none" stroke={color} strokeWidth="6" strokeLinejoin="round" strokeLinecap="round">
      <path d="M27 86 50 12 75 85 12 40 88 39 27 86" />
    </svg>
  );
}

/** Winter-white paper with the street they lit standing along the bottom. */
function Paper({ back = false }: { back?: boolean }) {
  if (back) return <div aria-hidden className="absolute inset-0 bg-linear-to-b from-[#e3e6f6] to-[#ccd2ec]" />;
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden bg-linear-to-b from-[#fbfbff] via-[#f4f5fd] to-[#dfe3f6]">
      <div className="absolute inset-x-0 top-9 flex justify-center">
        <PenStar size={46} color={BRASS} />
      </div>
      <div className="absolute inset-x-0 bottom-0 h-40 bg-contain bg-bottom bg-repeat-x"
        style={{ backgroundImage: "url(/openings/city/street.webp)", bottom: 14 }} />
      <div className="absolute inset-x-0 bottom-0 h-6 bg-linear-to-b from-[#eef0fc00] via-[#eef0fc] to-white" />
    </div>
  );
}

export const christmasSkin: LetterSkin = {
  ...diwaliSkin,
  ink: "#28304f",
  script: BERRY,
  foil: BRASS,
  radius: 8,
  padTop: 132,
  pad: { x: 14, bottom: 208 },
  paperShadow: "shadow-[0_30px_80px_-24px_rgba(0,0,0,0.75),0_0_120px_-30px_rgba(255,200,110,0.5)]",
  Paper,
  Letterhead: () => (
    <div aria-hidden className="absolute inset-x-6 top-24 text-center font-serif text-sm italic" style={{ color: PINE }}>
      Merry Christmas
    </div>
  ),
  closing: "Merry Christmas, with love,",
  signatureFallback: "Someone who left a light on",
  skipClass: "border-indigo-100/25 bg-[#0e1136]/85 text-indigo-50/90 hover:bg-[#0e1136]",
  envelope: {
    ...diwaliSkin.envelope,
    back: `${SNOW}, linear-gradient(#123a2c, #0d2c22)`,
    pocket: "linear-gradient(#23694f, #17493a)",
    flap: "linear-gradient(#2c7c5e, #1d5a43)",
    lining: `${SNOW}, linear-gradient(0deg, #7a1029, #5c0b1f)`,
    seal: {
      background: "radial-gradient(circle at 35% 30%, #c3304f, #8a1230 58%, #540a1d)",
      boxShadow: "0 8px 18px -6px rgba(0,0,0,0.6), inset 0 -3px 8px rgba(40,0,10,0.55), 0 0 0 3px rgba(255,207,107,0.3)",
    },
    cover: "linear-gradient(#f6f7fe, #dfe3f6)",
    coverInk: BERRY,
    shade: "from-[#1a1f4a]/50",
  },
  SealMark: ({ size }) => <PenStar size={size} />,
  CoverMark: ({ size }) => <PenStar size={size} color={BRASS} />,
};
