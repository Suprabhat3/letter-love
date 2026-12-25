/* eslint-disable @next/next/no-img-element -- Satori draws plain <img>; next/image does not exist there. */
// Birthday link previews: each painted opening, at its best moment, with the
// recipient's name written into it the way the scene writes it.
//
//   wishOg       the dark kitchen warmed by the lit number candles, "Happy
//                Birthday" and the name piped on the cake: "Make a wish, Anna"
//   surpriseOg   the lights just on, poppers going off, the bunting spelling
//                HAPPY BIRTHDAY and the name in felt letters
//   balloonsOg   golden hour on the hill, the bunch tied to the post with the
//                envelope, "Happy Birthday Anna" written across the sky
//   dandelionOg  dusk, the hand holding up a half-blown clock, its seeds
//                drifting up to the name glowing in the sky
//
// The last two are also lent to other templates (LOANS in lib/scenes.ts). There
// they read "A letter for Anna, from Priya": nobody's birthday.
//
// The painted art is pre-cut by scripts/og-art-birthday.py into public/og/
// (Satori draws PNG/JPEG, not WebP); geometry shared with that script is
// marked "as in og-art-birthday.py". Never shows the letter body: names (and
// the age, as candles) only.

import { ImageResponse } from "next/og";
import type { ReactNode } from "react";
import { sceneLoan } from "@/lib/scenes";
import { ogArt, type OgCard, type SceneOg } from "../ogArt";
import { clip, googleFont, localFont, rng, type Font } from "../ogFonts";

const BRAND = "letterlove.fun";

// ---------------------------------------------------------------------------
// Shared
// ---------------------------------------------------------------------------

interface Names {
  /** The recipient, trimmed; "" when the card has none. */
  to: string;
  /** "A birthday letter from Priya", or a fallback. */
  from: string;
}

function names(card: OgCard, max = 24): Names {
  const to = clip(card.content.recipientName?.trim() ?? "", max);
  const sender = clip(card.content.senderName?.trim() ?? "", 22);
  return { to, from: sender ? `A birthday letter from ${sender}` : "A birthday letter, just for you" };
}

/** The same for a letter that borrows the scene. The name is never empty: "A letter for you". */
function plainNames(card: OgCard): Names {
  const sender = clip(card.content.senderName?.trim() ?? "", 22);
  return { to: names(card).to || "you", from: sender ? `from ${sender}` : "Tap to open it" };
}

/** Rough rendered width of `text` in the Lucy hand at `px` (measured on the font). */
function lucyWidth(text: string, px: number) {
  let w = 0;
  for (const ch of text) w += /[A-Z]/.test(ch) ? 0.66 : /[a-z]/.test(ch) ? 0.31 : ch === " " ? 0.24 : 0.5;
  return w * px;
}

/** The largest size ≤ `max` at which `text` fits `width` in Lucy (never below `min`). */
function fitLucy(text: string, width: number, max: number, min: number) {
  const w = lucyWidth(text, 100);
  return Math.max(min, Math.min(max, Math.floor((width / Math.max(w, 1)) * 100)));
}

/** The name in Lucy across `width`: one line, or two (split at the middle-most space) when that is much bigger. */
function fitName(name: string, width: number, max: number, min: number): { lines: string[]; px: number } {
  const one = fitLucy(name, width, max, min);
  const spaces = [...name.matchAll(/ /g)].map((m) => m.index ?? 0);
  if (one >= max * 0.8 || !spaces.length) return { lines: [name], px: one };
  const cut = spaces.reduce((a, b) => (Math.abs(b - name.length / 2) < Math.abs(a - name.length / 2) ? b : a));
  const lines = [name.slice(0, cut), name.slice(cut + 1)];
  const two = Math.min(Math.round(max * 0.78), ...lines.map((l) => fitLucy(l, width, max, min)));
  return two > one * 1.15 ? { lines, px: two } : { lines: [name], px: one };
}

/** Lucy (the scenes' hand), a serif italic for the "from" line, and optionally a heavy rounded sans. */
async function loadFonts(serifText: string, sansText?: string) {
  const [lucy, serif, sans] = await Promise.all([
    localFont("Lucy.ttf"),
    googleFont("Playfair+Display", "ital,wght@1,500", serifText),
    sansText ? googleFont("Nunito", "wght@900", sansText) : Promise.resolve(null),
  ]);
  const fonts: Font[] = [];
  if (lucy) fonts.push({ name: "Lucy", data: lucy, weight: 400, style: "normal" });
  if (serif) fonts.push({ name: "Serif", data: serif, weight: 400, style: "italic" });
  if (sans) fonts.push({ name: "Sans", data: sans, weight: 700, style: "normal" });
  return {
    fonts,
    hand: lucy ? "Lucy" : "serif",
    serif: serif ? "Serif" : "serif",
    sans: sans ? "Sans" : "sans-serif",
  };
}

