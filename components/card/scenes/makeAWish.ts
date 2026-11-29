// Birthday scene — Make a Wish.
//
// A dark kitchen at night, a cake lit only by the moon. "Happy Birthday" and
// their name are piped on top, and the candles spell their age. They strike a
// match on the box, carry the flame to every wick, and the room warms with
// each one. Then: close your eyes, make a wish, blow. The smoke curls up and
// writes their name in the dark, and the kitchen lights come on on a room
// someone decorated while it was dark, an envelope leaning on the cake plate.

import {
  clamp,
  easeInOut,
  easeOutCubic,
  ensureFont,
  glow,
  hashString,
  lerp,
  mulberry32,
  offscreen,
  stamp,
  type SceneFactory,
} from "./engine";
import { painting } from "./paintedOpening";
import { createBreath } from "./blow";

type Shape = "wide" | "tall";

interface Plate {
  dark: string;
  lit: string;
  iw: number;
  ih: number;
  /** The cake-top ellipse, piping included. */
  cake: { x: number; y: number; rx: number; ry: number };
  /** Where the matchbox sits on the table. */
  box: readonly [number, number];
  moon: readonly [number, number];
  /** The envelope's bottom centre (on the table, against the cake plate) and width. */
  envelope: { x: number; y: number; w: number };
}

// Measured on the PNGs. The tall cake top is narrower than anchors.md says
// (rx 510 → ~490 measured, centre (667,1192) → (665,1185)).
const PLATES: Record<Shape, Plate> = {
  wide: {
    dark: "wish/kitchen-dark-wide",
    lit: "wish/kitchen-lit-wide",
    iw: 2400,
    ih: 1350,
    cake: { x: 1155, y: 755, rx: 435, ry: 175 },
    box: [2040, 1145],
    moon: [685, 50],
    envelope: { x: 1515, y: 1292, w: 400 },
  },
  tall: {
    dark: "wish/kitchen-dark-tall",
    lit: "wish/kitchen-lit-tall",
    iw: 1350,
    ih: 2400,
    cake: { x: 665, y: 1185, rx: 490, ry: 215 },
    box: [1165, 2040],
    moon: [400, 110],
    envelope: { x: 935, y: 1845, w: 460 },
  },
};

/** candles.webp: 11 cells of 300×700 (0–9, then a plain candle). Wick tip and base, verified. */
const CANDLE = { cw: 300, ch: 700, wickX: 150, wickY: 61, baseY: 659, plain: 10 } as const;
/** matchbox.webp: the striker strip's centreline. */
const BOX = { w: 800, h: 600, cx: 400, cy: 300, ax: 50, ay: 323, bx: 448, by: 435 } as const;
/** hand-match.webp: the match head's centre, and the stick's direction toward the fingers. */
const HAND = { w: 1400, h: 1600, headX: 252, headY: 162, dirX: 0.393, dirY: 0.92, stick: 300 } as const;
/** envelope.webp: top-centre (600,70); the paper ends at y 793. */
const ENVELOPE = { w: 1200, h: 860, bottom: 793 } as const;

const FONT = "lucy, 'Segoe Script', cursive";
const WARM = "#ffb55a";

/** Sizes, as a fraction of the cake top's half-width (plate px). Worth tuning. */
const SIZE = {
  /** Wick tip to base of a candle. */
  candle: 0.8,
  /** Drawn width of the matchbox sprite. */
  box: 1.15,
  /** Hand sprite px → plate px, per px of cake radius. */
  hand: 0.0019,
  /** A candle flame's height. */
  flame: 0.2,
} as const;

/** Seconds a match burns. */
const MATCH_LIFE = 25;
/** How long the flame must stay by a wick before it catches. */
const CATCH = 0.5;
/** Blow out: sustained mic level, seconds above it, or seconds of holding. */
const BLOW = { level: 0.4, mic: 0.5, hold: 1.2 } as const;

/** Candle positions on the cake top, (u, v) in ellipse radii: back row higher. */
const LAYOUTS: (readonly [number, number])[][] = [
  [],
  [[0, -0.3]],
  [
    [-0.27, -0.36],
    [0.27, -0.22],
  ],
  [
    [-0.47, -0.2],
    [0, -0.42],
    [0.47, -0.2],
  ],
];

const CONFETTI = ["#C2405A", "#F2C98A", "#FFF3DE", "#E58FA0", "#9FC7B8", "#F4B860", "#B07A4F"];

type Beat = "strike" | "light" | "wish" | "blow" | "smoke" | "lit";
type HandMode = "arrive" | "rest" | "follow" | "hold" | "auto" | "leave" | "fresh" | "gone";

interface Tints {
  base: HTMLCanvasElement;
  night: HTMLCanvasElement;
  warm: HTMLCanvasElement;
}

/** A copy of `src` multiplied by `color`, alpha kept. */
function tint(src: HTMLCanvasElement, color: string) {
  const { canvas, ctx: c } = offscreen(src.width, src.height);
  c.drawImage(src, 0, 0);
  c.globalCompositeOperation = "multiply";
  c.fillStyle = color;
  c.fillRect(0, 0, src.width, src.height);
  c.globalCompositeOperation = "destination-in";
  c.drawImage(src, 0, 0);
  return canvas;
}

function tints(base: HTMLCanvasElement, night: string, warm: string): Tints {
  return { base, night: tint(base, night), warm: tint(base, warm) };
}

