// Link previews for the four painted Confession openings. Each is the card's
// own scene at its most hopeful moment, with the recipient's name written into
// it the way the scene writes it: "For {name}" on the folded café note and on
// the note at the train window, the chat to {name} on the 2 a.m. phone, and
// {name} on the jar's tag and in the sky the butterflies spell it in. One line
// says who it's from: "{sender} has something to tell you". A letter that only
// borrows the scene says "{sender} wrote you a letter" instead.
//
// The painted art is pre-cut by scripts/og-art-confession.py into
// public/og/<scene>/ (Satori cannot draw WebP). The geometry constants here
// mirror that script; change them together. Never shows the letter body.

import type { CSSProperties } from "react";
import { ImageResponse } from "next/og";
import { sceneLoan, type SceneId } from "@/lib/scenes";
import { ogArt, type OgCard, type SceneOg } from "../ogArt";
import { clip, googleFont, localFont, rng, type Font } from "../ogFonts";

const W = 1200;
const H = 630;

function names(card: OgCard, scene: SceneId) {
  const to = card.content.recipientName?.trim() ?? "";
  const from = card.content.senderName?.trim() ?? "";
  return {
    /** The recipient as written into the scene ("" when the card has none). */
    to: clip(to, 22),
    from: clip(from || "Someone", 22),
    /** The rest of the sender's line. */
    tail: sceneLoan(card.templateId, scene) ? " wrote you a letter" : " has something to tell you",
  };
}

/**
 * Shrink a line to fit `max` px, given roughly how wide one character is (in
 * ems) in that face. Satori can't measure, so this errs on the small side.
 */
function fit(text: string, size: number, max: number, em: number, min = 12) {
  const width = Math.max(1, text.length) * em * size;
  return Math.max(min, Math.min(size, Math.floor((size * max) / width)));
}

/**
 * "For {name}" as one or two handwritten lines: one while it can stay big,
 * otherwise broken between words where the two halves balance best.
 */
function address(to: string, lead: string, size: number, max: number, em: number, min: number) {
  const one = [lead, to || "you"].filter(Boolean).join(" ");
  const words = one.split(" ");
  const single = fit(one, size, max, em, min);
  if (single >= size * 0.72 || words.length < 2) return { lines: [one], px: single };
  let best: string[] = [one];
  let longest = Infinity;
  for (let k = 1; k < words.length; k++) {
    const pair = [words.slice(0, k).join(" "), words.slice(k).join(" ")];
    const m = Math.max(pair[0].length, pair[1].length);
    if (m < longest) [best, longest] = [pair, m];
  }
  const px = Math.min(...best.map((l) => fit(l, size, max, em, min)));
  return { lines: best, px };
}

interface Faces {
  fonts: Font[];
  hand: string;
  script: string;
  serif: string;
  ui: string;
}

/** Load only the faces a preview draws, each subset to its text. */
async function faces(need: { hand?: boolean; script?: string; serif: string; ui?: string }): Promise<Faces> {
  const [hand, script, serif, ui, uiBold, spare] = await Promise.all([
    need.hand ? localFont("Lucy.ttf") : null,
    need.script
      ? googleFont("Dancing+Script", "wght@700", need.script).then((f) => f ?? localFont("ValentineCalligraph.otf"))
      : null,
    googleFont("Playfair+Display", "ital,wght@1,500", need.serif),
    need.ui ? googleFont("Inter", "wght@400", need.ui) : null,
    need.ui ? googleFont("Inter", "wght@700", need.ui) : null,
    // Satori needs at least one face; if Google Fonts is unreachable, the
    // handwriting stands in for the serif rather than the preview failing.
    need.hand ? null : localFont("Lucy.ttf"),
  ]);
  const fonts: Font[] = [];
  if (hand) fonts.push({ name: "Lucy", data: hand, weight: 400, style: "normal" });
  if (script) fonts.push({ name: "Script", data: script, weight: 700, style: "normal" });
  if (serif) fonts.push({ name: "Serif", data: serif, weight: 400, style: "italic" });
  if (ui) fonts.push({ name: "UI", data: ui, weight: 400, style: "normal" });
  if (uiBold) fonts.push({ name: "UI", data: uiBold, weight: 700, style: "normal" });
  const fallback = hand ?? spare;
  if (fallback) fonts.push({ name: "Fallback", data: fallback, weight: 400, style: "normal" });
  const or = (name: string, ok: unknown) => (ok ? `${name}, Fallback` : "Fallback");
  return {
    fonts,
    hand: or("Lucy", hand),
    script: or("Script", script),
    serif: or("Serif", serif),
    ui: or("UI", ui),
  };
}