/** Load every art file or give up (the family's own preview is used instead). */
async function art<K extends string>(files: Record<K, string>): Promise<Record<K, string> | null> {
  const keys = Object.keys(files) as K[];
  const urls = await Promise.all(keys.map((k) => ogArt(files[k])));
  if (urls.some((u) => !u)) return null;
  return Object.fromEntries(keys.map((k, i) => [k, urls[i]])) as Record<K, string>;
}

function Frame({ backdrop, children }: { backdrop: string; children: ReactNode }) {
  return (
    <div style={{ width: "100%", height: "100%", display: "flex", position: "relative", backgroundColor: "#1a1020" }}>
      <img src={backdrop} width={1200} height={630} style={{ position: "absolute", left: 0, top: 0 }} alt="" />
      {children}
    </div>
  );
}

/** Absolutely placed, single-line text box. */
function Text({ style, children }: { style: React.CSSProperties; children: ReactNode }) {
  return <div style={{ position: "absolute", display: "flex", whiteSpace: "nowrap", ...style }}>{children}</div>;
}

// ---------------------------------------------------------------------------
// Make a Wish
// ---------------------------------------------------------------------------

/** The cake top on the backdrop: centre and radii (as in og-art-birthday.py). */
const CAKE = { x: 1155 * 0.52, y: 755 * 0.52 - 10, rx: 435 * 0.52, ry: 175 * 0.52 };
/** candle-*.png: 100 × 233, wick tip (50, 20.3), base y 219.7 (the sheet at 1/3). */
const CANDLE = { w: 100, h: 233, wickX: 50, wickY: 20.3, baseY: 219.7 };
/** Wick-to-base height of a drawn candle, in cake half-widths. */
const CANDLE_H = 0.7;
/** Candle spots on the cake top, (u, v) in cake radii, as on the card. */
const CANDLE_SPOTS: (readonly [number, number])[][] = [
  [],
  [[0, -0.32]],
  [
    [-0.27, -0.36],
    [0.27, -0.22],
  ],
  [
    [-0.47, -0.2],
    [0, -0.38],
    [0.47, -0.2],
  ],
];

/** A flame (teardrop, tip up) with its wick at (x, y), `h` tall. */
function flamePath(x: number, y: number, h: number) {
  const w = h * 0.22;
  return `M${x} ${y - h} C${x + w * 0.5} ${y - h * 0.62} ${x + w * 1.15} ${y - h * 0.3} ${x + w * 0.75} ${y - h * 0.05} C${x + w * 0.45} ${y + h * 0.12} ${x - w * 0.45} ${y + h * 0.12} ${x - w * 0.75} ${y - h * 0.05} C${x - w * 1.15} ${y - h * 0.3} ${x - w * 0.5} ${y - h * 0.62} ${x} ${y - h} Z`;
}