/** Cut a region out of a sprite sheet, optionally dropping the faint matting specks around it. */
function cut(img: HTMLImageElement, sx: number, sy: number, sw: number, sh: number, res: number, clean = false) {
  const { canvas, ctx: c } = offscreen(Math.round(sw * res), Math.round(sh * res));
  c.drawImage(img, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
  if (clean) {
    try {
      const data = c.getImageData(0, 0, canvas.width, canvas.height);
      const d = data.data;
      for (let i = 3; i < d.length; i += 4) if (d[i] < 90) d[i] = 0;
      c.putImageData(data, 0, 0);
    } catch {
      /* A tainted canvas keeps its specks. */
    }
  }
  return canvas;
}

/** Smooth noise in about -1..1, a different flicker per phase. */
function flick(t: number, ph: number) {
  return (
    Math.sin(t * 7.3 + ph) * 0.45 +
    Math.sin(t * 13.7 + ph * 1.7) * 0.3 +
    Math.sin(t * 23.1 + ph * 2.9) * 0.25
  );
}

// ---------------------------------------------------------------------------
// The flame: one soft texture, drawn in slices so it can bend.
// ---------------------------------------------------------------------------

const TEX = { w: 128, h: 320, res: 2, base: 292, height: 272, half: 56 } as const;

function flameTexture() {
  const { canvas, ctx: c } = offscreen(TEX.w, TEX.h, TEX.res);
  const cx = TEX.w / 2;
  const base = TEX.base;
  if (typeof c.filter === "string") c.filter = "blur(2.4px)";
  const drop = (wd: number, ht: number, lift: number, color: string, a: number) => {
    const r = wd / 2;
    const b = base - lift;
    c.globalAlpha = a;
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(cx, b - ht);
    c.bezierCurveTo(cx + r * 0.3, b - ht * 0.6, cx + r, b - ht * 0.45, cx + r, b - r);
    c.arc(cx, b - r, r, 0, Math.PI);
    c.bezierCurveTo(cx - r, b - ht * 0.45, cx - r * 0.3, b - ht * 0.6, cx, b - ht);
    c.fill();
  };
  // The blue root, under everything.
  c.globalAlpha = 0.55;
  c.fillStyle = "#3d64ff";
  c.beginPath();
  c.ellipse(cx, base - 16, 30, 20, 0, 0, Math.PI * 2);
  c.fill();
  drop(112, 272, 0, "#ff5a12", 0.2);
  drop(98, 254, 2, "#ff8424", 0.32);
  drop(84, 232, 4, "#ffa83a", 0.55);
  drop(68, 204, 8, "#ffc960", 0.82);
  // The dim pocket round the wick.
  c.globalAlpha = 0.45;
  c.fillStyle = "#5a2a14";
  c.beginPath();
  c.ellipse(cx, base - 22, 11, 22, 0, 0, Math.PI * 2);
  c.fill();
  drop(50, 168, 26, "#ffe7a0", 0.95);
  drop(32, 118, 40, "#fffbec", 1);
  c.globalAlpha = 1;
  c.filter = "none";
  return canvas;
}

export const createMakeAWish: SceneFactory = (stage, io) => {
  const { ctx } = stage;
  const random = mulberry32(hashString(io.seed + "wish"));
  const still =
    typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const name = io.to.trim();
  const breath = createBreath();

  io.sound.loadMusic(["wish-bed", "wish-reveal"]);
  // The kitchen starts silent: on a replay, let the card's song go first.
  io.sound.stopMusic(1.2);
  io.hint("");

  // Art -------------------------------------------------------------------
  const plates: Partial<Record<Shape, { dark: HTMLImageElement; lit: HTMLImageElement }>> = {};
  const platesFor = (shape: Shape) =>
    (plates[shape] ??= { dark: painting(PLATES[shape].dark), lit: painting(PLATES[shape].lit) });
  const candlesImg = painting("wish/candles");
  const boxImg = painting("wish/matchbox");
  const handImg = painting("wish/hand-match");
  const envelopeImg = painting("birthday-card/envelope");
  const flameTex = flameTexture();

  let fontReady = false;
  void ensureFont(`64px ${FONT}`).then(() => {
    fontReady = true;
  });

  const ready = (img: HTMLImageElement) => img.complete && img.naturalWidth > 0;

  // Tinted copies, made once each image arrives.
  const candleTints = new Map<number, Tints>();
  let boxTints: Tints | null = null;
  let handTints: Tints | null = null;
  const warmLayers: Partial<Record<Shape, HTMLCanvasElement>> = {};
  const icings: Partial<Record<Shape, { key: string; t: Tints }>> = {};

  // Candles: the age's digits, else three plain ones.
  const digits = (io.age ?? "").replace(/\D/g, "").replace(/^0+(?=\d)/, "").slice(0, 3);
  const cells = digits ? digits.split("").map(Number) : [CANDLE.plain, CANDLE.plain, CANDLE.plain];
  const candles = cells.map((cell, i) => {
    const [u, v] = LAYOUTS[cells.length][i];
    return {
      cell,
      u,
      v,
      depth: 1 + 0.1 * v,
      lit: false,
      /** Seconds since it caught (flame grows in), or since it went out. */
      litT: 0,
      outT: 0,
      outAt: -1,
      /** 0..1, how long the flame has been held by the wick. */
      dwell: 0,
      ember: 0,
      ph: random() * 100,
      // Screen geometry, refreshed per frame.
      bx: 0,
      by: 0,
      wx: 0,
      wy: 0,
      s: 0,
    };
  });
  type Candle = (typeof candles)[number];
  // Drawn back to front.
  const drawOrder = [...candles].sort((a, b) => a.v - b.v);

  // Smoke ------------------------------------------------------------------
  const RIB = 56;
  function ribbon(phase: number) {
    return {
      pts: Array.from({ length: RIB }, () => ({ x: 0, y: 0, vx: 0, vy: 0, age: 0, life: 0, a: 0 })),
      head: 0,
      count: 0,
      strength: 0,
      floor: 0,
      emit: 0,
      x: 0,
      y: 0,
      phase,
    };
  }
  type Ribbon = ReturnType<typeof ribbon>;
  const ribbons = candles.map(() => ribbon(random() * 10));
  const matchSmoke = ribbon(random() * 10);

  const puffs = Array.from({ length: 120 }, () => ({ x: 0, y: 0, vx: 0, vy: 0, age: 1, life: 0, d: 0 }));
  let puffNext = 0;
  const sparks = Array.from({ length: 40 }, () => ({ x: 0, y: 0, vx: 0, vy: 0, age: 1, life: 0 }));
  let sparkNext = 0;
  const confetti = Array.from({ length: 60 }, () => ({
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    rot: 0,
    vr: 0,
    flip: 0,
    vf: 0,
    w: 0,
    h: 0,
    color: "",
    on: false,
  }));
  let confettiNext = 0;

  // State -----------------------------------------------------------------
  let beat: Beat = "strike";
  let time = 0;
  let age = 0;
  let lastHint = "";
  let tipGiven = false;
  let lowWarned = false;

  const hand = {
    mode: "arrive" as HandMode,
    t: 0,
    x: -9999,
    y: -9999,
    tx: 0,
    ty: 0,
    vx: 0,
    vy: 0,
    rot: 0,
    lit: false,
    litT: 0,
    burn: 0,
    charred: 0,
    flare: 0,
    from: { x: 0, y: 0 },
    to: { x: 0, y: 0 },
    dur: 1,
    then: null as null | (() => void),
  };
  let pointer = { x: 0, y: 0, touch: false };
  /** Where the pointer was when an auto move parked the hand: small jitters don't pull it away. */
  let holdFrom: { x: number; y: number } | null = null;
  let downAt: { x: number; y: number; t: number; moved: boolean } | null = null;
  let stroke: { tMin: number; tMax: number; started: number } | null = null;

  let warmth = 0;
  /** `warmth` with the flames' flicker in it: what the room shows this frame. */
  let warmNow = 0;
  let dim = 0;
  let litK = 0;
  let litStart = -1;
  let finaleDone = false;

  // Blow.
  let asked = false;
  let blowHeld = false;
  let holdT = 0;
  let micAcc = 0;
  let keyHold = 0;
  let ducked = false;
  let quietT = 0;

  // Smoke writing.
  const WRITE_START = 0.9;
  /** Set when the smoke text is built: two lines take longer to write than one. */
  let WRITE_DUR = still ? 1.4 : 2.6;
  /** One written line of smoke: its band in the canvas and where its strokes are. */
  interface SmokeLine {
    y0: number;
    y1: number;
    px: number;
    cols: Float32Array;
    x0: number;
    x1: number;
  }
  let smokeName: {
    canvas: HTMLCanvasElement;
    w: number;
    h: number;
    res: number;
    px: number;
    /** Centre in plate px, so it travels with the camera. */
    pcx: number;
    pcy: number;
    scale: number;
    /** "Happy Birthday", then the name: written one after the other. */
    lines: SmokeLine[];
    /** Total pen travel across all lines. */
    travel: number;
  } | null = null;
  let pen: { x: number; y: number } | null = null;

  function setHint(text: string) {
    if (text === lastHint) return;
    lastHint = text;
    io.hint(text);
  }

  // Layout ----------------------------------------------------------------
  function layout() {
    const { w, h } = stage;
    const shape: Shape = w / h >= 0.9 ? "wide" : "tall";
    const P = PLATES[shape];
    const scale = Math.max(w / P.iw, h / P.ih) * 1.04;
    const sx = w - P.iw * scale;
    const sy = h - P.ih * scale;
    // A slow, small drift: never more than a few pixels, whatever the crop.
    const ax = still ? 0 : Math.sin(time * 0.045) * Math.min(Math.abs(sx) * 0.4, 14);
    const ay = still ? 0 : Math.sin(time * 0.033 + 1.3) * Math.min(Math.abs(sy) * 0.4, 10);
    const left = sx * 0.5 + ax;
    const top = sy * 0.5 + ay;
    const cake = {
      x: left + P.cake.x * scale,
      y: top + P.cake.y * scale,
      rx: P.cake.rx * scale,
      ry: P.cake.ry * scale,
    };
    const bw = SIZE.box * P.cake.rx * scale;
    const box = {
      x: clamp(left + P.box[0] * scale, bw * 0.5 + 4, w - bw * 0.5 - 4),
      y: clamp(top + P.box[1] * scale, h * 0.3, h - bw * 0.3),
      w: bw,
    };
    const bs = bw / BOX.w;
    const striker = {
      ax: box.x + (BOX.ax - BOX.cx) * bs,
      ay: box.y + (BOX.ay - BOX.cy) * bs,
      bx: box.x + (BOX.bx - BOX.cx) * bs,
      by: box.y + (BOX.by - BOX.cy) * bs,
      band: Math.max(60 * bs, 16),
    };
    const fH = SIZE.flame * P.cake.rx * scale;
    const hs = SIZE.hand * P.cake.rx * scale;
    const rest = {
      x: clamp(box.x - bw * 0.02, 30, w - 24),
      y: clamp(box.y - bw * 0.62, h * 0.35, h - 40),
    };
    // Candles.
    const cs = (SIZE.candle * P.cake.rx * scale) / (CANDLE.baseY - CANDLE.wickY);
    for (const c of candles) {
      c.s = cs * c.depth;
      c.bx = cake.x + c.u * cake.rx;
      c.by = cake.y + c.v * cake.ry;
      c.wx = c.bx;
      c.wy = c.by - (CANDLE.baseY - CANDLE.wickY) * c.s;
    }
    return { shape, P, scale, left, top, cake, box, striker, fH, hs, rest };
  }
  type Layout = ReturnType<typeof layout>;
  let L: Layout = layout();

  // Assets ----------------------------------------------------------------
  function prepare(shape: Shape) {
    if (ready(candlesImg)) {
      for (const cell of cells) {
        if (candleTints.has(cell)) continue;
        const base = cut(candlesImg, cell * CANDLE.cw, 0, CANDLE.cw, CANDLE.ch, 1, true);
        candleTints.set(cell, tints(base, "#6f7ca6", "#ffc68c"));
      }
    }
    if (!boxTints && ready(boxImg)) {
      boxTints = tints(cut(boxImg, 0, 0, BOX.w, BOX.h, 0.75), "#66739c", "#ffc68c");
    }
    if (!handTints && ready(handImg)) {
      handTints = tints(cut(handImg, 0, 0, HAND.w, HAND.h, 0.75), "#5c6890", "#ffbf88");
    }
    const pl = platesFor(shape);
    if (!warmLayers[shape] && ready(pl.lit)) warmLayers[shape] = warmLayer(shape, pl.lit);
    const key = `${fontReady}`;
    if (icings[shape]?.key !== key) icings[shape] = { key, t: icing(shape) };
  }

  /**
   * The lit plate, faded out from the cake: drawn over the dark plate, it is
   * the candlelight falling on the cake, the table and the nearby things.
   */
  function warmLayer(shape: Shape, img: HTMLImageElement) {
    const P = PLATES[shape];
    const k = 0.5;
    const { canvas, ctx: c } = offscreen(P.iw * k, P.ih * k);
    c.drawImage(img, 0, 0, P.iw * k, P.ih * k);
    c.globalCompositeOperation = "destination-in";
    c.translate(P.cake.x * k, (P.cake.y - P.cake.rx * 0.3) * k);
    c.scale(1, 0.8);
    const R = P.cake.rx * 2.1 * k;
    const g = c.createRadialGradient(0, 0, 0, 0, 0, R);
    g.addColorStop(0, "rgba(0,0,0,1)");
    g.addColorStop(0.3, "rgba(0,0,0,0.8)");
    g.addColorStop(0.6, "rgba(0,0,0,0.35)");
    g.addColorStop(0.85, "rgba(0,0,0,0.07)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    c.fillStyle = g;
    c.fillRect(-P.iw * 2, -P.ih * 2, P.iw * 4, P.ih * 4);
    return canvas;
  }

  /** "Happy Birthday" and the name, piped in icing on the cake top, seen at the cake's angle. */
  function icing(shape: Shape): Tints {
    const P = PLATES[shape];
    const W = 1100;
    const k = P.cake.ry / P.cake.rx;
    const H = Math.round(W * k);
    const lines: { text: string; v: number; px: number }[] = name
      ? [
          { text: "Happy Birthday", v: 0.17, px: 118 },
          { text: name, v: 0.56, px: 168 },
        ]
      : [{ text: "Happy Birthday", v: 0.38, px: 150 }];
    const measure = offscreen(8, 8).ctx;
    for (const line of lines) {
      const max = 2 * Math.sqrt(1 - line.v * line.v) * (W / 2) * 0.8;
      measure.font = `${line.px}px ${FONT}`;
      while (line.px > 40 && measure.measureText(line.text).width > max) {
        line.px -= 4;
        measure.font = `${line.px}px ${FONT}`;
      }
    }
    const write = (c: CanvasRenderingContext2D, color: string, dx: number, dy: number) => {
      c.setTransform(1, 0, 0, k, 0, 0);
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.lineJoin = "round";
      c.lineCap = "round";
      c.fillStyle = color;
      c.strokeStyle = color;
      for (const line of lines) {
        c.font = `${line.px}px ${FONT}`;
        c.lineWidth = line.px * 0.085;
        const x = W / 2 + dx * line.px;
        const y = W / 2 + line.v * (W / 2) + dy * line.px;
        c.strokeText(line.text, x, y);
        c.fillText(line.text, x, y);
      }
      c.setTransform(1, 0, 0, 1, 0, 0);
    };
    const layer = () => offscreen(W, H).ctx;
    // The piped body, its lit upper edge and its shaded lower edge.
    const body = layer();
    write(body, "#fbf1df", 0, 0);
    const hi = layer();
    write(hi, "#ffffff", 0, 0);
    hi.globalCompositeOperation = "destination-out";
    write(hi, "#000", 0.022, 0.03);
    const lo = layer();
    write(lo, "#7a5642", 0, 0);
    lo.globalCompositeOperation = "destination-out";
    write(lo, "#000", -0.02, -0.03);
    const out = layer();
    write(out, "rgba(70,44,32,0.34)", 0.006, 0.055);
    out.drawImage(body.canvas, 0, 0);
    out.globalAlpha = 0.5;
    out.drawImage(lo.canvas, 0, 0);
    out.globalAlpha = 0.75;
    out.drawImage(hi.canvas, 0, 0);
    out.globalAlpha = 1;
    return tints(out.canvas, "#8e99c2", "#ffd6a6");
  }

  /** "Happy Birthday" and the name in smoke: hazy, wispy, uneven, revealed as if written. */
  function buildSmokeName() {
    const { w, h } = stage;
    const texts = name ? ["Happy Birthday", name] : ["Happy Birthday"];
    const text = texts.join(" ");
    let wickTop = Infinity;
    for (const c of candles) wickTop = Math.min(wickTop, c.wy - L.fH * 1.2);
    const topLimit = Math.max(h * 0.04, 8);
    const avail = Math.max(40, wickTop - topLimit);
    const maxW = Math.min(w * 0.88, L.cake.rx * 2.7);
    const res = Math.min(2, stage.dpr);
    const m = offscreen(8, 8).ctx;
    // The greeting a little smaller than the name, which is the point.
    const two = texts.length === 2;
    const base = clamp(avail * (two ? 0.36 : 0.5), 22, 150);
    const sizes = texts.map((t, i) => {
      let px = two && i === 0 ? base * 0.78 : base;
      m.font = `${px}px ${FONT}`;
      while (px > 18 && m.measureText(t).width > maxW) {
        px -= 2;
        m.font = `${px}px ${FONT}`;
      }
      return { t, px, width: m.measureText(t).width };
    });
    const px = Math.max(...sizes.map((z) => z.px));
    const tw = Math.ceil(Math.max(...sizes.map((z) => z.width)) + px * 1.2);
    const pad = px * 0.4;
    const bands = sizes.map((z) => z.px * 1.3);
    const th = Math.ceil(pad * 2 + bands.reduce((a, b) => a + b, 0));
    const { canvas, ctx: c } = offscreen(tw, th, res);
    c.textAlign = "center";
    c.textBaseline = "middle";
    const X = tw / 2;
    let yAt = pad;
    const rows = sizes.map((z, i) => {
      const y0 = yAt;
      yAt += bands[i];
      return { ...z, y0, y1: yAt, cy: (y0 + yAt) / 2 };
    });
    for (const r of rows) {
      c.font = `${r.px}px ${FONT}`;
      // Haze.
      c.shadowColor = "rgba(196,204,222,0.6)";
      c.shadowBlur = r.px * 0.35 * res;
      c.fillStyle = "rgba(196,204,222,0.16)";
      c.fillText(r.t, X, r.cy);
      // Body.
      c.shadowColor = "rgba(226,231,240,0.8)";
      c.shadowBlur = r.px * 0.09 * res;
      c.lineWidth = r.px * 0.045;
      c.strokeStyle = "rgba(222,227,236,0.45)";
      c.strokeText(r.t, X, r.cy);
      c.fillStyle = "rgba(228,232,241,0.62)";
      c.fillText(r.t, X, r.cy);
    }
    c.shadowBlur = 0;
    c.shadowColor = "transparent";
    // Where the strokes are, per line: the pen's path, and roots for wisps.
    const step = 3;
    const roots: { x: number; y: number }[] = [];
    let data: Uint8ClampedArray | null = null;
    try {
      data = c.getImageData(0, 0, canvas.width, canvas.height).data;
    } catch {
      /* Fall back to a straight pen. */
    }
    const cw = canvas.width;
    const lines: SmokeLine[] = rows.map((r) => {
      const cols = new Float32Array(Math.ceil(tw / step)).fill(-1);
      let x0 = tw;
      let x1 = 0;
      if (data) {
        for (let i = 0; i < cols.length; i++) {
          const x = i * step;
          let sum = 0;
          let n = 0;
          for (let y = Math.floor(r.y0); y < r.y1; y += step) {
            const a = data[(Math.floor(y * res) * cw + Math.floor(x * res)) * 4 + 3];
            if (a > 90) {
              sum += y;
              n++;
              if (roots.length < 600 && (x + y) % 2 === 0) roots.push({ x, y });
            }
          }
          if (n) {
            cols[i] = sum / n;
            x0 = Math.min(x0, x);
            x1 = Math.max(x1, x);
          }
        }
      }
      if (x1 <= x0) {
        x0 = X - r.width / 2;
        x1 = X + r.width / 2;
      }
      return { y0: r.y0, y1: r.y1, px: r.px, cols, x0, x1 };
    });
    const travel = lines.reduce((a, l) => a + (l.x1 - l.x0), 0);
    // Keep the pen's speed: the second line adds time, not haste.
    WRITE_DUR = (still ? 1.4 : 2.6) * (two ? 1.65 : 1);
    // Wisps curling off the letters.
    c.lineCap = "round";
    const wr = mulberry32(hashString(text));
    for (let i = 0; i < Math.min(110, roots.length); i++) {
      const p = roots[Math.floor(wr() * roots.length)];
      const len = px * (0.25 + wr() * 0.5);
      const sway = (wr() - 0.5) * px * 0.5;
      c.globalAlpha = 0.08 + wr() * 0.14;
      c.strokeStyle = "#dfe4ee";
      c.lineWidth = 0.6 + wr() * 1.1;
      c.beginPath();
      c.moveTo(p.x, p.y);
      c.bezierCurveTo(p.x + sway, p.y - len * 0.35, p.x - sway * 0.8, p.y - len * 0.7, p.x + sway * 0.5, p.y - len);
      c.stroke();
    }
    // Thin it unevenly, like smoke.
    c.globalCompositeOperation = "destination-out";
    const hole = glow("#000000", 0.2);
    for (let i = 0; i < 46 * rows.length; i++) {
      const r = rows[Math.floor(wr() * rows.length)];
      stamp(c, hole, wr() * tw, r.cy + (wr() - 0.5) * r.px, r.px * (0.3 + wr() * 0.5), 0.22);
    }
    c.globalCompositeOperation = "source-over";
    c.globalAlpha = 1;
    const cy = topLimit + avail * 0.5;
    smokeName = {
      canvas,
      w: tw,
      h: th,
      res,
      px,
      pcx: (L.cake.x - L.left) / L.scale,
      pcy: (cy - L.top) / L.scale,
      scale: L.scale,
      lines,
      travel,
    };
  }

  /** Where the pen is after `prog` of the writing: which line, and how far along it. */
  function penAt(prog: number) {
    const lines = smokeName!.lines;
    let d = prog * smokeName!.travel;
    for (let i = 0; i < lines.length; i++) {
      const seg = lines[i].x1 - lines[i].x0;
      if (d <= seg) return { li: i, front: lines[i].x0 + d };
      d -= seg;
    }
    const last = lines.length - 1;
    return { li: last, front: lines[last].x1 };
  }

  // Hand ------------------------------------------------------------------
  function moveHand(to: { x: number; y: number }, dur: number, then: (() => void) | null) {
    hand.mode = "auto";
    hand.t = 0;
    hand.from = { x: hand.x, y: hand.y };
    hand.to = to;
    hand.dur = dur;
    hand.then = then;
  }

  const canSteer = () => hand.mode === "rest" || hand.mode === "follow" || hand.mode === "hold" || hand.mode === "arrive";

  /** Where the match flame sits: on the head, creeping down the stick as it burns. */
  function matchRoot() {
    const along = hand.burn * HAND.stick * 0.85 * L.hs;
    const c = Math.cos(hand.rot);
    const s = Math.sin(hand.rot);
    const lx = HAND.dirX * along;
    const ly = HAND.dirY * along;
    return { x: hand.x + lx * c - ly * s, y: hand.y + lx * s + ly * c - L.fH * 0.05 };
  }
  function flamePoint() {
    const r = matchRoot();
    return { x: r.x, y: r.y - L.fH * 0.35 };
  }

  function spark(x: number, y: number, n: number, power: number) {
    for (let i = 0; i < n; i++) {
      const s = sparks[sparkNext++ % sparks.length];
      const a = -Math.PI / 2 + (random() - 0.5) * 2.4;
      const v = (60 + random() * 160) * power;
      s.x = x;
      s.y = y;
      s.vx = Math.cos(a) * v;
      s.vy = Math.sin(a) * v;
      s.age = 0;
      s.life = 0.25 + random() * 0.35;
    }
  }

  function strikeMatch() {
    if (hand.lit || beat !== "strike") return;
    io.sound.strike();
    hand.lit = true;
    hand.litT = 0;
    hand.burn = 0;
    hand.flare = 1;
    hand.charred = 1;
    stroke = null;
    const r = matchRoot();
    spark(r.x, r.y, 14, 1);
    beat = "light";
    age = 0;
    lowWarned = false;
    setHint("Light every candle");
  }

  function autoStrike() {
    if (hand.lit || beat !== "strike" || !(canSteer() || hand.mode === "auto")) return;
    const S = L.striker;
    const a = { x: lerp(S.ax, S.bx, 0.06), y: lerp(S.ay, S.by, 0.06) };
    const b = { x: lerp(S.ax, S.bx, 0.94), y: lerp(S.ay, S.by, 0.94) };
    moveHand(a, 0.4, () => moveHand(b, 0.2, () => {
      strikeMatch();
      hand.mode = "hold";
      hand.tx = hand.x;
      hand.ty = hand.y - L.fH * 0.8;
    }));
  }

  function autoLight(c: Candle) {
    if (!hand.lit || c.lit || !(canSteer() || hand.mode === "auto")) return;
    moveHand({ x: c.wx + L.fH * 0.12, y: c.wy + L.fH * 0.3 }, 0.5, () => {
      hand.mode = "hold";
      hand.tx = hand.x;
      hand.ty = hand.y;
    });
  }

  function matchOut(fresh: boolean) {
    if (!hand.lit) return;
    hand.lit = false;
    const r = matchRoot();
    matchSmoke.strength = 0.8;
    matchSmoke.floor = 0;
    matchSmoke.x = r.x;
    matchSmoke.y = r.y;
    if (fresh) {
      hand.mode = "fresh";
      hand.t = 0;
      hand.from = { x: hand.x, y: hand.y };
      beat = "strike";
      age = 0;
      stroke = null;
      setHint("The match went out. Strike another");
    }
  }

  // Strike detection -----------------------------------------------------
  function strikeCheck(x: number, y: number) {
    if (beat !== "strike" || hand.lit) return;
    const S = L.striker;
    const dx = S.bx - S.ax;
    const dy = S.by - S.ay;
    const len2 = dx * dx + dy * dy;
    const t = ((x - S.ax) * dx + (y - S.ay) * dy) / len2;
    const d = Math.abs((x - S.ax) * dy - (y - S.ay) * dx) / Math.sqrt(len2);
    if (d < S.band && t > -0.08 && t < 1.08) {
      if (!stroke) stroke = { tMin: t, tMax: t, started: time };
      stroke.tMin = Math.min(stroke.tMin, t);
      stroke.tMax = Math.max(stroke.tMax, t);
      const cover = stroke.tMax - stroke.tMin;
      const dur = time - stroke.started;
      if (cover >= 0.42 && cover / Math.max(dur, 0.05) > 0.9) strikeMatch();
    } else endStroke();
  }

  function endStroke() {
    if (stroke && stroke.tMax - stroke.tMin > 0.1 && !hand.lit) {
      io.sound.scrape();
      const S = L.striker;
      const t = (stroke.tMin + stroke.tMax) / 2;
      spark(lerp(S.ax, S.bx, t), lerp(S.ay, S.by, t), 4, 0.5);
      if (!tipGiven) setHint("Faster, along the whole strip");
    }
    stroke = null;
  }

  // Beats -----------------------------------------------------------------
  function toWish() {
    beat = "wish";
    age = 0;
    setHint("Close your eyes. Make a wish…");
    hand.mode = "leave";
    hand.t = 0;
    hand.from = { x: hand.x, y: hand.y };
  }

  function startBlow() {
    if (!asked) {
      asked = true;
      void breath.listen();
    }
    breath.press(true);
    blowHeld = true;
  }

  function blowOutAll() {
    beat = "smoke";
    age = 0;
    const order = candles.map((_, i) => i).sort(() => random() - 0.5);
    order.forEach((ci, k) => (candles[ci].outAt = k * 0.07 + random() * 0.03));
    io.sound.blowOut();
    io.sound.stopMusic(0.8);
    io.sound.duckMusic(1);
    ducked = false;
    breath.press(false);
    breath.stop();
    blowHeld = false;
    keyHold = 0;
    setHint("");
  }

  function lightsOn() {
    beat = "lit";
    age = 0;
    litStart = time;
    io.sound.click();
    io.sound.playMusic("wish-reveal", { crossfade: 0 });
    setHint("");
    if (!still) confettiNext = 0;
  }

  // Simulation ------------------------------------------------------------
  function updateHand(dt: number) {
    const { w, h } = stage;
    const px = hand.x;
    const py = hand.y;
    hand.t += dt;
    const off = { x: L.rest.x + w * 0.3, y: h + L.hs * 900 };
    switch (hand.mode) {
      case "arrive": {
        const k = easeOutCubic((hand.t - 0.6) / 1.3);
        hand.x = lerp(off.x, L.rest.x, k);
        hand.y = lerp(off.y, L.rest.y, k);
        if (hand.t > 1.9) hand.mode = "rest";
        break;
      }
      case "rest":
      case "follow":
      case "hold": {
        if (hand.mode === "rest") {
          hand.tx = L.rest.x + Math.sin(time * 0.9) * 3;
          hand.ty = L.rest.y + Math.sin(time * 1.3) * 4;
        }
        const k = Math.min(1, dt * 18);
        hand.x += (hand.tx - hand.x) * k;
        hand.y += (hand.ty - hand.y) * k;
        break;
      }
      case "auto": {
        const k = easeInOut(hand.t / hand.dur);
        hand.x = lerp(hand.from.x, hand.to.x, k);
        hand.y = lerp(hand.from.y, hand.to.y, k);
        if (hand.t >= hand.dur) {
          const then = hand.then;
          hand.then = null;
          hand.mode = "hold";
          hand.tx = hand.x;
          hand.ty = hand.y;
          holdFrom = { x: pointer.x, y: pointer.y };
          then?.();
        }
        break;
      }
      case "leave": {
        // Shaken out, then away.
        const t = hand.t;
        if (t < 0.55) {
          hand.x = hand.from.x + Math.sin(t * Math.PI * 2 * 7) * 16 * (1 - t / 0.55);
          hand.y = hand.from.y + Math.sin(t * Math.PI * 2 * 3.5) * 4;
          if (t > 0.22) matchOut(false);
        } else {
          const k = clamp((t - 0.55) / 0.9);
          hand.x = lerp(hand.from.x, off.x, k * k);
          hand.y = lerp(hand.from.y, off.y, k * k);
          if (k >= 1) hand.mode = "gone";
        }
        break;
      }
      case "fresh": {
        // Down out of frame for a new match, then back.
        const k = clamp(hand.t / 0.6);
        hand.x = lerp(hand.from.x, off.x, k * k);
        hand.y = lerp(hand.from.y, off.y, k * k);
        if (k >= 1) {
          hand.burn = 0;
          hand.charred = 0;
          hand.mode = "arrive";
          hand.t = 0.45;
        }
        break;
      }
      case "gone":
        break;
    }
    if (dt > 0 && px > -9000) {
      hand.vx = lerp(hand.vx, (hand.x - px) / dt, 0.25);
      hand.vy = lerp(hand.vy, (hand.y - py) / dt, 0.25);
    }
    hand.rot = lerp(hand.rot, clamp(hand.vx * 0.00022, -0.12, 0.12), Math.min(1, dt * 6));
    if (hand.lit) {
      hand.litT += dt;
      if (beat === "light") hand.burn = Math.min(1, hand.burn + dt / MATCH_LIFE);
    }
    hand.flare = Math.max(0, hand.flare - dt * 2.2);
    if (hand.lit && hand.burn >= 1) matchOut(true);
    if (!hand.lit && matchSmoke.strength > 0) {
      const r = matchRoot();
      matchSmoke.x = r.x;
      matchSmoke.y = r.y;
    }
  }

  function updateLight(dt: number) {
    if (!hand.lit) return;
    const fp = flamePoint();
    const reach = Math.max(22, L.fH * 0.75);
    for (const c of candles) {
      if (c.lit) continue;
      const d = Math.hypot(fp.x - c.wx, fp.y - c.wy);
      c.dwell = d < reach ? c.dwell + dt / CATCH : Math.max(0, c.dwell - dt * 2);
      if (c.dwell >= 1) {
        c.lit = true;
        c.litT = 0;
        c.dwell = 0;
        io.sound.catchFlame();
        const count = candles.filter((x) => x.lit).length;
        if (count === 1) io.sound.playMusic("wish-bed", { fadeIn: 2 });
        if (count === candles.length) {
          toWish();
          return;
        }
      }
    }
    if (!lowWarned && hand.burn > 0.78) {
      lowWarned = true;
      setHint("Quick, the match is burning down");
    }
  }

  function updateBlow(dt: number) {
    const lvl = breath.level;
    if (keyHold > 0) {
      keyHold -= dt;
      if (keyHold <= 0) {
        breath.press(false);
        blowHeld = false;
      }
    }
    if (blowHeld) holdT += dt;
    else holdT = Math.max(0, holdT - dt * 0.5);
    // The mic counts whether or not a finger is still on the screen: most
    // people tap and blow in the same moment.
    if (breath.micLevel > BLOW.level) micAcc += dt;
    else micAcc = Math.max(0, micAcc - dt * 0.25);
    if (lvl > 0.08 && !ducked) {
      io.sound.duckMusic(0.3);
      ducked = true;
      quietT = 0;
    }
    if (ducked) {
      quietT = lvl < 0.03 ? quietT + dt : 0;
      if (quietT > 1.2) {
        io.sound.duckMusic(1);
        ducked = false;
      }
    }
    const mic = breath.mic;
    setHint(
      mic === "asking"
        ? "Allow the mic, then blow — or press and hold"
        : mic === "listening"
          ? "Blow into your mic 🎤 — or press and hold"
          : mic === "denied" || mic === "unavailable"
            ? "Press and hold to blow"
            : "Tap, then blow into your mic 🎤 — or press and hold",
    );
    if (holdT >= BLOW.hold || micAcc >= BLOW.mic) blowOutAll();
  }

  function blowProgress() {
    return beat === "blow" ? clamp(Math.max(holdT / BLOW.hold, micAcc / BLOW.mic)) : 0;
  }

  function updateSmoke() {
    for (let i = 0; i < candles.length; i++) {
      const c = candles[i];
      if (c.outAt >= 0 && age >= c.outAt && c.lit) {
        c.lit = false;
        c.outT = 0;
        c.ember = 1;
        const r = ribbons[i];
        r.strength = 1;
        r.floor = 0.24;
      }
    }
    if (!smokeName && age >= WRITE_START - 0.3) buildSmokeName();
    const prog = clamp((age - WRITE_START) / WRITE_DUR);
    pen = null;
    if (smokeName && age >= WRITE_START && prog < 1) {
      const g = nameGeometry();
      const { li, front } = penAt(prog);
      const line = smokeName.lines[li];
      const ci = Math.min(line.cols.length - 1, Math.max(0, Math.round(front / 3)));
      const cy = line.cols[ci] >= 0 ? line.cols[ci] : (line.y0 + line.y1) / 2;
      pen = {
        x: g.x + front * g.k,
        y: g.y + (cy + Math.sin(prog * 55) * line.px * 0.2) * g.k,
      };
    }
    if (age >= WRITE_START + WRITE_DUR + 1.0) lightsOn();
  }

  function nameGeometry() {
    const s = smokeName!;
    const k = L.scale / s.scale;
    const cx = L.left + s.pcx * L.scale;
    const cy = L.top + s.pcy * L.scale;
    return { x: cx - (s.w * k) / 2, y: cy - (s.h * k) / 2, k };
  }

  function pushPoint(r: Ribbon, rise: number) {
    const p = r.pts[r.head];
    r.head = (r.head + 1) % RIB;
    r.count = Math.min(RIB, r.count + 1);
    p.x = r.x + (random() - 0.5) * 0.6;
    p.y = r.y;
    p.vx = 0;
    p.vy = -rise * (0.6 + 0.4 * r.strength);
    p.age = 0;
    p.life = (still ? 1.6 : 2.4) + 1.2 * r.strength;
    p.a = r.strength;
  }

  function updateRibbon(r: Ribbon, dt: number, fade: number) {
    const u = L.cake.rx;
    const rise = u * 0.22;
    if (r.strength > 0.01) {
      r.emit += dt;
      while (r.emit > 1 / 30) {
        r.emit -= 1 / 30;
        pushPoint(r, rise);
      }
      // Strong while the name is written, then down to a wisp.
      const writing = pen !== null;
      if (!writing) r.strength = Math.max(r.floor, r.strength - dt * fade);
    }
    for (let k = 0; k < r.count; k++) {
      const p = r.pts[(r.head - 1 - k + RIB * 2) % RIB];
      if (p.age > p.life) continue;
      p.age += dt;
      const turb = Math.min(1, p.age / 1.1);
      p.vx += (Math.sin(p.y * (9 / u) + time * 1.7 + r.phase) * 0.55 + Math.sin(p.y * (3 / u) - time * 0.6 + r.phase * 2) * 0.3) * u * 0.9 * turb * dt;
      p.vy += (-rise - p.vy) * dt * 1.4;
      p.vx *= Math.pow(0.985, dt * 60);
      if (pen && p.age > 0.25) {
        const dx = pen.x - p.x;
        const dy = pen.y - p.y;
        const d = Math.hypot(dx, dy) || 1;
        const sp = Math.max(u * 0.9, d * 2.2);
        const steer = Math.min(1, dt * 2.6 * Math.min(1, (p.age - 0.25) * 2));
        p.vx += ((dx / d) * sp - p.vx) * steer;
        p.vy += ((dy / d) * sp - p.vy) * steer;
        if (d < 10) p.life = Math.min(p.life, p.age + 0.2);
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    while (r.count > 0) {
      const oldest = r.pts[(r.head - r.count + RIB * 2) % RIB];
      if (oldest.age <= oldest.life) break;
      r.count--;
    }
  }

  function updateParticles(dt: number) {
    // Smoke puffs where the name is being written.
    if (pen) {
      const n = still ? 0 : 2;
      for (let i = 0; i < n; i++) {
        const p = puffs[puffNext++ % puffs.length];
        const s = smokeName!.px;
        p.x = pen.x + (random() - 0.5) * s * 0.3;
        p.y = pen.y + (random() - 0.5) * s * 0.3;
        p.vx = (random() - 0.5) * 14;
        p.vy = -6 - random() * 12;
        p.age = 0;
        p.life = 0.8 + random() * 0.9;
        p.d = s * (0.25 + random() * 0.3);
      }
    }
    for (const p of puffs) {
      if (p.age >= p.life) continue;
      p.age += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.d += dt * 10;
    }
    for (const s of sparks) {
      if (s.age >= s.life) continue;
      s.age += dt;
      s.vy += 380 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
    }
    // Confetti, gently, once the lights are on.
    if (beat === "lit" && !still && confettiNext < confetti.length && age > 0.15) {
      const want = Math.floor(clamp((age - 0.15) / 3) * confetti.length);
      while (confettiNext < want) {
        const c = confetti[confettiNext++];
        c.on = true;
        c.x = random() * stage.w;
        c.y = -20 - random() * 60;
        c.vx = (random() - 0.5) * 20;
        c.vy = 30 + random() * 35;
        c.rot = random() * Math.PI;
        c.vr = (random() - 0.5) * 3;
        c.flip = random() * Math.PI * 2;
        c.vf = 3 + random() * 5;
        c.w = 4 + random() * 4;
        c.h = 7 + random() * 6;
        c.color = CONFETTI[Math.floor(random() * CONFETTI.length)];
      }
    }
    for (const c of confetti) {
      if (!c.on) continue;
      c.flip += c.vf * dt;
      c.rot += c.vr * dt;
      c.x += (c.vx + Math.sin(c.flip * 0.5) * 18) * dt;
      c.y += c.vy * (0.75 + 0.25 * Math.abs(Math.cos(c.flip))) * dt;
      if (c.y > stage.h + 20) c.on = false;
    }
  }

  // Drawing ---------------------------------------------------------------
  function drawPlate(img: HTMLImageElement, alpha: number, fallback: [string, string]) {
    if (alpha <= 0.001) return;
    const { w, h } = stage;
    ctx.globalAlpha = alpha;
    if (ready(img)) {
      ctx.drawImage(img, L.left, L.top, L.P.iw * L.scale, L.P.ih * L.scale);
    } else {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, fallback[0]);
      g.addColorStop(1, fallback[1]);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      // The cake, so it still reads.
      ctx.fillStyle = fallback === DARK_FALLBACK ? "#6c7697" : "#fff3de";
      ctx.beginPath();
      ctx.ellipse(L.cake.x, L.cake.y, L.cake.rx, L.cake.ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  /** Night, warmed by candlelight, then room light: three tints of one sprite. */
  function drawTinted(
    t: Tints | null | undefined,
    x: number,
    y: number,
    w: number,
    h: number,
    warmA: number,
  ) {
    if (!t) return false;
    if (litK < 1) ctx.drawImage(t.night, x, y, w, h);
    if (warmA > 0.01 && litK < 1) {
      ctx.globalAlpha = Math.min(1, warmA) * (1 - litK);
      ctx.drawImage(t.warm, x, y, w, h);
    }
    if (litK > 0) {
      ctx.globalAlpha = litK;
      ctx.drawImage(t.base, x, y, w, h);
    }
    ctx.globalAlpha = 1;
    return true;
  }

  function drawIcing() {
    const t = icings[L.shape]?.t;
    const { cake } = L;
    drawTinted(t, cake.x - cake.rx, cake.y - cake.ry, cake.rx * 2, cake.ry * 2, warmNow * 1.3);
  }

  function drawCandles() {
    const shadow = glow("#000000", 0.3);
    for (const c of drawOrder) {
      const s = c.s;
      // Contact shadow on the frosting.
      ctx.save();
      ctx.translate(c.bx + s * 10, c.by);
      ctx.scale(1, 0.3);
      stamp(ctx, shadow, 0, 0, s * (c.cell === CANDLE.plain ? 150 : 300), 0.4);
      ctx.restore();
      const x = c.bx - CANDLE.wickX * s;
      const y = c.by - CANDLE.baseY * s;
      const own = c.lit ? 0.35 : 0;
      if (!drawTinted(candleTints.get(c.cell), x, y, CANDLE.cw * s, CANDLE.ch * s, warmNow * 1.4 + own)) {
        // Until the sheet arrives: a plain wax stick.
        const bw = (c.cell === CANDLE.plain ? 45 : 110) * s;
        ctx.fillStyle = litK > 0.5 ? "#f6c6d0" : "#7d86a8";
        ctx.fillRect(c.bx - bw / 2, c.wy + 14 * s, bw, c.by - c.wy - 14 * s);
        ctx.strokeStyle = "#222";
        ctx.lineWidth = Math.max(1, 5 * s);
        ctx.beginPath();
        ctx.moveTo(c.wx, c.wy);
        ctx.lineTo(c.wx, c.wy + 16 * s);
        ctx.stroke();
      }
    }
  }

  function drawBox() {
    const { box } = L;
    const h = (box.w * BOX.h) / BOX.w;
    const x = box.x - box.w / 2;
    const y = box.y - h / 2;
    // A soft contact shadow.
    ctx.save();
    ctx.translate(box.x + box.w * 0.02, box.y + h * 0.22);
    ctx.scale(1, 0.32);
    stamp(ctx, glow("#000000", 0.3), 0, 0, box.w * 1.15, 0.45);
    ctx.restore();
    const near = hand.lit ? 0.35 : 0;
    if (!drawTinted(boxTints, x, y, box.w, h, warmNow * 0.6 + near)) {
      ctx.fillStyle = "#6f6a6a";
      ctx.fillRect(x + box.w * 0.08, y + h * 0.2, box.w * 0.84, h * 0.55);
      ctx.strokeStyle = "#4a2a22";
      ctx.lineWidth = L.striker.band * 0.7;
      ctx.beginPath();
      ctx.moveTo(L.striker.ax, L.striker.ay);
      ctx.lineTo(L.striker.bx, L.striker.by);
      ctx.stroke();
    }
    // Before the first strike, a faint sheen on the strip says "here".
    if (beat === "strike" && litK === 0 && hand.mode !== "fresh") {
      const p = (time * 0.45) % 1;
      const S = L.striker;
      ctx.globalCompositeOperation = "lighter";
      stamp(ctx, glow("#ffd9a0", 0.2), lerp(S.ax, S.bx, p), lerp(S.ay, S.by, p), S.band * 1.6, 0.1 * Math.sin(Math.PI * p));
      ctx.globalCompositeOperation = "source-over";
    }
  }

  function drawEnvelope() {
    if (litK <= 0) return;
    const { w, h } = stage;
    const e = L.P.envelope;
    const ew = e.w * L.scale;
    const eh = (ew * ENVELOPE.h) / ENVELOPE.w;
    const squash = 0.92;
    const bx = clamp(L.left + e.x * L.scale, ew * 0.55, w - ew * 0.55);
    const by = Math.min(L.top + e.y * L.scale, h - 4);
    ctx.save();
    ctx.globalAlpha = litK;
    // Its shadow on the table.
    ctx.save();
    ctx.translate(bx + ew * 0.05, by - eh * 0.02);
    ctx.scale(1, 0.16);
    stamp(ctx, glow("#3b2114", 0.3), 0, 0, ew * 1.2, 0.5 * litK);
    ctx.restore();
    ctx.globalAlpha = litK;
    ctx.translate(bx, by);
    ctx.rotate(0.09);
    ctx.scale(1, squash);
    const top = -(ENVELOPE.bottom / ENVELOPE.h) * eh;
    if (ready(envelopeImg)) ctx.drawImage(envelopeImg, -ew / 2, top, ew, eh);
    else {
      ctx.fillStyle = "#fff3de";
      ctx.fillRect(-ew * 0.45, top + eh * 0.08, ew * 0.9, eh * 0.84);
    }
    ctx.restore();
  }

  /** One flame, rooted at (x, y): bent by `lean` (fraction of its height at the tip). */
  function drawFlame(x: number, y: number, fh: number, fw: number, lean: number, wob: number, ph: number, a: number) {
    if (a <= 0.01 || fh < 0.6) return;
    const ky = fh / TEX.height;
    const kx = fw / (TEX.half * 2);
    const N = 10;
    const sh = TEX.h / N;
    ctx.globalAlpha = Math.min(1, a);
    for (let i = 0; i < N; i++) {
      const sy = i * sh;
      const hgt = Math.min(sh + 1, TEX.h - sy);
      const yn = clamp((TEX.base - (sy + sh / 2)) / TEX.height);
      const off = (lean * yn * yn + wob * Math.sin(time * 9 + ph + yn * 4) * yn * yn * 0.12) * fh;
      ctx.drawImage(
        flameTex,
        0,
        sy * TEX.res,
        TEX.w * TEX.res,
        hgt * TEX.res,
        x - (TEX.w / 2) * kx + off,
        y - (TEX.base - sy) * ky,
        TEX.w * kx,
        hgt * ky,
      );
    }
    ctx.globalAlpha = 1;
  }

  function flameHalo(x: number, y: number, fh: number, a: number) {
    ctx.globalCompositeOperation = "lighter";
    stamp(ctx, glow(WARM, 0.12), x, y - fh * 0.45, fh * 4.6, 0.4 * a);
    stamp(ctx, glow("#fff0c8", 0.3), x, y - fh * 0.4, fh * 1.3, 0.5 * a);
    ctx.globalCompositeOperation = "source-over";
  }

  function drawCandleFlames() {
    const lvl = beat === "blow" ? breath.level : 0;
    const gutter = 1 - 0.3 * blowProgress();
    let sx = 0;
    let sy = 0;
    let n = 0;
    for (const c of drawOrder) {
      const fH = L.fH * c.depth;
      let amt = 0;
      if (c.lit) amt = easeOutCubic(c.litT / 0.35) * (1 + 0.25 * Math.exp(-c.litT * 6) * Math.sin(c.litT * 25));
      else if (c.outT < 0.15 && c.outAt >= 0) amt = 1 - c.outT / 0.15;
      // A wick about to catch, glowing.
      if (!c.lit && c.dwell > 0) {
        ctx.globalCompositeOperation = "lighter";
        stamp(ctx, glow("#ff7a2a", 0.3), c.wx, c.wy, fH * (0.3 + c.dwell * 0.5), 0.3 + c.dwell * 0.7);
        ctx.globalCompositeOperation = "source-over";
        if (c.dwell > 0.5) drawFlame(c.wx, c.wy + fH * 0.06, fH * (c.dwell - 0.5) * 0.9, fH * 0.22, 0, 1, c.ph, 0.9);
      }
      if (c.ember > 0) {
        ctx.globalCompositeOperation = "lighter";
        stamp(ctx, glow("#ff5a1a", 0.35), c.wx, c.wy + fH * 0.05, fH * 0.25, c.ember * (0.7 + 0.3 * Math.sin(time * 20 + c.ph)));
        ctx.globalCompositeOperation = "source-over";
      }
      if (amt <= 0.01) continue;
      const n1 = flick(time, c.ph);
      const n2 = flick(time * 0.7, c.ph + 2);
      const n3 = flick(time * 1.9, c.ph + 5);
      const hard = 1 + 3 * lvl;
      const fh = fH * amt * gutter * (1 + 0.06 * n1 * hard + 0.55 * lvl * (0.8 + 0.3 * n2));
      const fw = fH * 0.38 * amt * (1 - 0.3 * lvl + 0.04 * n2);
      const lean = 0.05 * n2 + lvl * 0.4 * n3;
      const x = c.wx;
      const y = c.wy + fH * 0.08 - lvl * fH * 0.12;
      flameHalo(x + lean * fh * 0.4, y, fh, amt * (0.92 + 0.08 * n1));
      drawFlame(x, y, fh, fw, lean, 1 + 2 * lvl, c.ph, amt);
      sx += x;
      sy += y - fh * 0.5;
      n++;
    }
    // All the flames together: one warm pool of light.
    if (n > 0) {
      const frac = n / candles.length;
      ctx.globalCompositeOperation = "lighter";
      stamp(ctx, glow(WARM, 0.08), sx / n, sy / n, L.cake.rx * (2.4 + 1.6 * frac), 0.26 * frac * (0.93 + 0.07 * flick(time, 1)));
      ctx.globalCompositeOperation = "source-over";
    }
  }

  function drawRibbon(r: Ribbon, alphaMul: number, rgb: string) {
    if (r.count < 2) return;
    const unit = Math.max(1, L.cake.rx / 160);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    const n = r.count;
    const at = (k: number) => r.pts[(r.head - 1 - k + RIB * 2) % RIB];
    for (let b = 0; b < 4; b++) {
      const i0 = Math.floor((b * (n - 1)) / 4);
      const i1 = Math.floor(((b + 1) * (n - 1)) / 4);
      if (i1 <= i0) continue;
      const mid = at((i0 + i1) >> 1);
      const f = clamp(mid.age / mid.life);
      const a = mid.a * Math.pow(1 - f, 1.2) * 0.55 * alphaMul;
      if (a < 0.01) continue;
      ctx.beginPath();
      const p0 = at(i0);
      ctx.moveTo(p0.x, p0.y);
      for (let k = i0 + 1; k <= i1; k++) {
        const p = at(k);
        ctx.lineTo(p.x, p.y);
      }
      // A soft haze, then the thread.
      ctx.strokeStyle = `rgba(${rgb},${(a * 0.25).toFixed(3)})`;
      ctx.lineWidth = unit * (2.5 + 9 * f);
      ctx.stroke();
      ctx.strokeStyle = `rgba(${rgb},${a.toFixed(3)})`;
      ctx.lineWidth = unit * (0.7 + 2.6 * f);
      ctx.stroke();
    }
  }

  function drawSmokeName() {
    if (!smokeName) return;
    const s = smokeName;
    const g = nameGeometry();
    const prog = clamp((age - WRITE_START) / WRITE_DUR);
    let fade = 1;
    if (beat === "lit") fade = 1 - easeInOut((time - litStart) / 1.6);
    else if (beat !== "smoke") return;
    if (fade <= 0) return;
    const at = beat === "lit" ? null : penAt(prog);
    const sw = 6;
    const after = beat === "lit" ? time - litStart + 1 : Math.max(0, age - WRITE_START - WRITE_DUR);
    const rise = (still ? 0 : after * 4) * g.k;
    const grow = 1 + (beat === "lit" ? 0.05 * (1 - fade) : 0);
    const cx = g.x + (s.w * g.k) / 2;
    s.lines.forEach((line, li) => {
      // Lines already written are whole; the one under the pen is revealed up to it.
      if (at && li > at.li) return;
      const front = !at || li < at.li ? line.x1 + line.px : at.front;
      const edge = line.px * 0.6;
      const amp = line.px * (0.035 + Math.min(0.03, after * 0.01));
      // The first and last bands reach the canvas edges, so no haze is cut off.
      const y0 = li === 0 ? 0 : line.y0;
      const y1 = li === s.lines.length - 1 ? s.h : line.y1;
      for (let sx = 0; sx < s.w; sx += sw) {
        const a = clamp((front - sx) / edge) * fade;
        if (a <= 0.01) continue;
        const dy = still ? 0 : Math.sin(time * 0.8 + sx * 0.02 + li) * amp;
        const dw = Math.min(sw, s.w - sx);
        const x = cx + (g.x + sx * g.k - cx) * grow;
        ctx.globalAlpha = a;
        ctx.drawImage(
          s.canvas,
          sx * s.res,
          y0 * s.res,
          dw * s.res,
          (y1 - y0) * s.res,
          x,
          g.y + (y0 + dy) * g.k - rise,
          dw * g.k * grow + 0.6,
          (y1 - y0) * g.k,
        );
      }
    });
    ctx.globalAlpha = 1;
    const puff = glow("#cfd5e0", 0.05);
    for (const p of puffs) {
      if (p.age >= p.life) continue;
      const k = p.age / p.life;
      stamp(ctx, puff, p.x, p.y, p.d, 0.2 * Math.sin(Math.PI * k) * fade);
    }
  }

  function drawHand() {
    if (hand.mode === "gone" || hand.x < -9000) return;
    const hs = L.hs;
    ctx.save();
    ctx.translate(hand.x, hand.y);
    ctx.rotate(hand.rot);
    const flick1 = flick(time * 1.3, 7);
    const warmA = hand.lit ? 0.62 + 0.08 * flick1 + hand.flare * 0.3 : warmNow * 0.7;
    const dx = -HAND.headX * hs;
    const dy = -HAND.headY * hs;
    if (!drawTinted(handTints, dx, dy, HAND.w * hs, HAND.h * hs, warmA)) {
      // Just the match until the hand arrives.
      ctx.strokeStyle = "#c9a373";
      ctx.lineWidth = 16 * hs;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(HAND.dirX * HAND.stick * hs, HAND.dirY * HAND.stick * hs);
      ctx.stroke();
      ctx.fillStyle = "#7a2a22";
      ctx.beginPath();
      ctx.arc(0, 0, 26 * hs, 0, Math.PI * 2);
      ctx.fill();
    }
    // A burnt head, and the char creeping down the stick.
    if (hand.charred > 0) {
      const ang = Math.atan2(HAND.dirY, HAND.dirX) - Math.PI / 2;
      ctx.fillStyle = "rgba(30,18,14,0.85)";
      ctx.beginPath();
      ctx.ellipse(0, 0, 25 * hs, 34 * hs, ang, 0, Math.PI * 2);
      ctx.fill();
      if (hand.burn > 0.01) {
        const len = hand.burn * HAND.stick * 0.85 * hs;
        ctx.strokeStyle = "#2a1c15";
        ctx.lineCap = "round";
        ctx.lineWidth = 13 * hs;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(HAND.dirX * len, HAND.dirY * len);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function drawMatchFlame() {
    if (!hand.lit || hand.mode === "gone") return;
    const r = matchRoot();
    const base = L.fH * 0.95;
    const grow = easeOutCubic(hand.litT / 0.5);
    const flare = hand.flare;
    const speed = Math.hypot(hand.vx, hand.vy);
    const low = hand.burn > 0.85 ? 1 - (hand.burn - 0.85) / 0.15 * 0.5 : 1;
    const n1 = flick(time, 3.1);
    const n2 = flick(time * 0.8, 9.4);
    const fh = base * (0.35 + 0.65 * grow) * low * (1 + 0.07 * n1 + Math.min(0.45, speed * 0.0005)) * (1 + flare * 1.2);
    const fw = base * 0.4 * (1 + flare * 0.6) * (1 + 0.04 * n2);
    const lean = clamp(-hand.vx * 0.0011, -0.7, 0.7) + 0.05 * n2;
    if (flare > 0) {
      ctx.globalCompositeOperation = "lighter";
      stamp(ctx, glow("#fff4d0", 0.2), r.x, r.y - fh * 0.3, L.fH * 6 * flare, flare);
      stamp(ctx, glow(WARM, 0.1), r.x, r.y - fh * 0.3, L.cake.rx * 2.2 * flare, 0.5 * flare);
      ctx.globalCompositeOperation = "source-over";
    }
    flameHalo(r.x + lean * fh * 0.4, r.y, fh, 0.95 + 0.05 * n1);
    drawFlame(r.x, r.y, fh, fw, lean, 1, 3.1, 1);
  }

  function drawSparks() {
    ctx.globalCompositeOperation = "lighter";
    ctx.strokeStyle = "#ffd27a";
    ctx.lineCap = "round";
    ctx.lineWidth = 1.4;
    for (const s of sparks) {
      if (s.age >= s.life) continue;
      ctx.globalAlpha = 1 - s.age / s.life;
      ctx.beginPath();
      ctx.moveTo(s.x, s.y);
      ctx.lineTo(s.x - s.vx * 0.025, s.y - s.vy * 0.025);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
  }

  function drawConfetti() {
    for (const c of confetti) {
      if (!c.on) continue;
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.rot);
      ctx.scale(Math.cos(c.flip), 1);
      ctx.fillStyle = c.color;
      ctx.globalAlpha = 0.9;
      ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  const DARK_FALLBACK: [string, string] = ["#141826", "#2b3550"];
  const LIT_FALLBACK: [string, string] = ["#f2c98a", "#b07a4f"];

  // Loop ------------------------------------------------------------------
  return {
    down(x, y, e) {
      pointer = { x, y, touch: e.pointerType !== "mouse" };
      downAt = { x, y, t: time, moved: false };
      if (beat === "blow") {
        startBlow();
        return;
      }
      if ((beat === "strike" || beat === "light") && canSteer()) follow(x, y);
    },
    move(x, y, e, pressed) {
      if (downAt && Math.hypot(x - downAt.x, y - downAt.y) > 10) downAt.moved = true;
      if (beat !== "strike" && beat !== "light") return;
      if (!pressed && e.pointerType !== "mouse") return;
      pointer = { x, y, touch: e.pointerType !== "mouse" };
      if (hand.mode === "hold" && holdFrom && Math.hypot(x - holdFrom.x, y - holdFrom.y) < 28) return;
      holdFrom = null;
      if (canSteer()) follow(x, y);
    },
    up() {
      if (beat === "blow") {
        if (keyHold <= 0) {
          breath.press(false);
          blowHeld = false;
        }
        downAt = null;
        return;
      }
      if (downAt && !downAt.moved && time - downAt.t < 0.6) tap(downAt.x, downAt.y);
      endStroke();
      downAt = null;
    },
    key() {
      if (beat === "strike") autoStrike();
      else if (beat === "light") {
        if (!hand.lit) autoStrike();
        else {
          const next = candles.find((c) => !c.lit);
          if (next) autoLight(next);
        }
      } else if (beat === "wish" && age > 0.8) toBlow();
      else if (beat === "blow" && keyHold <= 0) {
        // The keyboard path is a long breath; it doesn't ask for the mic.
        breath.press(true);
        blowHeld = true;
        keyHold = BLOW.hold + 0.3;
      }
    },
    resize() {
      L = layout();
      if (smokeName && Math.abs(L.scale / smokeName.scale - 1) > 0.12 && beat === "smoke") {
        smokeName = null;
        buildSmokeName();
      }
    },
    frame(dt) {
      time += dt;
      age += dt;
      L = layout();
      prepare(L.shape);
      breath.update(dt);

      // Beats.
      if (beat === "strike") {
        if (lastHint === "" && age > 1.6) setHint("Strike the match on the box");
        if (age > 10 && !tipGiven) {
          tipGiven = true;
          setHint("Drag the match head along the brown strip, or tap the box");
        }
      }
      updateHand(dt);
      if (beat === "light") {
        updateLight(dt);
        if (beat === "light" && age > 9 && !tipGiven && candles.every((c) => !c.lit)) {
          tipGiven = true;
          setHint("Hold the flame to a wick, or tap a candle");
        }
      }
      if (beat === "wish" && age > 2.4) toBlow();
      if (beat === "blow") updateBlow(dt);
      if (beat === "smoke") updateSmoke();
      if (beat === "lit") {
        litK = clamp((time - litStart) / 0.25);
        if (!finaleDone && time - litStart > 1.2) {
          finaleDone = true;
          io.finale();
        }
      }
      for (const c of candles) {
        if (c.lit) c.litT += dt;
        else if (c.outAt >= 0) c.outT += dt;
        c.ember = Math.max(0, c.ember - dt / 1.6);
      }
      for (let i = 0; i < candles.length; i++) {
        ribbons[i].x = candles[i].wx;
        ribbons[i].y = candles[i].wy;
        updateRibbon(ribbons[i], dt, 0.12);
      }
      updateRibbon(matchSmoke, dt, 0.6);
      updateParticles(dt);

      // Light.
      const litCount = candles.filter((c) => c.lit).length;
      const target =
        litK > 0 ? 0 : (0.62 * litCount) / candles.length + (hand.lit ? 0.12 : 0) + hand.flare * 0.25;
      warmth += (target - warmth) * Math.min(1, dt * (target > warmth ? 4 : 2.5));
      const flickW = warmth * (0.94 + 0.06 * flick(time * 0.8, 4.2) * (1 + 2 * (beat === "blow" ? breath.level : 0)));
      const dimTarget = beat === "wish" || beat === "blow" || beat === "smoke" ? 1 : 0;
      dim += (dimTarget - dim) * Math.min(1, dt * 1.5);

      // Draw: the room.
      const pl = platesFor(L.shape);
      const { w, h } = stage;
      drawPlate(pl.dark, 1, DARK_FALLBACK);
      const warmL = warmLayers[L.shape];
      if (warmL && flickW > 0.005 && litK < 1) {
        ctx.globalAlpha = Math.min(1, flickW) * (1 - litK);
        ctx.drawImage(warmL, L.left, L.top, L.P.iw * L.scale, L.P.ih * L.scale);
        ctx.globalAlpha = 1;
      }
      drawPlate(pl.lit, litK, LIT_FALLBACK);
      if (litK < 1) {
        const moon = { x: L.left + L.P.moon[0] * L.scale, y: L.top + L.P.moon[1] * L.scale };
        ctx.globalCompositeOperation = "lighter";
        stamp(ctx, glow("#9fb2d6", 0.1), moon.x, moon.y, L.cake.rx * 0.9, (0.22 + 0.04 * Math.sin(time * 0.7)) * (1 - litK));
        ctx.globalCompositeOperation = "source-over";
      }

      // The cake, the candles, the box, the letter.
      warmNow = flickW;
      drawIcing();
      drawCandles();
      // The box is nearer the camera than the envelope.
      drawEnvelope();
      drawBox();

      // Darkness: a vignette, and a hush for the wish.
      if (litK < 1) {
        const a = (1 - litK) * (0.55 + 0.2 * dim);
        const g = ctx.createRadialGradient(L.cake.x, L.cake.y - L.cake.ry, Math.min(w, h) * 0.2, L.cake.x, L.cake.y - L.cake.ry, Math.max(w, h) * 0.85);
        g.addColorStop(0, "rgba(6,8,18,0)");
        g.addColorStop(1, `rgba(6,8,18,${a.toFixed(3)})`);
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
        if (dim > 0.01) {
          ctx.fillStyle = `rgba(6,8,18,${(0.2 * dim * (1 - litK)).toFixed(3)})`;
          ctx.fillRect(0, 0, w, h);
        }
      }

      // Fire, smoke, the hand.
      drawCandleFlames();
      const smokeRgb = litK > 0.5 ? "128,118,112" : "206,211,222";
      for (const r of ribbons) drawRibbon(r, 1, smokeRgb);
      drawRibbon(matchSmoke, 0.9, smokeRgb);
      drawSmokeName();
      drawHand();
      drawMatchFlame();
      drawSparks();
      drawConfetti();
    },
    destroy() {
      breath.stop();
    },
  };

  function toBlow() {
    beat = "blow";
    age = 0;
    setHint("Tap, then blow into your mic 🎤 — or press and hold");
  }

  function follow(x: number, y: number) {
    const touch = pointer.touch;
    hand.mode = "follow";
    // On touch, the match head sits above the finger so it can be seen.
    hand.tx = clamp(x + (touch ? -22 : 0), 4, stage.w - 4);
    hand.ty = clamp(y + (touch ? -58 : 0), 4, stage.h - 4);
    strikeCheck(hand.tx, hand.ty);
  }

  function tap(x: number, y: number) {
    const { box } = L;
    const onBox = Math.abs(x - box.x) < box.w * 0.5 && Math.abs(y - box.y) < box.w * 0.36;
    if (beat === "strike") {
      if (onBox) autoStrike();
      return;
    }
    if (beat !== "light") return;
    let best: Candle | null = null;
    let bestD = Infinity;
    for (const c of candles) {
      if (c.lit) continue;
      const half = (c.cell === CANDLE.plain ? 70 : 130) * c.s + 14;
      if (x < c.bx - half || x > c.bx + half || y < c.wy - L.fH * 1.2 || y > c.by + 20 * c.s) continue;
      const d = Math.abs(x - c.bx);
      if (d < bestD) {
        bestD = d;
        best = c;
      }
    }
    if (best) autoLight(best);
  }
};
