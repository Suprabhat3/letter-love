import type { LetterSkin } from "./letterSkin";

/**
 * The confession's stationery: a page torn out of a notebook. Ruled lines, a
 * margin, a strip of washi tape holding it up, a few nervous doodles. It should
 * look like it was written at 2 a.m. and nearly not sent.
 */

/** Blue gel pen: the salutation and the signature. */
const PEN = "#2c3b8c";
const INK = "#2a2f45";
/** Highlighter pink: labels, rules, doodles. */
const PINK = "#e0607e";
const RULE = "rgba(120,160,215,0.38)";
const MARGIN = "rgba(232,96,126,0.45)";

const BLUSH_HI = "#f8c9d3";
const BLUSH = "#f1aebe";
const BLUSH_LO = "#d9849a";
const DOTS = `radial-gradient(circle, rgba(255,255,255,0.45) 1px, transparent 1.6px) 0 0 / 14px 14px`;

const GRAIN =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='200' height='200'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 0.3 0 0 0 0 0.3 0 0 0 0 0.35 0 0 0 0.09 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")";

/** Line pitch, px. Close to the letter's 17px × 1.85 so text sits near the rules. */
const PITCH = 31.5;

/**
 * The top edge where it was torn off the spiral: a ragged line a few px deep.
 * The other three sides are clean, as a notebook page's are.
 */
const TORN = (() => {
  let seed = 11;
  const r = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  const pts: string[] = [];
  const N = 60;
  for (let i = 0; i <= N; i++) pts.push(`${((i / N) * 100).toFixed(2)}% ${(1 + r() * 5).toFixed(1)}px`);
  pts.push("100% 100%", "0% 100%");
  return `polygon(${pts.join(",")})`;
})();

function NotebookPaper({ back = false }: { back?: boolean }) {
  if (back) {
    return (
      <div
        aria-hidden
        className="absolute inset-0"
        style={{
          backgroundImage: `${GRAIN}, repeating-linear-gradient(180deg, transparent 0 ${PITCH - 1}px, rgba(120,160,215,0.16) ${PITCH - 1}px ${PITCH}px), linear-gradient(180deg, #f3f1ea, #e9e5da)`,
          clipPath: TORN,
        }}
      />
    );
  }
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0">
      <div className="absolute inset-0" style={{ clipPath: TORN }}>
        <div
          className="absolute inset-0"
          style={{
            backgroundImage: `${GRAIN}, linear-gradient(180deg, #fffefa 0%, #fcfaf3 60%, #f6f2e6 100%)`,
          }}
        />
        {/* Ruled lines, starting under the header band. */}
        <div
          className="absolute inset-x-0 bottom-0"
          style={{
            top: 116,
            backgroundImage: `repeating-linear-gradient(180deg, transparent 0 ${PITCH - 1}px, ${RULE} ${PITCH - 1}px ${PITCH}px)`,
          }}
        />
        {/* The red margin, doubled the way school notebooks do it. */}
        <div className="absolute bottom-0 top-0 left-[22px] w-px sm:left-[34px]" style={{ background: MARGIN }} />
        <div className="absolute bottom-0 top-0 left-[25px] w-px sm:left-[37px]" style={{ background: MARGIN, opacity: 0.5 }} />
        {/* A soft lamp-lit falloff. */}
        <div className="absolute inset-0" style={{ boxShadow: "inset 0 0 70px rgba(90,70,40,0.12)" }} />

        {/* Header: the date line and a scribbled heading. */}
        <div className="absolute inset-x-0 top-7 flex flex-col items-center">
          <p className="font-handwriting text-[22px] leading-none" style={{ color: PEN }}>
            okay. here goes.
          </p>
          <Scribble className="mt-1.5" />
          <p className="mt-2 font-sans text-[9px] font-semibold uppercase tracking-[0.42em]" style={{ color: PINK }}>
            Finally saying it
          </p>
        </div>

        {/* Margin doodles. */}
        <Doodles />
      </div>

      {/* Washi tape holding the page up: outside the clip so it overhangs. */}
      <div
        className="absolute -top-2.5 left-1/2 h-6 w-24 -translate-x-1/2 -rotate-3"
        style={{
          background:
            "repeating-linear-gradient(135deg, rgba(244,160,180,0.78) 0 6px, rgba(250,196,208,0.78) 6px 12px)",
          boxShadow: "0 1px 3px rgba(0,0,0,0.12)",
          clipPath: "polygon(3% 0, 97% 6%, 100% 50%, 96% 100%, 2% 94%, 0 50%)",
        }}
      />
    </div>
  );
}

/** A nervous underline: three loops of pen, not quite straight. */
function Scribble({ className = "" }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 150 12" className={`h-3 w-36 ${className}`} fill="none">
      <path
        d="M3 7c20-4 40 2 62-1s36-3 52 0 22 1 30-2"
        stroke={PINK}
        strokeOpacity=".75"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <path d="M18 10c30-3 70-1 110-3" stroke={PINK} strokeOpacity=".35" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  );
}