export const wishOg: SceneOg = async (card, size) => {
  const digits = (card.content.age ?? "").replace(/\D/g, "").replace(/^0+(?=\d)/, "").slice(0, 3);
  const cells = digits ? digits.split("") : ["plain", "plain", "plain"];
  const files: Record<string, string> = { backdrop: "wish/backdrop.jpg" };
  for (const c of new Set(cells)) files[c] = `wish/candle-${c}.png`;
  const img = await art(files);
  if (!img) return null;

  const { to, from } = names(card);
  const { fonts, hand, serif } = await loadFonts(`${from}${BRAND}Make a wish,`);
  const rand = rng(card.id);

  // Candles, back row first; each with its wick tip on screen.
  // Three candles stand a little shorter, so the middle flame clears the headline.
  const k = ((cells.length > 2 ? 0.62 : CANDLE_H) * CAKE.rx) / (CANDLE.baseY - CANDLE.wickY);
  const candles = cells
    .map((c, i) => {
      const [u, v] = CANDLE_SPOTS[cells.length][i];
      const bx = CAKE.x + u * CAKE.rx;
      const by = CAKE.y + v * CAKE.ry;
      return {
        c,
        v,
        left: bx - CANDLE.wickX * k,
        top: by - CANDLE.baseY * k,
        wx: bx,
        wy: by - (CANDLE.baseY - CANDLE.wickY) * k,
        flicker: (rand() - 0.5) * 6,
      };
    })
    .sort((a, b) => a.v - b.v);
  const flameH = 0.22 * CAKE.rx;

  // The headline: "Make a wish," and the name, the name the bigger.
  const lead = to ? "Make a wish," : "Make a wish";
  // The lead in the serif (Lucy's M reads as an H when small), the name in the hand.
  const leadPx = to ? 48 : 64;
  const namePx = to ? fitLucy(to, 1100 - leadPx * 0.42 * lead.length - 22, 118, 40) : 0;

  // Piped on the cake top, flattened to its angle (less than true, to stay legible).
  const SQUASH = 0.62;
  const pipe = (v: number) => CAKE.y + v * CAKE.ry;
  const span = (v: number) => 2 * Math.sqrt(1 - v * v) * CAKE.rx * 0.8;
  const hbV = to ? 0.14 : 0.36;
  const hbPx = fitLucy("Happy Birthday", span(hbV), to ? 50 : 66, 26);
  const cakeNamePx = to ? fitLucy(to, span(0.56), 68, 24) : 0;
  const piping = {
    color: "#fff6e8",
    fontFamily: hand,
    textShadow: "0 1px 0 #ffffff, 0 3px 1px rgba(122,78,52,0.55), 0 5px 6px rgba(90,50,30,0.35)",
  };

  // Embers of warm light floating up from the flames.
  const motes = Array.from({ length: 16 }, () => {
    const a = rand() * Math.PI * 2;
    const r = 120 + rand() * 360;
    return { x: CAKE.x + Math.cos(a) * r * 1.3, y: CAKE.y - 120 + Math.sin(a) * r * 0.55, r: 1.5 + rand() * 3.5, o: 0.25 + rand() * 0.5 };
  });

  return new ImageResponse(
    <Frame backdrop={img.backdrop}>
      <svg width="1200" height="630" viewBox="0 0 1200 630" style={{ position: "absolute", left: 0, top: 0 }}>
        <defs>
          <radialGradient id="halo">
            <stop offset="0%" stopColor="#ffd28a" stopOpacity="0.55" />
            <stop offset="45%" stopColor="#ffa040" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#ff8a20" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="mote">
            <stop offset="0%" stopColor="#ffe2a8" stopOpacity="1" />
            <stop offset="100%" stopColor="#ffb050" stopOpacity="0" />
          </radialGradient>
        </defs>
        {candles.map((c, i) => (
          <circle key={i} cx={c.wx} cy={c.wy - flameH * 0.5} r={150} fill="url(#halo)" />
        ))}
        {motes.map((m, i) => (
          <circle key={`m${i}`} cx={m.x} cy={m.y} r={m.r * 2.5} fill="url(#mote)" opacity={m.o} />
        ))}
      </svg>

      {/* Happy Birthday and the name, piped in icing. */}
      <Text
        style={{
          left: CAKE.x - 300,
          width: 600,
          top: pipe(hbV) - hbPx * 0.62,
          justifyContent: "center",
          fontSize: hbPx,
          transform: `scale(1, ${SQUASH})`,
          ...piping,
        }}
      >
        Happy Birthday
      </Text>
      {to ? (
        <Text
          style={{
            left: CAKE.x - 300,
            width: 600,
            top: pipe(0.56) - cakeNamePx * 0.66,
            justifyContent: "center",
            fontSize: cakeNamePx,
            transform: `scale(1, ${SQUASH})`,
            ...piping,
          }}
        >
          {to}
        </Text>
      ) : null}

      {candles.map((c, i) => (
        <img
          key={i}
          src={img[c.c]}
          width={CANDLE.w * k}
          height={CANDLE.h * k}
          style={{ position: "absolute", left: c.left, top: c.top }}
          alt=""
        />
      ))}

      {/* The flames, lit. */}
      <svg width="1200" height="630" viewBox="0 0 1200 630" style={{ position: "absolute", left: 0, top: 0 }}>
        <defs>
          <radialGradient id="core" cx="50%" cy="70%" r="60%">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="45%" stopColor="#fff1b8" />
            <stop offset="80%" stopColor="#ffb238" />
            <stop offset="100%" stopColor="#ff7a1a" />
          </radialGradient>
          <radialGradient id="flare">
            <stop offset="0%" stopColor="#fff3cf" stopOpacity="0.95" />
            <stop offset="35%" stopColor="#ffc56a" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#ff9a30" stopOpacity="0" />
          </radialGradient>
        </defs>
        {candles.map((c, i) => (
          <g key={i}>
            <circle cx={c.wx} cy={c.wy - flameH * 0.45} r={flameH * 1.3} fill="url(#flare)" />
            <path d={flamePath(c.wx + c.flicker * 0.2, c.wy + 2, flameH)} fill="url(#core)" transform={`rotate(${c.flicker} ${c.wx} ${c.wy})`} />
            <ellipse cx={c.wx} cy={c.wy - flameH * 0.08} rx={flameH * 0.07} ry={flameH * 0.12} fill="#5a8cff" opacity="0.55" />
          </g>
        ))}
      </svg>

      {/* Headline and who it's from. */}
      <div
        style={{
          position: "absolute",
          left: 0,
          top: to ? 6 : 18,
          width: 1200,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
        }}
      >
        <div style={{ display: "flex", alignItems: "baseline", fontFamily: hand, color: "#fff1dc", textShadow: "0 0 24px rgba(255,170,80,0.65), 0 2px 4px rgba(0,0,0,0.6)" }}>
          <div style={{ display: "flex", fontFamily: serif, fontStyle: "italic", fontSize: leadPx, color: "#fff1dc" }}>{lead}</div>
          {to ? <div style={{ display: "flex", fontSize: namePx, lineHeight: 1.1, marginLeft: 20, color: "#ffd9a0" }}>{to}</div> : null}
        </div>
        <div style={{ display: "flex", marginTop: 2, fontFamily: serif, fontStyle: "italic", fontSize: 26, color: "rgba(255,230,200,0.9)", textShadow: "0 2px 6px rgba(0,0,0,0.7)" }}>
          {from}
        </div>
      </div>
      <Text style={{ right: 26, bottom: 18, fontFamily: serif, fontStyle: "italic", fontSize: 18, color: "rgba(255,226,190,0.6)", letterSpacing: 1 }}>{BRAND}</Text>
    </Frame>,
    { ...size, fonts },
  );
};