const SITE = "letterlove.fun";

/** "{sender} has something to tell you", the sender's name a touch brighter. */
function SenderLine({
  from,
  tail,
  f,
  size,
  color,
  accent,
  shadow,
  center,
}: {
  from: string;
  tail: string;
  f: Faces;
  size: number;
  color: string;
  accent: string;
  shadow: string;
  center?: boolean;
}) {
  return (
    <div
      style={{
        display: "flex",
        justifyContent: center ? "center" : "flex-start",
        alignItems: "baseline",
        fontFamily: f.serif,
        fontStyle: "italic",
        fontSize: size,
        color,
        textShadow: shadow,
        whiteSpace: "nowrap",
      }}
    >
      <span style={{ color: accent }}>{from}</span>
      <span style={{ whiteSpace: "pre" }}>{tail}</span>
    </div>
  );
}

function Site({ f, color, style }: { f: Faces; color: string; style: CSSProperties }) {
  return (
    <div
      style={{
        position: "absolute",
        display: "flex",
        fontFamily: f.serif,
        fontStyle: "italic",
        fontSize: 19,
        letterSpacing: 1,
        color,
        ...style,
      }}
    >
      {SITE}
    </div>
  );
}

/** Handwritten lines, centred in a tilted box. */
function Handwriting({
  lines,
  px,
  font,
  color,
  box,
}: {
  lines: string[];
  px: number;
  font: string;
  color: string;
  box: { cx: number; cy: number; w: number; h: number; tilt: number };
}) {
  return (
    <div
      style={{
        position: "absolute",
        left: box.cx - box.w / 2,
        top: box.cy - box.h / 2,
        width: box.w,
        height: box.h,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        transform: `rotate(${box.tilt}deg)`,
        fontFamily: font,
        fontSize: px,
        lineHeight: 1.02,
        color,
      }}
    >
      {lines.map((l, i) => (
        <div key={i} style={{ display: "flex", whiteSpace: "nowrap", marginLeft: lines.length > 1 && i === 1 ? px * 0.6 : 0 }}>
          {l}
        </div>
      ))}
    </div>
  );
}

function Backdrop({ src }: { src: string }) {
  // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text
  return <img src={src} width={W} height={H} style={{ position: "absolute", left: 0, top: 0 }} />;
}

// ---------------------------------------------------------------------------
// Across the Table — the folded note under the cup
// ---------------------------------------------------------------------------

/** The note's outside panel, as placed by the script (centre, width, tilt). */
const NOTE = { cx: 515, cy: 408, w: 430, tilt: -6 };
const INK = "#2d4777";

export const cafeOg: SceneOg = async (card, size) => {
  const { to, from, tail } = names(card, "cafe-note");
  const art = await ogArt("cafe/backdrop.jpg");
  if (!art) return null;
  const f = await faces({ hand: true, serif: `${from}${tail}${SITE}` });
  const ad = address(to, "For", 96, NOTE.w * 0.84, 0.37, 30);

  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", position: "relative", backgroundColor: "#3b2414" }}>
      <Backdrop src={art} />
      {/* "For {name}", in blue ballpoint, on the folded note. */}
      <Handwriting
        lines={ad.lines}
        px={ad.px}
        font={f.hand}
        color={INK}
        box={{ cx: NOTE.cx, cy: NOTE.cy, w: NOTE.w, h: NOTE.w * 0.56, tilt: NOTE.tilt }}
      />
      <div style={{ position: "absolute", left: 60, bottom: 34, display: "flex" }}>
        <SenderLine
          from={from}
          tail={tail}
          f={f}
          size={fit(from + tail, 38, 820, 0.46, 24)}
          color="#fbeedd"
          accent="#ffd3a8"
          shadow="0 2px 14px rgba(20,8,0,0.85)"
        />
      </div>
      <Site f={f} color="rgba(255,236,214,0.6)" style={{ right: 40, bottom: 40 }} />
    </div>,
    { ...size, fonts: f.fonts },
  );
};

// ---------------------------------------------------------------------------
// The Drafts — 2 a.m., the message typed, the send button glowing
// ---------------------------------------------------------------------------

/** The phone box; the hands painting's phone hole is fitted to it. */
const PHONE = { x: 540, y: 24, h: 592, w: Math.round((592 * 800) / 1640) };
const PINK = "#ff5c8f";
const KEYS = ["qwertyuiop", "asdfghjkl", "zxcvbnm", " "];

