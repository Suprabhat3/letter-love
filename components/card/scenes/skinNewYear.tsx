import type { LetterSkin } from "./letterSkin";
import { diwaliSkin } from "./skinDiwali";

function NorthStar({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="#24375d" aria-hidden>
      <circle cx="24" cy="24" r="15" fill="none" stroke="#996322" strokeDasharray="1 3" />
      <path d="M24 1l3 18 10-8-8 10 18 3-18 3 8 10-10-8-3 18-3-18-10 8 8-10-18-3 18-3-8-10 10 8Z" />
      <circle cx="24" cy="24" r="3" fill="#ffd387" />
    </svg>
  );
}

export const newYearSkin: LetterSkin = {
  ...diwaliSkin,
  ink: "#212f49",
  script: "#233f73",
  foil: "#996322",
  radius: 6,
  padTop: 128,
  Letterhead: ({ year }) => (
    <div className="absolute inset-x-6 top-21 truncate text-center font-serif text-sm uppercase tracking-widest text-[#895920]">
      Happy New Year {year}
    </div>
  ),
  paperShadow: "shadow-[0_25px_85px_#04081999]",
  Paper: ({ back }) => (
    <div aria-hidden className="absolute inset-0 bg-linear-to-b from-[#fff1d7] via-[#fffaf0] to-[#f6e5cf]">
      <div className="absolute inset-3 border-4 border-double border-[#ae792c]/50" />
      {!back && <div className="absolute inset-x-0 top-8 flex items-center justify-center gap-4 text-[#89602c]">
        ✦ <NorthStar size={48} /> ✦
      </div>}
    </div>
  ),
  closing: "Here’s to the year ahead,",
  signatureFallback: "Someone cheering you on",
  skipClass: "bg-[#122443] text-amber-100 border-amber-100/30",
  envelope: {
    ...diwaliSkin.envelope,
    back: "#10213b",
    pocket: "linear-gradient(#283f69, #101e3e)",
    flap: "linear-gradient(#385585, #1c3056)",
    lining: "#0b152e",
    coverInk: "#233f73",
    shade: "from-[#10213b]/60",
  },
  SealMark: NorthStar,
  CoverMark: NorthStar,
};