// ---------------------------------------------------------------------------
// The Surprise
// ---------------------------------------------------------------------------

/** flag-*.png: 144 × 140, hem centre (72, 10.4), tip y 127.6 (cells at 0.4, cropped from y 30). */
const FLAG = { w: 144, h: 140, hemY: 10.4, tipY: 127.6 };
/** Felt-letter ink and edge per flag style: gingham, polka, coral, stripes, floral, sunflower (as on the card). */
const FLAG_INK = [
  { ink: "#8c2f45", edge: "#fff6ea" },
  { ink: "#24476e", edge: "#fff6ea" },
  { ink: "#fffaf2", edge: "#c2483e" },
  { ink: "#24476e", edge: "#fff6ea" },
  { ink: "#c8423f", edge: "#fff6ea" },
  { ink: "#5c3410", edge: "#fff3c4" },
];
const CONFETTI = ["#FF6F61", "#FFC845", "#4CC9C0", "#A88BEB", "#FF8FB8", "#FFD86B"];
/** The poppers' mouths on the backdrop (as in og-art-birthday.py). */
const POPPER_MOUTHS = [
  { x: 205, y: 462, dir: -55 },
  { x: 995, y: 462, dir: -125 },
];

interface Pennant {
  ch: string;
  x: number;
  y: number;
  w: number;
  rot: number;
  style: number;
}

/** A string of flags from x0 to x1 at height y, sagging `sag` in the middle; letters (" " = gap) laid evenly. */
function bunting(letters: string[], x0: number, x1: number, y: number, sag: number, flagW: number, styleAt: (i: number) => number, rand: () => number) {
  const n = letters.length;
  const pitch = (x1 - x0) / n;
  const at = (x: number) => {
    const u = (x - x0) / (x1 - x0);
    return y + sag * 4 * u * (1 - u);
  };
  const slope = (x: number) => {
    const u = (x - x0) / (x1 - x0);
    return (sag * 4 * (1 - 2 * u)) / (x1 - x0);
  };
  const flags: Pennant[] = [];
  let count = 0;
  letters.forEach((ch, i) => {
    if (ch === " ") return;
    const x = x0 + pitch * (i + 0.5);
    flags.push({ ch, x, y: at(x), w: flagW, rot: (Math.atan(slope(x)) * 180) / Math.PI + (rand() - 0.5) * 7, style: styleAt(count++) });
  });
  return { flags, at };
}