/** Hearts, a star and a little arrow drawn in the margin while thinking. */
function Doodles() {
  return (
    <>
      <svg aria-hidden viewBox="0 0 60 120" className="absolute bottom-10 right-3 h-28 w-14 opacity-70" fill="none">
        <path
          d="M30 40C20 33 15 28 15 22c0-4 3-7 7-7 3 0 6 2 8 5 2-3 5-5 8-5 4 0 7 3 7 7 0 6-5 11-15 18Z"
          stroke={PINK}
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <path d="M31 38c-6-5-9-8-9-13" stroke={PINK} strokeOpacity=".5" strokeWidth="1" />
        <path d="M28 62l3 7 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1Z" stroke={PEN} strokeOpacity=".55" strokeWidth="1.3" strokeLinejoin="round" />
        <path d="M18 96c8 6 18 7 26 0M40 92l4 4-5 3" stroke={PEN} strokeOpacity=".45" strokeWidth="1.3" strokeLinecap="round" />
      </svg>
      <svg aria-hidden viewBox="0 0 40 40" className="absolute left-1 top-[46%] h-8 w-8 opacity-60" fill="none">
        <path
          d="M20 31C12 25 9 21 9 17c0-3 2-5 5-5 2 0 4 1 6 4 2-3 4-4 6-4 3 0 5 2 5 5 0 4-3 8-11 14Z"
          fill={PINK}
          fillOpacity=".25"
          stroke={PINK}
          strokeWidth="1.3"
        />
      </svg>
    </>
  );
}

/** A heart doodled in pen: the cover and the sticker seal. */
function PenHeart({ size, color = PINK, fill = 0.2 }: { size: number; color?: string; fill?: number }) {
  return (
    <svg aria-hidden viewBox="0 0 40 40" width={size} height={size} fill="none">
      <path
        d="M20 33C9 25 5 20 5 14.5 5 10.4 8.2 7.5 12 7.5c3.3 0 5.9 2 7 4.6.4.9 1.6.9 2 0 1.1-2.6 3.7-4.6 7-4.6 3.8 0 7 2.9 7 7 0 5.5-4 10.5-15 18.5Z"
        fill={color}
        fillOpacity={fill}
        stroke={color}
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path d="M21.5 31c-8-6-12-10-12.5-15" stroke={color} strokeOpacity=".45" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  );
}

export const notebookSkin: LetterSkin = {
  ink: INK,
  script: PEN,
  foil: PINK,
  radius: 3,
  paperShadow: "shadow-[0_30px_70px_-24px_rgba(5,5,25,0.85),0_0_120px_-30px_rgba(248,180,200,0.35)]",
  padTop: 128,
  Paper: NotebookPaper,

  salutation: (to) => (to ? `Hey ${to},` : "Hey you,"),
  closing: "So… yeah.",
  signatureFallback: "— me",
  extra: {
    label: "✎ Liked you since…",
    background: "rgba(255,236,140,0.5)",
    border: "rgba(214,170,40,0.4)",
    text: "#5b4716",
  },
  skipClass: "border-pink-200/25 bg-[#161633]/80 text-pink-50/85 hover:bg-[#161633]/95",

  envelope: {
    back: `${DOTS}, linear-gradient(180deg, ${BLUSH_LO}, #c9708a)`,
    pocket: `linear-gradient(180deg, ${BLUSH} 0%, ${BLUSH_LO} 100%)`,
    flap: `linear-gradient(180deg, ${BLUSH_HI}, ${BLUSH})`,
    lining: `repeating-linear-gradient(180deg, #fffdf6 0 9px, rgba(120,160,215,0.35) 9px 10px)`,
    line: "#fff3f6",
    label: { color: PEN, textShadow: "0 1px 0 rgba(255,255,255,0.5)" },
    shadow: "0 30px 60px -18px rgba(5,5,25,0.8), 0 0 120px -20px rgba(248,180,200,0.4)",
    // A heart sticker, not wax: this is a kid with a notebook, not a duke.
    seal: {
      background: "radial-gradient(circle at 35% 30%, #ff8fab, #e0607e 60%, #c2405f)",
      boxShadow: "0 0 0 3px #fff, 0 6px 14px -4px rgba(0,0,0,0.45)",
      borderRadius: "50%",
    },
    burst: "radial-gradient(circle, rgba(255,240,245,0.95), rgba(248,180,200,0.45) 40%, transparent 70%)",
    cover: "linear-gradient(180deg, #fffefa, #f4f0e4)",
    coverInk: PEN,
    shade: "from-[#3a2a50]/40",
  },
  SealMark: ({ size }) => <PenHeart size={size} color="#ffffff" fill={0.35} />,
  CoverMark: ({ size }) => <PenHeart size={size} />,
};
