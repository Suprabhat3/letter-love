import type { LetterSkin } from "./letterSkin";
import { diwaliSkin } from "./skinDiwali";

const NIGHT = "#2b2063";
const EMBER = "#9a4418";
const CORD = "#4b3551";

const n = (v: number) => Math.round(v * 10) / 10;

/** The mirror ball, tile by tile: narrower towards the edge, as on a sphere. */
const TILES = (() => {
  const shades = ["#fff4d6", "#ffd98c", "#d9ccff", "#a79cf0", "#7a70cf", "#574fae", "#ffb3a0", "#b5dcff"];
  const out: { d: string; fill: string }[] = [];
  const rows = 8;
  for (let i = 0; i < rows; i++) {
    const a = -Math.PI / 2 + (Math.PI * i) / rows;
    const b = a + (Math.PI / rows) * 0.88;
    const cols = Math.max(3, Math.round(8 * Math.cos((a + b) / 2)));
    for (let j = 0; j < cols; j++) {
      const l = -Math.PI / 2 + (Math.PI * j) / cols;
      const m = l + (Math.PI / cols) * 0.88;
      const at = (p: number, q: number) => `${n(24 + 21 * Math.cos(p) * Math.sin(q))} ${n(24 + 21 * Math.sin(p))}`;
      out.push({ d: `M${at(a, l)}L${at(a, m)}L${at(b, m)}L${at(b, l)}Z`, fill: shades[(i * 5 + j * 3 + ((i * j) % 4)) % shades.length] });
    }
  }
  return out;
})();

function MirrorBall({ size }: { size: number }) {
  return (
    <svg aria-hidden width={size} height={size} viewBox="0 0 48 48">
      <circle cx="24" cy="24" r="21.6" fill="#241a57" />
      {TILES.map((t) => <path key={t.d} d={t.d} fill={t.fill} />)}
      <circle cx="17" cy="15" r="5" fill="#fff" opacity=".35" />
    </svg>
  );
}

/**
 * The patches of light a mirror ball throws on a wall: they run outwards from
 * the ball in arcs, and stretch the further they land. [x %, y px, w, h, turn, colour]
 */
const PATCHES = Array.from({ length: 54 }, (_, i) => {
  const ring = i % 6;
  const step = Math.floor(i / 6);
  const a = Math.PI * (0.07 + (0.86 * (step + (ring % 2) * 0.5)) / 9);
  const far = 120 + ring * 118;
  return [n(50 + (Math.cos(a) * far) / 5.4), n(76 + Math.sin(a) * far * 1.15), n(9 + ring * 2.6), n(9 + ring * 1.2), n((a * 180) / Math.PI - 90), (i * 7) % 4] as const;
}).filter(([x]) => x > 1 && x < 97);
const LIGHTS = ["#cdbcff", "#ffd3a1", "#bcd8ff", "#ffc2c9"];

/** Bulbs on the string over the letter: [x of 400, y]. */
const BULBS = [[34, 27], [84, 41], [136, 46], [264, 46], [316, 41], [366, 27]];

/** Tiles that never made it back onto the ball, lying along the bottom. */
const FALLEN = [[18, 34, 22, "#a79cf0"], [52, 22, -14, "#ffd98c"], [86, 40, 40, "#d9ccff"], [292, 38, -32, "#b5dcff"], [330, 24, 12, "#7a70cf"], [362, 36, 50, "#ffb3a0"]] as const;