export const surpriseOg: SceneOg = async (card, size) => {
  const img = await art({
    backdrop: "surprise/backdrop.jpg",
    f0: "surprise/flag-0.png",
    f1: "surprise/flag-1.png",
    f2: "surprise/flag-2.png",
    f3: "surprise/flag-3.png",
    f4: "surprise/flag-4.png",
    f5: "surprise/flag-5.png",
  });
  if (!img) return null;
  const flagSrc = [img.f0, img.f1, img.f2, img.f3, img.f4, img.f5];

  const { from } = names(card);
  const raw = (card.content.recipientName ?? "").trim().toLocaleUpperCase().replace(/\s+/g, " ");
  // The name on the flags: the whole name when it fits, else the first name.
  let nameText = raw.length <= 14 ? raw : (raw.split(" ")[0] ?? "");
  if (nameText.length > 12) nameText = nameText.slice(0, 12);
  const nameLetters = Array.from(nameText);

  const flagChars = Array.from(`HAPPY BIRTHDAY${nameText}`).filter((c) => c !== " ");
  const { fonts, serif, sans } = await loadFonts(`${from}${BRAND}`, flagChars.join(""));
  const rand = rng(card.id);
  const offset = Math.floor(rand() * 6);

  // Top string: HAPPY BIRTHDAY; second, bigger: the name. With no name,
  // HAPPY over a big BIRTHDAY.
  const big = nameLetters.length ? nameLetters : Array.from("BIRTHDAY");
  const topText = nameLetters.length ? "HAPPY BIRTHDAY" : "HAPPY";
  const topPitch = nameLetters.length ? 76 : 116;
  const topSpan = topPitch * topText.length;
  const top = bunting(Array.from(topText), 600 - topSpan / 2, 600 + topSpan / 2, 34, 30, topPitch * 0.92, (i) => (i + offset) % 6, rand);
  const n = big.length;
  const pitch = Math.min(150, 1060 / n);
  const span = pitch * n;
  const name = bunting(big, 600 - span / 2, 600 + span / 2, nameLetters.length ? 168 : 178, Math.min(46, span * 0.08), pitch * 0.94, (i) => (i + offset + 3) % 6, rand);

  const path = (at: (x: number) => number, x0: number, x1: number) =>
    Array.from({ length: 41 }, (_, i) => {
      const x = x0 + ((x1 - x0) * i) / 40;
      return `${i ? "L" : "M"}${x.toFixed(1)} ${at(x).toFixed(1)}`;
    }).join(" ");

  // Confetti from the two poppers, spreading up through the room.
  const bits = Array.from({ length: 110 }, (_, i) => {
    const m = POPPER_MOUTHS[i % 2];
    const spread = (rand() - 0.5) * 70;
    const a = ((m.dir + spread) * Math.PI) / 180;
    const d = 40 + Math.pow(rand(), 0.7) * 560;
    return {
      x: m.x + Math.cos(a) * d,
      y: m.y + Math.sin(a) * d * 0.95 + d * d * 0.0003,
      w: 7 + rand() * 9,
      h: 4 + rand() * 5,
      rot: rand() * 360,
      c: CONFETTI[Math.floor(rand() * CONFETTI.length)],
      round: rand() < 0.22,
      o: 0.75 + rand() * 0.25,
    };
  });
  const streamers = Array.from({ length: 6 }, (_, i) => {
    const m = POPPER_MOUTHS[i % 2];
    const a = ((m.dir + (rand() - 0.5) * 40) * Math.PI) / 180;
    const d = 90 + rand() * 220;
    const x = m.x + Math.cos(a) * d;
    const y = m.y + Math.sin(a) * d;
    return { d: `M${x} ${y} q 12 -18 24 0 t 24 0 t 24 0`, rot: rand() * 360, x, y, c: CONFETTI[Math.floor(rand() * CONFETTI.length)] };
  });

  const Flag = ({ f, letterPx }: { f: Pennant; letterPx: number }) => {
    const k = f.w / FLAG.w;
    const h = FLAG.h * k;
    const ink = FLAG_INK[f.style];
    const e = Math.max(1.5, letterPx * 0.06);
    return (
      <div
        style={{
          position: "absolute",
          left: f.x - f.w / 2,
          top: f.y - FLAG.hemY * k,
          width: f.w,
          height: h,
          display: "flex",
          justifyContent: "center",
          transform: `rotate(${f.rot}deg)`,
          transformOrigin: `50% ${FLAG.hemY * k}px`,
        }}
      >
        <img src={flagSrc[f.style]} width={f.w} height={h} style={{ position: "absolute", left: 0, top: 0 }} alt="" />
        <div
          style={{
            position: "absolute",
            left: 0,
            top: h * 0.07,
            width: f.w,
            height: h * 0.5,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontFamily: sans,
            fontWeight: 700,
            fontSize: letterPx,
            lineHeight: 1,
            color: ink.ink,
            textShadow: `${e}px 0 0 ${ink.edge}, -${e}px 0 0 ${ink.edge}, 0 ${e}px 0 ${ink.edge}, 0 -${e}px 0 ${ink.edge}, ${e * 0.7}px ${e * 0.7}px 0 ${ink.edge}, -${e * 0.7}px ${e * 0.7}px 0 ${ink.edge}, ${e * 0.7}px -${e * 0.7}px 0 ${ink.edge}, -${e * 0.7}px -${e * 0.7}px 0 ${ink.edge}, 0 ${e * 2.2}px ${e * 1.5}px rgba(60,30,20,0.3)`,
          }}
        >
          {f.ch}
        </div>
      </div>
    );
  };

  return new ImageResponse(
    <Frame backdrop={img.backdrop}>
      <svg width="1200" height="630" viewBox="0 0 1200 630" style={{ position: "absolute", left: 0, top: 0 }}>
        <path d={path(top.at, nameLetters.length ? 0 : 600 - topSpan / 2 - 60, nameLetters.length ? 1200 : 600 + topSpan / 2 + 60)} fill="none" stroke="#f6ead6" strokeWidth="2.5" />
        <path d={path(name.at, 600 - span / 2 - pitch * 0.6, 600 + span / 2 + pitch * 0.6)} fill="none" stroke="#f6ead6" strokeWidth="3" />
      </svg>
      {top.flags.map((f, i) => (
        <Flag key={`t${i}`} f={f} letterPx={f.w * 0.46} />
      ))}
      {name.flags.map((f, i) => (
        <Flag key={`n${i}`} f={f} letterPx={f.w * 0.44} />
      ))}
      <svg width="1200" height="630" viewBox="0 0 1200 630" style={{ position: "absolute", left: 0, top: 0 }}>
        {bits.map((b, i) =>
          b.round ? (
            <circle key={i} cx={b.x} cy={b.y} r={b.h * 0.7} fill={b.c} opacity={b.o} />
          ) : (
            <rect key={i} x={b.x - b.w / 2} y={b.y - b.h / 2} width={b.w} height={b.h} rx="1" fill={b.c} opacity={b.o} transform={`rotate(${b.rot} ${b.x} ${b.y})`} />
          ),
        )}
        {streamers.map((s, i) => (
          <path key={`s${i}`} d={s.d} fill="none" stroke={s.c} strokeWidth="3" strokeLinecap="round" transform={`rotate(${s.rot} ${s.x} ${s.y})`} />
        ))}
      </svg>

      <div style={{ position: "absolute", left: 0, bottom: 22, width: 1200, display: "flex", flexDirection: "column", alignItems: "center" }}>
        <div
          style={{
            display: "flex",
            padding: "8px 26px 10px",
            borderRadius: 40,
            backgroundColor: "rgba(255,249,240,0.92)",
            boxShadow: "0 8px 24px rgba(120,60,30,0.3)",
            fontFamily: serif,
            fontStyle: "italic",
            fontSize: 28,
            color: "#8c2f45",
          }}
        >
          {from}
        </div>
        <div style={{ display: "flex", marginTop: 6, fontFamily: serif, fontStyle: "italic", fontSize: 16, color: "rgba(255,250,240,0.85)", textShadow: "0 1px 3px rgba(80,40,20,0.6)" }}>
          {BRAND}
        </div>
      </div>
    </Frame>,
    { ...size, fonts },
  );
};

