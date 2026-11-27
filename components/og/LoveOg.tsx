import { ImageResponse } from "next/og";
import { clip, googleFont, localFont, rng, type Font } from "./ogFonts";

/**
 * The Love Letter link preview: the dusk the card opens on — first stars, a
 * constellation heart, petals in the air — with the rose envelope from the
 * opening ceremony in the middle, its cream letter peeking out and addressed
 * to the recipient.
 *
 * Satori rules as in DiwaliOg: flexbox only, multi-child divs need
 * `display: flex`, SVG children must be plain elements (call helpers as
 * functions). Never shows the letter body.
 */

const BLUSH = "#fbd5dd";
const ROSE_GOLD = "#e8a0ae";
const WINE = "#9b2c4a";
const PETALS = ["#e8506f", "#f07a93", "#f6a5b5", "#d93a5e", "#fbc4cf"];

/** A rose petal, base at the origin, tip up. */
function Petal({ x, y, r, s, color, o }: { x: number; y: number; r: number; s: number; color: string; o: number }) {
  return (
    <path
      d="M0 0 C-14 -6 -16 -26 -9 -36 Q-4 -41 0 -37 Q4 -41 9 -36 C16 -26 14 -6 0 0 Z"
      transform={`translate(${x} ${y}) rotate(${r}) scale(${s})`}
      fill={color}
      fillOpacity={o}
    />
  );
}

/** The heart curve, as points. */
function heart(cx: number, cy: number, size: number, n: number) {
  return Array.from({ length: n }, (_, i) => {
    const t = (i / n) * Math.PI * 2;
    const s = Math.sin(t);
    const x = 16 * s * s * s;
    const y = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
    return { x: cx + (x / 16) * size, y: cy + ((y - 3) / 16) * size };
  });
}