/** Paper under party light: patches from the ball, the bulbs above, fallen tiles below. */
function Paper({ back = false }: { back?: boolean }) {
  if (back) return <div aria-hidden className="absolute inset-0 bg-linear-to-b from-[#e2dcf6] to-[#cfc7ee]" />;
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden bg-linear-to-b from-[#f3effe] via-[#faf7ff] to-[#ece6fb]">
      {PATCHES.map(([x, y, w, h, turn, c], i) => (
        <span key={i} className="absolute block"
          style={{ left: `${x}%`, top: y, width: w, height: h, borderRadius: 2, background: LIGHTS[c], opacity: 0.34, transform: `rotate(${turn}deg) skewX(8deg)` }} />
      ))}
      <svg className="absolute left-0 top-0 h-auto w-full" viewBox="0 0 400 66" fill="none">
        <path d="M-4 4C50 40 140 46 200 6 260 46 350 40 404 4" stroke={CORD} strokeWidth="2" />
        {BULBS.map(([x, y]) => (
          <g key={x}>
            <circle cx={x} cy={y} r="15" fill="#ffc56b" opacity=".28" />
            <rect x={x - 3} y={y - 11} width="6" height="6" rx="1" fill={CORD} />
            <ellipse cx={x} cy={y + 1} rx="6" ry="7" fill="#ffd27a" stroke="#d98a2b" strokeWidth=".8" />
            <ellipse cx={x - 1} cy={y} rx="2.4" ry="3.4" fill="#fffbe8" />
          </g>
        ))}
      </svg>
      <div className="absolute inset-x-0 top-0 flex flex-col items-center">
        <span className="block h-8 w-0.5" style={{ background: CORD }} />
        <MirrorBall size={72} />
      </div>
      <svg className="absolute inset-x-0 bottom-0 h-auto w-full" viewBox="0 0 400 56">
        {FALLEN.map(([x, y, turn, fill]) => (
          <g key={x} transform={`translate(${x} ${y}) rotate(${turn}) skewX(-14)`}>
            <rect x="-8" y="-5" width="17" height="13" rx="1" fill={NIGHT} opacity=".18" transform="translate(2 3)" />
            <rect x="-8" y="-6" width="16" height="12" rx="1" fill={fill} />
            <path d="M-8-6H4L-8 3Z" fill="#fff" opacity=".55" />
          </g>
        ))}
      </svg>
    </div>
  );
}

/** Rows of small mirrors, for the inside of the flap. */
const MIRRORS = [
  "repeating-linear-gradient(0deg, #1d1549 0 1.5px, transparent 1.5px 18px)",
  "repeating-linear-gradient(90deg, #1d1549 0 1.5px, transparent 1.5px 18px)",
  "repeating-linear-gradient(90deg, #ffe3ab88 0 18px, transparent 18px 72px, #b5dcff66 72px 90px, transparent 90px 126px)",
  "repeating-linear-gradient(0deg, #ffffff55 0 18px, transparent 18px 54px, #ffb3a055 54px 72px, transparent 72px 90px)",
  "linear-gradient(#8f85dd, #6158b5)",
].join(", ");

export const rooftopSkin: LetterSkin = {
  ...diwaliSkin,
  ink: "#2c2450",
  script: "#5a2a8c",
  foil: EMBER,
  radius: 5,
  padTop: 172,
  pad: { x: 14, bottom: 96 },
  paperShadow: "shadow-[0_30px_80px_-24px_rgba(0,0,0,0.75),0_0_120px_-30px_rgba(255,190,120,0.55)]",
  Paper,
  Letterhead: ({ year }) => (
    <div className="absolute inset-x-6 top-28 truncate text-center font-serif text-lg italic" style={{ color: EMBER }}>
      Hello{year?.trim() ? `, ${year.trim()}` : ", new year"}
    </div>
  ),
  closing: "See you on the other side of midnight,",
  signatureFallback: "Someone standing next to you",
  extra: { label: "One more thing", background: "rgba(90,42,140,0.07)", border: "rgba(90,42,140,0.25)", text: "#4a2478" },
  skipClass: "border-violet-100/25 bg-[#1c124a]/85 text-violet-50/90 hover:bg-[#1c124a]",
  envelope: {
    ...diwaliSkin.envelope,
    back: "linear-gradient(#33256f, #1f1650)",
    pocket: "linear-gradient(#4a3795, #33256f)",
    flap: "linear-gradient(#5c47ad, #45338c)",
    lining: MIRRORS,
    line: "#ffc27a",
    label: { color: "#ffe2b0", textShadow: "0 0 18px rgba(255,190,110,0.45)" },
    shadow: "0 30px 60px -18px rgba(0,0,0,0.8), 0 0 120px -20px rgba(255,180,110,0.35)",
    seal: {
      background: "#1c1446",
      boxShadow: "0 8px 18px -6px rgba(0,0,0,0.65), 0 0 26px rgba(255,205,130,0.55)",
    },
    burst: "radial-gradient(circle, rgba(255,240,205,0.95), rgba(190,170,255,0.4) 40%, transparent 70%)",
    cover: "linear-gradient(#f3effe, #ddd5f5)",
    coverInk: "#5a2a8c",
    shade: "from-[#1f1650]/50",
  },
  SealMark: ({ size }) => <MirrorBall size={size * 1.5} />,
  CoverMark: ({ size }) => <MirrorBall size={size} />,
};