// ---------------------------------------------------------------------------
// Balloon Release
// ---------------------------------------------------------------------------

/** balloon-*.png: 100 × 140, knot tip (50, 132.5). */
const BALLOON = { w: 100, h: 140, knotX: 50, knotY: 132.5 };

export const balloonsOg: SceneOg = async (card, size) => {
  const files: Record<string, string> = { backdrop: "balloons/backdrop.jpg" };
  for (let i = 0; i < 8; i++) files[`b${i}`] = `balloons/balloon-${i}.png`;
  const img = await art(files);
  if (!img) return null;

  const loan = sceneLoan(card.templateId, "balloon-release");
  const { to, from } = loan ? plainNames(card) : names(card);
  const { fonts, hand, serif } = await loadFonts(`${from}${BRAND}`);
  const rand = rng(card.id);

  // The writing across the sky, right of the bunch.
  const CX = 745;
  const hbPx = to ? 64 : 112;
  const name = to ? fitName(to, 600, 140, 52) : { lines: [], px: 0 };

  // Balloons already let go, small with distance, drifting up the sky.
  const slots = [
    [1110, 90, 0.42],
    [1010, 46, 0.3],
    [1150, 228, 0.34],
    [520, 26, 0.24],
    [880, 22, 0.22],
    [60, 50, 0.26],
    [470, 236, 0.2],
  ] as const;
  const drift = slots.map(([x, y, s]) => ({
    x: x + (rand() - 0.5) * 30,
    y: y + (rand() - 0.5) * 20,
    s: s * (0.85 + rand() * 0.3),
    c: Math.floor(rand() * 8),
    rot: (rand() - 0.5) * 16,
  }));

  return new ImageResponse(
    <Frame backdrop={img.backdrop}>
      {drift.map((b, i) => (
        <div key={i} style={{ position: "absolute", left: b.x - (BALLOON.w * b.s) / 2, top: b.y, display: "flex", flexDirection: "column", alignItems: "center", transform: `rotate(${b.rot}deg)` }}>
          <img src={img[`b${b.c}`]} width={BALLOON.w * b.s} height={BALLOON.h * b.s} alt="" />
          <div style={{ display: "flex", width: 1, height: 60 * b.s, marginTop: -2, backgroundColor: "rgba(255,250,240,0.7)" }} />
        </div>
      ))}

      <div
        style={{
          position: "absolute",
          left: CX - 420,
          top: to ? (name.lines.length > 1 ? 30 : 52) : 110,
          width: 840,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          fontFamily: hand,
          color: "#ffffff",
          textShadow: "0 2px 3px rgba(120,60,40,0.45), 0 0 26px rgba(150,70,40,0.55)",
        }}
      >
        <div style={{ display: "flex", fontSize: hbPx, lineHeight: 1.05 }}>{loan ? "A letter for" : "Happy Birthday"}</div>
        {name.lines.map((line, i) => (
          <div key={i} style={{ display: "flex", fontSize: name.px, lineHeight: 1.05, marginTop: i ? -name.px * 0.12 : 4 }}>
            {line}
          </div>
        ))}
        <div
          style={{
            display: "flex",
            marginTop: to ? 10 : 18,
            fontFamily: serif,
            fontStyle: "italic",
            fontSize: 28,
            color: "#fff8ee",
            textShadow: "0 1px 3px rgba(110,50,30,0.6), 0 0 14px rgba(140,60,30,0.45)",
          }}
        >
          {from}
        </div>
      </div>
      <Text style={{ right: 26, bottom: 18, fontFamily: serif, fontStyle: "italic", fontSize: 18, color: "rgba(255,252,240,0.85)", textShadow: "0 1px 3px rgba(40,50,10,0.7)" }}>{BRAND}</Text>
    </Frame>,
    { ...size, fonts },
  );
};