export async function loveOgImage(
  card: { id: string; content: Record<string, string | undefined> },
  size: { width: number; height: number },
): Promise<ImageResponse> {
  const recipient = clip(card.content.recipientName?.trim() || "you", 20);
  const sender = clip(card.content.senderName?.trim() || "someone who loves you", 26);

  const dear = `My dearest ${recipient},`;
  const fromLine = `with love, ${sender}`;
  const title = "A letter, just for you";
  const scriptText = `${dear}${fromLine}`;
  const serifText = `${title}— A LOVE LETTER —letterlove.fun`;

  const [script, serif] = await Promise.all([
    googleFont("Dancing+Script", "wght@700", scriptText).then((f) => f ?? localFont("ValentineCalligraph.otf")),
    googleFont("Playfair+Display", "ital,wght@1,700", serifText),
  ]);

  const fonts: Font[] = [];
  if (script) fonts.push({ name: "Script", data: script, weight: 700, style: "normal" });
  if (serif) fonts.push({ name: "Serif", data: serif, weight: 700, style: "italic" });
  const scriptFamily = script ? "Script" : "serif";
  const serifFamily = serif ? "Serif" : "serif";

  const dearSize = dear.length <= 18 ? 54 : dear.length <= 25 ? 44 : 36;
  const fromSize = fromLine.length <= 22 ? 40 : fromLine.length <= 30 ? 34 : 28;

  const rand = rng(card.id);
  const stars = Array.from({ length: 80 }, () => ({
    x: rand() * 1200,
    y: Math.pow(rand(), 1.6) * 360,
    r: 0.6 + rand() * 1.5,
    o: 0.25 + rand() * 0.6,
  }));
  // Petals drifting across the sides, clear of the envelope.
  const petals = Array.from({ length: 26 }, (_, i) => {
    const left = i % 2 === 0;
    return {
      x: left ? 20 + rand() * 250 : 930 + rand() * 250,
      // Below the constellation on the left; anywhere on the right.
      y: left ? 270 + rand() * 260 : 60 + rand() * 470,
      r: rand() * 360,
      s: 0.5 + rand() * 0.6,
      color: PETALS[Math.floor(rand() * PETALS.length)],
      o: 0.55 + rand() * 0.4,
    };
  });
  // A small constellation heart, top left.
  const keys = heart(150, 150, 72, 12);

  const EX = 300;
  const EY = 128;

  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        position: "relative",
        backgroundColor: "#0b0614",
        backgroundImage:
          "radial-gradient(75% 60% at 50% 100%, #b04a6e 0%, rgba(120,40,80,0.55) 45%, transparent 78%), linear-gradient(180deg, #0b0614 0%, #2a1236 50%, #4a1a3a 100%)",
        fontFamily: serifFamily,
      }}
    >
      <svg width="1200" height="630" viewBox="0 0 1200 630" style={{ position: "absolute", left: 0, top: 0 }}>
        <defs>
          <radialGradient id="starGlow">
            <stop offset="0%" stopColor="#ffe0ec" stopOpacity="0.8" />
            <stop offset="100%" stopColor="#ffe0ec" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="heartGlow">
            <stop offset="0%" stopColor="#ff7aa0" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#ff7aa0" stopOpacity="0" />
          </radialGradient>
        </defs>

        {stars.map((s, i) => (
          <circle key={i} cx={s.x} cy={s.y} r={s.r} fill="#fff2f6" fillOpacity={s.o} />
        ))}

        <circle cx="150" cy="150" r="120" fill="url(#heartGlow)" />
        <polygon
          points={keys.map((p) => `${p.x},${p.y}`).join(" ")}
          fill="none"
          stroke="#ffe6f0"
          strokeOpacity="0.7"
          strokeWidth="1.4"
        />
        {keys.map((p, i) => (
          <g key={`k${i}`}>
            <circle cx={p.x} cy={p.y} r="9" fill="url(#starGlow)" />
            <circle cx={p.x} cy={p.y} r="2.2" fill="#ffffff" />
          </g>
        ))}

        {/* Hills. */}
        <path d="M0 560 C200 520 380 548 600 540 C820 532 1000 512 1200 548 V630 H0 Z" fill="#5a2346" />
        <path d="M0 596 C240 572 460 598 700 586 C900 576 1060 590 1200 584 V630 H0 Z" fill="#2a0f26" />

        {petals.map((p, i) => (
          <g key={`p${i}`}>{Petal(p)}</g>
        ))}
      </svg>

      {/* Title. */}
      <div
        style={{
          position: "absolute",
          top: 34,
          left: 0,
          right: 0,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
        }}
      >
        <div style={{ display: "flex", fontSize: 15, letterSpacing: 8, color: ROSE_GOLD, opacity: 0.9 }}>— A LOVE LETTER —</div>
        <div style={{ display: "flex", fontSize: 48, fontStyle: "italic", color: BLUSH, marginTop: 2 }}>{title}</div>
      </div>

      {/* The envelope, open, with the letter drawn halfway out. */}
      <svg width="600" height="380" viewBox="0 0 600 380" style={{ position: "absolute", left: EX, top: EY }}>
        <defs>
          <linearGradient id="pocket" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#a3304a" />
            <stop offset="100%" stopColor="#7d1f37" />
          </linearGradient>
          <linearGradient id="paper" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#fffaf4" />
            <stop offset="100%" stopColor="#f4dfd0" />
          </linearGradient>
          <radialGradient id="seal" cx="35%" cy="30%" r="75%">
            <stop offset="0%" stopColor="#d6566f" />
            <stop offset="58%" stopColor="#8e1b34" />
            <stop offset="100%" stopColor="#4f0c1d" />
          </radialGradient>
        </defs>

        <path d="M10 112 L300 6 L590 112 Z" fill="#5e1428" stroke="#f3c3b0" strokeOpacity="0.5" strokeWidth="1.5" />
        <rect x="0" y="110" width="600" height="270" rx="8" fill="#6a1730" />
        {/* The letter: cream, a rose-gold rule, a heart divider. */}
        <rect x="42" y="38" width="516" height="300" rx="3" fill="url(#paper)" />
        <rect x="56" y="52" width="488" height="272" rx="2" fill="none" stroke="#b76e79" strokeOpacity="0.55" strokeWidth="1.2" />
        <path d="M228 90 H284 M316 90 H372" stroke="#b76e79" strokeOpacity="0.6" strokeWidth="1.2" />
        <path
          d="M300 98 C294 94 291.5 91.6 291.5 89.3 C291.5 87.6 292.8 86.4 294.4 86.4 C295.8 86.4 297 87.2 297.6 88.4 C297.9 89 302.1 89 302.4 88.4 C303 87.2 304.2 86.4 305.6 86.4 C307.2 86.4 308.5 87.6 308.5 89.3 C308.5 91.6 306 94 300 98 Z"
          fill={WINE}
        />
        {/* A pressed sprig in the corner. */}
        <path d="M60 58 C78 70 88 82 96 100" stroke="#8a9a6b" strokeOpacity="0.7" strokeWidth="1.3" fill="none" />
        <circle cx="96" cy="102" r="7" fill="#c96a7d" fillOpacity="0.6" />
        <circle cx="74" cy="64" r="4.5" fill="#d98a96" fillOpacity="0.55" />
        {/* Front pocket. */}
        <path d="M0 176 L300 292 L600 176 L600 372 Q600 380 592 380 L8 380 Q0 380 0 372 Z" fill="url(#pocket)" />
        <path d="M0 176 L300 292 L600 176" fill="none" stroke="#f3c3b0" strokeWidth="2" strokeOpacity="0.85" />
        <rect x="10" y="120" width="580" height="250" rx="6" fill="none" stroke="#f3c3b0" strokeOpacity="0.3" strokeWidth="1" />
        {/* Wax seal with a heart. */}
        <ellipse cx="300" cy="292" rx="39" ry="37" fill="url(#seal)" stroke="#8e1b34" strokeOpacity="0.45" strokeWidth="5" />
        <path
          d="M300 310 C287 301 282 295 282 288.5 C282 283.5 285.8 280 290.4 280 C294.4 280 297.5 282.4 298.8 285.5 C299.3 286.6 300.7 286.6 301.2 285.5 C302.5 282.4 305.6 280 309.6 280 C314.2 280 318 283.5 318 288.5 C318 295 313 301 300 310 Z"
          fill="#5e1428"
          fillOpacity="0.6"
          stroke="#f3c3b0"
          strokeOpacity="0.45"
          strokeWidth="1.3"
        />
      </svg>

      <div
        style={{
          position: "absolute",
          left: EX + 60,
          width: 480,
          top: EY + 104,
          height: 80,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontFamily: scriptFamily,
          fontSize: dearSize,
          color: WINE,
        }}
      >
        {dear}
      </div>

      <div
        style={{
          position: "absolute",
          left: EX + 20,
          width: 560,
          top: EY + 318,
          height: 54,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontFamily: scriptFamily,
          fontSize: fromSize,
          color: "#fde3dc",
        }}
      >
        {fromLine}
      </div>

      <div
        style={{
          position: "absolute",
          bottom: 14,
          left: 0,
          right: 0,
          display: "flex",
          justifyContent: "center",
          fontSize: 17,
          fontStyle: "italic",
          color: BLUSH,
          opacity: 0.6,
        }}
      >
        letterlove.fun
      </div>
    </div>,
    {
      ...size,
      fonts,
    },
  );
}