export const draftsOg: SceneOg = async (card, size) => {
  const { to, from, tail } = names(card, "drafts");
  const [art, thumbs] = await Promise.all([ogArt("drafts/backdrop.jpg"), ogArt("drafts/thumbs.png")]);
  if (!art) return null;
  const who = to || "you";
  const contact = clip(to || "them", 13);
  const typed = `hey ${who}… can I tell you something?`;
  const initial = (to[0] ?? "♡").toUpperCase();
  const f = await faces({
    serif: `${from}${tail}${SITE}2:13 a.m.`,
    ui: `${contact}${initial}${typed}onlinegn :)goodnight!Today 11:48 PM2:13↑${KEYS.join("")}`,
  });
  const rand = rng(card.id);
  const sparks = Array.from({ length: 10 }, () => ({
    x: PHONE.x - 60 + rand() * (PHONE.w + 120),
    y: 60 + rand() * 300,
    r: 1.5 + rand() * 2.5,
    o: 0.3 + rand() * 0.5,
  }));

  const bezel = 9;

  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", position: "relative", backgroundColor: "#0a0c24" }}>
      <Backdrop src={art} />
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", left: 0, top: 0 }}>
        <defs>
          <radialGradient id="send">
            <stop offset="0%" stopColor={PINK} stopOpacity="0.75" />
            <stop offset="100%" stopColor={PINK} stopOpacity="0" />
          </radialGradient>
        </defs>
        {sparks.map((s, i) => (
          <circle key={i} cx={s.x} cy={s.y} r={s.r} fill="#ffd6e2" fillOpacity={s.o} />
        ))}
        {/* The send button's glow spills past the phone. */}
        <circle cx={PHONE.x + PHONE.w - bezel - 26} cy={PHONE.y + PHONE.h - 196} r="80" fill="url(#send)" />
      </svg>

      {/* Left: when, and who. */}
      <div style={{ position: "absolute", left: 64, top: 0, bottom: 0, width: 440, display: "flex", flexDirection: "column", justifyContent: "center" }}>
        <div style={{ display: "flex", fontFamily: f.serif, fontStyle: "italic", fontSize: 26, color: "#f7a8c2", letterSpacing: 1 }}>
          2:13 a.m.
        </div>
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            marginTop: 14,
            fontFamily: f.serif,
            fontStyle: "italic",
            fontSize: 48,
            lineHeight: 1.12,
            color: "#ffffff",
            textShadow: "0 2px 20px rgba(5,5,30,0.9)",
          }}
        >
          <div style={{ display: "flex", color: "#ffd6e2", fontSize: fit(from, 64, 420, 0.5, 34) }}>{from}</div>
          <div style={{ display: "flex" }}>has something</div>
          <div style={{ display: "flex" }}>to tell you</div>
        </div>
      </div>

      {/* The phone. */}
      <div
        style={{
          position: "absolute",
          left: PHONE.x,
          top: PHONE.y,
          width: PHONE.w,
          height: PHONE.h,
          display: "flex",
          padding: bezel,
          borderRadius: PHONE.w * 0.11,
          backgroundImage: "linear-gradient(90deg, #2a2b38, #16161e 50%, #2a2b38)",
          boxShadow: "0 0 0 1px rgba(200,205,255,0.25), 0 0 60px rgba(150,160,255,0.35)",
        }}
      >
        <div
          style={{
            flex: 1,
            display: "flex",
            flexDirection: "column",
            borderRadius: PHONE.w * 0.08,
            backgroundColor: "#0b0b12",
            overflow: "hidden",
            fontFamily: f.ui,
            color: "#fff",
          }}
        >
          {/* Status bar. */}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "9px 18px 0", fontSize: 12 }}>
            <div style={{ display: "flex", fontWeight: 700 }}>2:13</div>
            <div style={{ display: "flex", width: 62, height: 17, borderRadius: 9, backgroundColor: "#000" }} />
            <div style={{ display: "flex", width: 20, height: 10, borderRadius: 3, border: "1px solid rgba(255,255,255,0.7)", padding: 1 }}>
              <div style={{ display: "flex", width: 4, height: "100%", backgroundColor: "#ff6b6b" }} />
            </div>
          </div>
          {/* Header: who it's to. */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
              padding: "10px 14px",
              marginTop: 8,
              backgroundColor: "rgba(255,255,255,0.05)",
              borderBottom: "1px solid rgba(255,255,255,0.08)",
            }}
          >
            <div
              style={{
                display: "flex",
                width: 44,
                height: 44,
                borderRadius: 22,
                alignItems: "center",
                justifyContent: "center",
                backgroundImage: "linear-gradient(135deg, #ffb3c8, #b56cff)",
                fontSize: 18,
                fontWeight: 700,
              }}
            >
              {initial}
            </div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <div style={{ display: "flex", fontSize: fit(contact, 30, 175, 0.6, 15), fontWeight: 700 }}>{contact}</div>
              <div style={{ display: "flex", color: "#6ee7a8", fontSize: 12 }}>online</div>
            </div>
          </div>
          {/* Earlier tonight. */}
          <div style={{ display: "flex", flexDirection: "column", gap: 7, padding: "12px 12px 0", fontSize: 13 }}>
            <div style={{ display: "flex", justifyContent: "center", color: "rgba(255,255,255,0.3)", fontSize: 10 }}>Today 11:48 PM</div>
            <div style={{ display: "flex", alignSelf: "flex-end", backgroundColor: "#4a2a3a", padding: "7px 11px", borderRadius: 14 }}>
              goodnight!
            </div>
            <div style={{ display: "flex", alignSelf: "flex-start", backgroundColor: "#26262f", padding: "7px 11px", borderRadius: 14 }}>
              gn :)
            </div>
          </div>
          <div style={{ flex: 1, display: "flex" }} />
          {/* The message, typed and not yet sent. */}
          <div style={{ display: "flex", alignItems: "flex-end", gap: 7, padding: "0 10px 10px" }}>
            <div
              style={{
                flex: 1,
                display: "flex",
                borderRadius: 18,
                padding: "9px 12px",
                backgroundColor: "#1c1c25",
                border: "1px solid rgba(255,143,177,0.45)",
                fontSize: 19,
                lineHeight: 1.25,
              }}
            >
              {typed}
            </div>
            <div
              style={{
                display: "flex",
                width: 36,
                height: 36,
                flexShrink: 0,
                borderRadius: 18,
                backgroundColor: PINK,
                alignItems: "center",
                justifyContent: "center",
                fontSize: 20,
                fontWeight: 700,
                boxShadow: `0 0 18px ${PINK}, 0 0 4px #ffd6e2`,
              }}
            >
              ↑
            </div>
          </div>
          {/* The keyboard. */}
          <div style={{ display: "flex", flexDirection: "column", gap: 6, padding: "8px 4px 22px", backgroundColor: "#1a1a22" }}>
            {KEYS.map((row, r) => (
              <div key={r} style={{ display: "flex", justifyContent: "center", gap: 4 }}>
                {row.split("").map((k, i) => (
                  <div
                    key={i}
                    style={{
                      display: "flex",
                      width: k === " " ? 120 : 20,
                      height: 28,
                      borderRadius: 5,
                      alignItems: "center",
                      justifyContent: "center",
                      backgroundColor: k === " " ? "#2b2b35" : "#3a3a46",
                      color: "rgba(255,255,255,0.85)",
                      fontSize: 12,
                    }}
                  >
                    {k === " " ? "" : k}
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
      {thumbs ? (
        // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text
        <img src={thumbs} width={PHONE.w} height={PHONE.h} style={{ position: "absolute", left: PHONE.x, top: PHONE.y }} />
      ) : null}
      <Site f={f} color="rgba(255,214,226,0.5)" style={{ left: 66, bottom: 36 }} />
    </div>,
    { ...size, fonts: f.fonts },
  );
};

// ---------------------------------------------------------------------------
// The Last Train — the note at the window
// ---------------------------------------------------------------------------

/** The note, where the traveller holds it up to the glass. */
const TRAIN_NOTE = { cx: 640, cy: 372, w: 300, tilt: -7 };

export const trainOg: SceneOg = async (card, size) => {
  const { to, from, tail } = names(card, "heartbeat");
  const art = await ogArt("train/backdrop.jpg");
  if (!art) return null;
  const f = await faces({ hand: true, serif: `${from}${tail}${SITE}` });
  const nw = TRAIN_NOTE.w;
  const nh = Math.round(nw * 0.62);
  const ad = address(to, "For", 66, nw * 0.86, 0.37, 22);

  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", position: "relative", backgroundColor: "#221812" }}>
      <Backdrop src={art} />
      {/* The folded note: cream stock, a rose flap, "For {name}" in pencil. */}
      <div
        style={{
          position: "absolute",
          left: TRAIN_NOTE.cx - nw / 2,
          top: TRAIN_NOTE.cy - nh / 2,
          width: nw,
          height: nh,
          display: "flex",
          transform: `rotate(${TRAIN_NOTE.tilt}deg)`,
          backgroundImage: "linear-gradient(180deg, #fffae6 0%, #f3e5cf 51%, #e3d2b7 51.5%, #ffefd7 100%)",
          boxShadow: "0 14px 30px rgba(20,12,8,0.55), 0 0 40px rgba(255,214,150,0.35)",
          borderRadius: 3,
        }}
      >
        <svg width={nw} height={nh} viewBox={`0 0 ${nw} ${nh}`} style={{ position: "absolute", left: 0, top: 0 }}>
          <path d={`M${nw} ${nh} L${nw * 0.79} ${nh} L${nw} ${nh * 0.68} Z`} fill="#bc737a" />
        </svg>
        <Handwriting
          lines={ad.lines}
          px={ad.px}
          font={f.hand}
          color="#493c39"
          box={{ cx: nw / 2, cy: nh * 0.3, w: nw * 0.92, h: nh * 0.5, tilt: 0 }}
        />
      </div>
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 40, display: "flex", justifyContent: "center" }}>
        <SenderLine
          from={from}
          tail={tail}
          f={f}
          size={fit(from + tail, 38, 900, 0.46, 24)}
          color="#f6e7d2"
          accent="#ffcf94"
          shadow="0 2px 14px rgba(10,5,0,0.9)"
          center
        />
      </div>
      <Site f={f} color="rgba(246,231,210,0.5)" style={{ right: 150, bottom: 12 }} />
    </div>,
    { ...size, fonts: f.fonts },
  );
};

// ---------------------------------------------------------------------------
// Jar of Butterflies — the open jar, the tag, the name in the sky
// ---------------------------------------------------------------------------

// As placed by the script: the stump top (meadow-wide / 2, rows cropped off
// the top), the jar on it, and the tag lifted off the jar and enlarged.
const MEADOW_TOP = 44;
const STUMP = { x: 1195 / 2, y: 931 / 2 - MEADOW_TOP, ry: 39 / 2 };
const JAR = 0.205;
const JAR_X = STUMP.x - 421 * JAR;
const JAR_Y = STUMP.y - 1245 * JAR + STUMP.ry * 0.1;
const MOUTH = { x: JAR_X + 424 * JAR, y: JAR_Y + 112 * JAR };
const TAG = 0.4;
/** The name's line in the sky. */
const NAME_Y = 108;
const TAG_O = { x: JAR_X + 688 * JAR - 98 * TAG, y: JAR_Y + 352 * JAR - 52 * TAG };
/** The tag's blank area (jar-front: centre 733, 486; 122 × 150; −16°). */
const TAG_TEXT = { cx: TAG_O.x + 143 * TAG, cy: TAG_O.y + 186 * TAG, w: 122 * TAG, h: 150 * TAG, tilt: -16 };

export const butterfliesOg: SceneOg = async (card, size) => {
  const { to, from, tail } = names(card, "butterflies");
  const kinds = [0, 1, 2, 3, 4, 5];
  const [art, ...flies] = await Promise.all([
    ogArt("butterflies/backdrop.jpg"),
    ...kinds.map((k) => ogArt(`butterflies/fly-${k}.png`)),
    ...kinds.map((k) => ogArt(`butterflies/fly-${k}b.png`)),
  ]);
  if (!art) return null;
  const sky = to || "you";
  const f = await faces({ script: `for${sky}${to}`, serif: `${from}${tail}${SITE}` });
  const namePx = fit(sky, 128, 1000, 0.5, 52);

  // Butterflies: a ribbon of them rising from the jar to the name, and a few
  // already wheeling round it. The same flight for the same card.
  const rand = rng(card.id);
  // Two streams curling out of the mouth, left and right, under the name.
  const trail = Array.from({ length: 10 }, (_, i) => {
    const side = i % 2 ? 1 : -1;
    const t = (Math.floor(i / 2) + 0.4 + rand() * 0.4) / 5;
    return {
      x: MOUTH.x + side * (18 + t * 330 + rand() * 20),
      y: MOUTH.y - 8 - Math.sin((t * Math.PI) / 2) * 34 + rand() * 10,
      w: 18 + t * 16,
      kind: Math.floor(rand() * 6),
      half: rand() < 0.4,
      rot: side * (20 + rand() * 30),
    };
  });
  const wheel = Array.from({ length: 12 }, (_, i) => {
    const a = (i / 12) * Math.PI * 2 + rand() * 0.4;
    return {
      x: 600 + Math.cos(a) * (440 + rand() * 120),
      y: NAME_Y + Math.sin(a) * (70 + rand() * 30),
      w: 22 + rand() * 18,
      kind: Math.floor(rand() * 6),
      half: rand() < 0.35,
      rot: (rand() - 0.5) * 70,
    };
  });
  // None of them sits on the letters: nudge any that would above or below.
  const nameW = sky.length * namePx * 0.5;
  const band = { x0: 600 - nameW / 2, x1: 600 + nameW / 2, y0: NAME_Y - namePx * 0.5, y1: NAME_Y + namePx * 0.42 };
  const clear = <T extends { x: number; y: number; w: number }>(b: T): T => {
    const r = b.w / 2;
    if (b.x + r < band.x0 || b.x - r > band.x1 || b.y + r < band.y0 || b.y - r > band.y1) return b;
    const up = b.y - (band.y0 - r);
    const down = band.y1 + r - b.y;
    return { ...b, y: up < down && band.y0 - r > 14 ? band.y0 - r : band.y1 + r };
  };
  const fireflies = Array.from({ length: 16 }, () => ({
    x: 40 + rand() * 1120,
    y: 330 + rand() * 210,
    r: 1.5 + rand() * 2,
    o: 0.4 + rand() * 0.5,
  }));
  // On the tag, under "for"; a long name on two lines.
  const tag = address(to, "", 26, TAG_TEXT.w * 0.95, 0.5, 9);

  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", position: "relative", backgroundColor: "#7b4f9e" }}>
      <Backdrop src={art} />
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", left: 0, top: 0 }}>
        <defs>
          <radialGradient id="ff">
            <stop offset="0%" stopColor="#fff2c2" stopOpacity="0.9" />
            <stop offset="100%" stopColor="#fff2c2" stopOpacity="0" />
          </radialGradient>
        </defs>
        {fireflies.map((p, i) => (
          <circle key={i} cx={p.x} cy={p.y} r={p.r * 4} fill="url(#ff)" fillOpacity={p.o} />
        ))}
      </svg>

      {/* Their name, in the sky the butterflies write it in. */}
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: NAME_Y - namePx * 0.72,
          height: namePx * 1.44,
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          fontFamily: f.script,
          fontSize: namePx,
          color: "rgba(255,246,236,0.97)",
          textShadow: "0 0 26px rgba(255,120,170,0.85), 0 0 8px rgba(255,180,210,0.9)",
          whiteSpace: "nowrap",
        }}
      >
        {sky}
      </div>

      {[...trail, ...wheel].map(clear).map((b, i) => {
        const src = flies[b.kind + (b.half ? 6 : 0)];
        if (!src) return null;
        return (
          // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text
          <img
            key={i}
            src={src}
            width={b.w}
            height={b.w}
            style={{ position: "absolute", left: b.x - b.w / 2, top: b.y - b.w / 2, transform: `rotate(${b.rot}deg)`, objectFit: "contain" }}
          />
        );
      })}

      {/* "for {name}" on the kraft tag. */}
      <div
        style={{
          position: "absolute",
          left: TAG_TEXT.cx - TAG_TEXT.w / 2,
          top: TAG_TEXT.cy - TAG_TEXT.h / 2,
          width: TAG_TEXT.w,
          height: TAG_TEXT.h,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          transform: `rotate(${TAG_TEXT.tilt}deg)`,
          fontFamily: f.script,
          color: "#5e2a2c",
          lineHeight: 1,
        }}
      >
        <div style={{ display: "flex", fontSize: 15 }}>for</div>
        {tag.lines.map((l, i) => (
          <div key={i} style={{ display: "flex", fontSize: tag.px, whiteSpace: "nowrap", marginTop: 2 }}>
            {l}
          </div>
        ))}
      </div>

      <div style={{ position: "absolute", left: 0, right: 0, bottom: 36, display: "flex", justifyContent: "center" }}>
        <SenderLine
          from={from}
          tail={tail}
          f={f}
          size={fit(from + tail, 38, 900, 0.46, 24)}
          color="#fff3e6"
          accent="#ffd1e1"
          shadow="0 2px 16px rgba(60,20,40,0.9)"
          center
        />
      </div>
      <Site f={f} color="rgba(255,243,230,0.6)" style={{ right: 34, bottom: 14 }} />
    </div>,
    { ...size, fonts: f.fonts },
  );
};