// ---------------------------------------------------------------------------
// Dandelion
// ---------------------------------------------------------------------------

/** The clock's head on the backdrop (as in og-art-birthday.py). */
const HEAD = { x: 330, y: 215 };
/** seed-*.png: 64 × 96, bottom tip (32, 90). */
const SEED = { w: 64, h: 96, tipX: 32, tipY: 90 };

export const dandelionOg: SceneOg = async (card, size) => {
  const files: Record<string, string> = { backdrop: "dandelion/backdrop.jpg" };
  for (let i = 0; i < 6; i++) files[`s${i}`] = `dandelion/seed-${i}.png`;
  const img = await art(files);
  if (!img) return null;

  const loan = sceneLoan(card.templateId, "dandelion");
  const { to, from } = loan ? plainNames(card) : names(card);
  const { fonts, hand, serif } = await loadFonts(`${from}${BRAND}Make a wish`);
  const rand = rng(card.id);

  const big = to || "Happy Birthday";
  const kicker = loan ? "A letter for" : to ? "Happy Birthday" : "Make a wish";
  const CX = 740;
  const name = fitName(big, 660, to ? 150 : 116, 50);
  const namePx = name.px;
  const nameTop = name.lines.length > 1 ? 110 : 150;
  const nameY = nameTop + 56 + (name.lines.length * namePx) / 2; // the name's middle
  const nameW = Math.min(660, Math.max(...name.lines.map((l) => lucyWidth(l, namePx))));

  // Seeds riding the air from the clock up to the name: a gentle S, growing
  // fainter and smaller as they near it, then scattering around it.
  const trail = Array.from({ length: 13 }, (_, i) => {
    const t = (i + 0.6) / 13;
    const x0 = HEAD.x + 40;
    const y0 = HEAD.y - 20;
    const x1 = CX - nameW / 2 - 20;
    const y1 = nameY - 40;
    const x = x0 + (x1 - x0) * t + Math.sin(t * Math.PI * 2) * 26 + (rand() - 0.5) * 30;
    const y = y0 + (y1 - y0) * t - Math.sin(t * Math.PI) * 120 + (rand() - 0.5) * 30;
    return { x, y, s: 0.75 - t * 0.3 + rand() * 0.15, rot: 15 + rand() * 50, c: Math.floor(rand() * 6), o: 0.95 - t * 0.25 };
  });
  const around = Array.from({ length: 12 }, () => {
    const a = rand() * Math.PI * 2;
    return {
      x: CX + Math.cos(a) * (nameW / 2 + 30 + rand() * 60),
      y: nameY + Math.sin(a) * (namePx * 0.55 + 30 + rand() * 40),
      s: 0.3 + rand() * 0.25,
      rot: rand() * 360,
      c: Math.floor(rand() * 6),
      o: 0.55 + rand() * 0.35,
    };
  });
  const sparks = Array.from({ length: 40 }, () => ({
    x: CX + (rand() - 0.5) * (nameW + 120),
    y: nameY + (rand() - 0.5) * (namePx + 80),
    r: 1 + rand() * 2.2,
    o: 0.4 + rand() * 0.6,
  }));
  // Fireflies in the grass (not on the hand).
  const flies = Array.from({ length: 16 }, () => ({ x: 380 + rand() * 820, y: 440 + rand() * 170, r: 2 + rand() * 3, o: 0.5 + rand() * 0.5 }));

  return new ImageResponse(
    <Frame backdrop={img.backdrop}>
      <svg width="1200" height="630" viewBox="0 0 1200 630" style={{ position: "absolute", left: 0, top: 0 }}>
        <defs>
          <radialGradient id="aura">
            <stop offset="0%" stopColor="#ffe9f6" stopOpacity="0.38" />
            <stop offset="60%" stopColor="#f7b6e6" stopOpacity="0.1" />
            <stop offset="100%" stopColor="#f7b6e6" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="fly">
            <stop offset="0%" stopColor="#fff6c0" stopOpacity="1" />
            <stop offset="35%" stopColor="#ffe070" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#ffd040" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="spark">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="1" />
            <stop offset="100%" stopColor="#ffe6f8" stopOpacity="0" />
          </radialGradient>
        </defs>
        <ellipse cx={CX} cy={nameY} rx={nameW / 2 + 160} ry={namePx * 0.9 + 60} fill="url(#aura)" />
        {sparks.map((s, i) => (
          <circle key={i} cx={s.x} cy={s.y} r={s.r * 2.2} fill="url(#spark)" opacity={s.o} />
        ))}
        {flies.map((f, i) => (
          <circle key={`f${i}`} cx={f.x} cy={f.y} r={f.r * 4} fill="url(#fly)" opacity={f.o} />
        ))}
      </svg>
      {[...trail, ...around].map((s, i) => (
        <img
          key={i}
          src={img[`s${s.c}`]}
          width={SEED.w * s.s}
          height={SEED.h * s.s}
          style={{
            position: "absolute",
            left: s.x - SEED.tipX * s.s,
            top: s.y - SEED.tipY * s.s,
            opacity: s.o,
            transform: `rotate(${s.rot}deg)`,
          }}
          alt=""
        />
      ))}

      <div
        style={{
          position: "absolute",
          left: CX - 450,
          top: nameTop,
          width: 900,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
        }}
      >
        <div
          style={{
            display: "flex",
            fontFamily: to ? hand : serif,
            fontStyle: to ? "normal" : "italic",
            fontSize: to ? 48 : 38,
            color: "#ffe4f2",
            textShadow: "0 0 18px rgba(255,170,220,0.7)",
          }}
        >
          {kicker}
        </div>
        {name.lines.map((line, i) => (
          <div
            key={i}
            style={{
              display: "flex",
              fontFamily: hand,
              fontSize: namePx,
              lineHeight: 1.05,
              marginTop: i ? -namePx * 0.1 : 0,
              color: "#fffaf4",
              textShadow: "0 0 8px rgba(255,255,255,0.9), 0 0 28px rgba(255,190,235,0.85), 0 0 60px rgba(255,150,210,0.6)",
            }}
          >
            {line}
          </div>
        ))}
        <div style={{ display: "flex", marginTop: 14, fontFamily: serif, fontStyle: "italic", fontSize: 28, color: "#fff0e6", textShadow: "0 1px 4px rgba(40,10,60,0.7)" }}>{from}</div>
      </div>
      <Text style={{ right: 26, bottom: 18, fontFamily: serif, fontStyle: "italic", fontSize: 18, color: "rgba(255,240,250,0.7)" }}>{BRAND}</Text>
    </Frame>,
    { ...size, fonts },
  );
};
