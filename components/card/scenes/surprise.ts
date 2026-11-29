// Birthday scene — The Surprise.
//
// A dark living room, seen from just inside the doorway. The recipient's hand
// feels along the wall for the switch and flicks it: the lights cut on, two
// friends burst in from the sides with party poppers, and confetti rains down
// across the room. A string of bunting hangs slack on the far wall; pulled
// taut, its flags turn over one by one to spell HAPPY BIRTHDAY and their name,
// and the letter hangs from the last flag.

import {
  clamp,
  cssFont,
  damp,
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

interface Pt {
  x: number;
  y: number;
}

/**
 * Plate geometry, measured on the PNGs (the dark and lit plates share it).
 * `plate` is the painted switch plate, `recess` the rocker's bezel opening,
 * `wallEdge` where the doorway wall strip ends, hooks are where the string
 * sits in each hook's curl, `floor` the open floor the confetti settles on.
 */
const PLATES = {
  wide: {
    iw: 2400,
    ih: 1350,
    plate: { x: 114, y: 452, w: 155, h: 288 },
    recess: { x: 167, y: 525, w: 59, h: 138 },
    wallEdge: 405,
    hookL: { x: 804, y: 219 },
    hookR: { x: 1940, y: 219 },
    floor: { x: 570, y: 1025, w: 1460, h: 270 },
  },
  tall: {
    iw: 1350,
    ih: 2400,
    plate: { x: 36, y: 916, w: 130, h: 268 },
    recess: { x: 85, y: 980, w: 53, h: 130 },
    wallEdge: 212,
    hookL: { x: 480, y: 431 },
    hookR: { x: 1286, y: 432 },
    floor: { x: 255, y: 1640, w: 840, h: 455 },
  },
} as const;
type Shape = keyof typeof PLATES;
type PlateSpec = (typeof PLATES)[Shape];

/** switch.webp: two 200×300 cells (off, on); the rocker's bezel opening in each. */
const SWITCH_RECESS = { x: 73, y: 90, w: 54, h: 120 };
/** hand-wall.webp: the middle fingertip pad (what presses the rocker), the four-finger span, the last sleeve row. */
const HAND = { w: 1400, h: 1600, tipX: 688, tipY: 150, span: 600, sleeveY: 1590 };
/** Poppers: the mouth's centre and the direction confetti leaves it (screen radians). */
const POPPERS = [
  { name: "surprise/popper-left", mouth: { x: 1260, y: 183 }, dir: (-53 * Math.PI) / 180, pivot: { x: 0, y: 700 } },
  { name: "surprise/popper-right", mouth: { x: 322, y: 185 }, dir: (-130 * Math.PI) / 180, pivot: { x: 1600, y: 700 } },
] as const;
/** flags.webp: six 360×480 cells. The string runs through the hem at y 56; the tip is at y 349. */
const FLAG = { cell: 360, cellH: 480, hemX: 180, hemY: 56, tipY: 349, width: 306 };
/** The baked flag textures, relative to the sheet. */
const BAKE = 0.75;
/** envelope.webp: the top-centre point the ribbon ties to. */
const ENVELOPE = { w: 1200, h: 860, x: 600, y: 70, bottom: 793 };

const CONFETTI = ["#FF6F61", "#FFC845", "#4CC9C0", "#A88BEB", "#FF8FB8"];
const CONFETTI_BACK = ["#d9554a", "#e0a92e", "#36a89f", "#8c70cc", "#e0729b"];
const FOIL = "#FFD86B";
/** Ink and outline per flag style: gingham, polka, coral, stripes, floral, sunflower. */
const FLAG_INK = [
  { ink: "#8c2f45", edge: "#fff6ea" },
  { ink: "#24476e", edge: "#fff6ea" },
  { ink: "#fffaf2", edge: "#c2483e" },
  { ink: "#24476e", edge: "#fff6ea" },
  { ink: "#c8423f", edge: "#fff6ea" },
  { ink: "#5c3410", edge: "#fff3c4" },
];
const FLAG_FALLBACK = ["#f4b6b0", "#a9c3d6", "#ff7b6b", "#cfdbe3", "#fbeee0", "#ffc845"];

const MAX_BITS = 230;
const MIN_FLAG_PITCH = 32; // CSS px: below this a letter stops being readable.

type Beat = "dark" | "lights" | "bunting" | "flipping" | "done";

interface Bit {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vrot: number;
  flip: number;
  vflip: number;
  size: number;
  aspect: number;
  color: number;
  kind: 0 | 1 | 2; // paper, streamer, foil
  depth: number;
  floorY: number;
  drag: number;
  sway: number;
  swayF: number;
  age: number;
  settled: boolean;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
}

interface FlagSlot {
  index: number;
  letter: string;
  style: number;
  f: number;
}
interface Row {
  flags: FlagSlot[];
  stars: number[];
  sagTaut: number;
  sagSlack: number;
  pts: Float32Array;
  lens: Float32Array;
}
interface Layout {
  key: string;
  rows: Row[];
  pitch: number;
  fw: number;
  k: number;
}

interface FlagState {
  start: number;
  kicked: boolean;
  swing: number;
  swingV: number;
}

const easeOutBack = (k: number) => {
  const x = clamp(k) - 1;
  return 1 + 2.70158 * x * x * x + 1.70158 * x * x;
};

const SEGMENTS = 36;

/** A rounded-rectangle path (ctx.roundRect is missing on older Safari). */
function roundedRect(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.min(r, w / 2, h / 2);
  c.moveTo(x + rr, y);
  c.arcTo(x + w, y, x + w, y + h, rr);
  c.arcTo(x + w, y + h, x, y + h, rr);
  c.arcTo(x, y + h, x, y, rr);
  c.arcTo(x, y, x + w, y, rr);
  c.closePath();
}

export const createSurprise: SceneFactory = (stage, io) => {
  const { ctx } = stage;
  const still =
    typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const random = mulberry32(hashString(`${io.seed}|surprise`));

  const plates = {
    darkWide: painting("surprise/room-dark-wide"),
    darkTall: painting("surprise/room-dark-tall"),
    litWide: painting("surprise/room-lit-wide"),
    litTall: painting("surprise/room-lit-tall"),
  };
  const switchImg = painting("surprise/switch");
  const handImg = painting("surprise/hand-wall");
  const popperImgs = POPPERS.map((p) => painting(p.name));
  const flagsImg = painting("surprise/flags");
  const envelopeImg = painting("birthday-card/envelope");

  io.sound.loadMusic(["surprise-bed", "surprise-reveal"]);
  io.sound.playMusic("surprise-bed", { fadeIn: 1.5 });

  // ---- The words on the bunting --------------------------------------------
  const name = io.to.trim().toLocaleUpperCase();
  const nameWords = name
    .split(/\s+/)
    .map((w) => Array.from(w).filter((ch) => ch.trim() !== ""))
    .filter((w) => w.length > 0);
  const words: string[][] = [Array.from("HAPPY"), Array.from("BIRTHDAY"), ...nameWords];
  /** Global flag index of each word's first letter, so the flip order and colours survive a relayout. */
  const wordStart: number[] = [];
  let letterCount = 0;
  for (const w of words) {
    wordStart.push(letterCount);
    letterCount += w.length;
  }
  const styleOffset = Math.floor(random() * 6);
  const flagState: FlagState[] = Array.from({ length: letterCount }, () => ({
    start: -1,
    kicked: false,
    swing: (random() - 0.5) * 0.1,
    swingV: 0,
  }));
  const windPhase = Array.from({ length: letterCount }, () => random() * Math.PI * 2);

  const letterFont = (px: number) =>
    `800 ${px}px "Arial Rounded MT Bold", "Varela Round", ${cssFont("--font-inter", "system-ui, sans-serif")}`;
  let fontEpoch = 0;
  void ensureFont(letterFont(100)).then(() => {
    fontEpoch++;
  });

  // ---- State ---------------------------------------------------------------
  let beat: Beat = "dark";
  let time = 0;
  let litAt = -1;
  let tipGiven = false;
  let buntingHinted = false;
  let buntingTip = false;

  // The hand, in plate pixels (its middle fingertip).
  let handTip: Pt | null = null;
  let handGoal: Pt | null = null;
  let handVX = 0;
  let glide: { from: Pt; t: number; dur: number } | null = null;
  let flippedAt = -1;

  // Poppers.
  const popperState = POPPERS.map(() => ({ enter: Infinity, fire: Infinity, out: Infinity, fired: false }));
  const bits: Bit[] = [];
  const sparks: Spark[] = [];
  const flashes: { x: number; y: number; at: number; d: number }[] = [];

  // Bunting.
  let sagK = 1;
  let sagV = 0;
  let sagTarget = 1;
  let pullX = 0;
  let taut = false;
  let pull: { x: number; y: number; moved: boolean; amount: number } | null = null;
  let autoPull = -1;
  let lastFlipDone = Infinity;
  let envelopeAt = Infinity;
  let envelopeLen = 0;
  let envelopeLenV = 0;
  let envelopeSwing = 0.4;
  let envelopeSwingV = 0;
  let finaleAt = Infinity;
  let finaleCalled = false;

  let layout: Layout | null = null;

  io.hint("It's dark… feel along the wall for the switch");

  // ---- Textures ------------------------------------------------------------
  const tints = new Map<string, HTMLCanvasElement>();
  function tinted(image: HTMLImageElement, key: string, scale: number, color: string | null) {
    if (!image.naturalWidth) return null;
    const hit = tints.get(key);
    if (hit) return hit;
    const { canvas, ctx: t } = offscreen(image.width * scale, image.height * scale);
    t.drawImage(image, 0, 0, canvas.width, canvas.height);
    if (color) {
      t.globalCompositeOperation = "multiply";
      t.fillStyle = color;
      t.fillRect(0, 0, canvas.width, canvas.height);
      t.globalCompositeOperation = "destination-in";
      t.drawImage(image, 0, 0, canvas.width, canvas.height);
    }
    tints.set(key, canvas);
    return canvas;
  }

  const flagCache = new Map<string, HTMLCanvasElement>();
  /** One pennant, baked once: the front with its letter, or the back (lit or in the dark). */
  function flagTexture(style: number, letter: string | null, dark: boolean) {
    const loaded = flagsImg.naturalWidth > 0;
    const key = `${style}|${letter ?? ""}|${dark ? 1 : 0}|${loaded ? 1 : 0}|${letter ? fontEpoch : 0}`;
    const hit = flagCache.get(key);
    if (hit) return hit;
    const W = FLAG.cell * BAKE;
    const H = FLAG.cellH * BAKE;
    const fabric = offscreen(W, H).ctx;
    fabric.scale(BAKE, BAKE);
    if (!letter) {
      // The back: the same cloth seen from behind, its print washed through.
      fabric.translate(FLAG.cell, 0);
      fabric.scale(-1, 1);
    }
    if (loaded) {
      fabric.drawImage(flagsImg, style * FLAG.cell, 0, FLAG.cell, FLAG.cellH, 0, 0, FLAG.cell, FLAG.cellH);
    } else {
      fabric.fillStyle = FLAG_FALLBACK[style];
      fabric.beginPath();
      fabric.moveTo(27, 40);
      fabric.lineTo(333, 40);
      fabric.lineTo(333, 72);
      fabric.lineTo(180, 349);
      fabric.lineTo(27, 72);
      fabric.closePath();
      fabric.fill();
    }
    fabric.setTransform(1, 0, 0, 1, 0, 0);
    fabric.globalCompositeOperation = "source-atop";
    if (!letter) {
      fabric.fillStyle = "rgba(236,222,204,0.5)";
      fabric.fillRect(0, 0, W, H);
      fabric.fillStyle = "rgba(70,42,40,0.22)";
      fabric.fillRect(0, 0, W, H);
      if (dark) {
        fabric.fillStyle = "rgba(18,22,40,0.74)";
        fabric.fillRect(0, 0, W, H);
      }
    } else {
      const ink = FLAG_INK[style];
      const r = mulberry32(hashString(`${letter}|${style}`));
      fabric.scale(BAKE, BAKE);
      fabric.translate(FLAG.hemX + (r() - 0.5) * 6, 148 + (r() - 0.5) * 8);
      fabric.rotate((r() - 0.5) * 0.16);
      let px = 132;
      fabric.font = letterFont(px);
      const width = fabric.measureText(letter).width;
      if (width > 178) {
        px = Math.max(40, Math.floor((px * 178) / width));
        fabric.font = letterFont(px);
      }
      fabric.textAlign = "center";
      fabric.textBaseline = "middle";
      fabric.lineJoin = "round";
      // Felt letters, stitched on: a soft drop, a pale edge, the ink.
      fabric.strokeStyle = "rgba(60,30,20,0.22)";
      fabric.lineWidth = px * 0.16;
      fabric.strokeText(letter, 2, 6);
      fabric.strokeStyle = ink.edge;
      fabric.lineWidth = px * 0.14;
      fabric.strokeText(letter, 0, 0);
      fabric.fillStyle = ink.ink;
      fabric.fillText(letter, 0, 0);
    }
    // Lay the cloth on the wall with its shadow.
    const out = offscreen(W, H);
    out.ctx.shadowColor = dark ? "rgba(0,0,0,0.4)" : "rgba(120,64,30,0.3)";
    out.ctx.shadowBlur = 9 * BAKE;
    out.ctx.shadowOffsetX = 4 * BAKE;
    out.ctx.shadowOffsetY = 10 * BAKE;
    out.ctx.drawImage(fabric.canvas, 0, 0);
    flagCache.set(key, out.canvas);
    return out.canvas;
  }

  // ---- The camera ----------------------------------------------------------
  function view() {
    const { w, h } = stage;
    const shape: Shape = w / h >= 0.9 ? "wide" : "tall";
    const P: PlateSpec = PLATES[shape];
    const since = litAt < 0 ? -1 : time - litAt;
    const punch = since >= 0 && !still ? Math.sin(Math.PI * clamp(since / 0.55)) * 0.016 : 0;
    const base = Math.max(w / P.iw, h / P.ih) * 1.04;
    const move = since < 0 ? 0 : easeInOut((since - (still ? 0.2 : 0.45)) / (still ? 0.5 : 1.9));
    // On a narrow screen, stepping in also brings the bunting closer, so its letters read.
    const span = P.hookR.x - P.hookL.x;
    const zoomLit = shape === "tall" ? clamp((w * 0.95) / ((span + 60) * base), 1, 1.22) : 1;
    const sc = base * lerp(1, zoomLit, move) * (1 + punch);
    const D = w - P.iw * sc;
    const Dy = h - P.ih * sc;
    // In the dark, keep the switch in reach; with the lights on, step in and centre the bunting.
    let darkPan = 0.5;
    if (D < -1) {
      const want = Math.max(0.14 * w, P.plate.w * sc * 0.5 + 0.04 * w);
      const L0 = want - (P.plate.x + P.plate.w / 2) * sc;
      darkPan = L0 >= 0 ? 0 : Math.min(0.5, L0 / D);
    }
    let litPan = 0.5;
    if (D < -1) litPan = clamp((w / 2 - ((P.hookL.x + P.hookR.x) / 2) * sc) / D);
    const pan = lerp(darkPan, litPan, move);
    const driftX = still ? 0 : Math.sin(time * 0.083) * Math.min(-D * 0.05, 9);
    const driftY = still ? 0 : Math.sin(time * 0.061 + 1.3) * Math.min(-Dy * 0.2, 7);
    const left = clamp(D * pan + driftX, D, 0);
    const top = clamp(Dy * 0.5 + driftY, Dy, 0);
    return { shape, P, sc, base, fit: base * zoomLit, left, top, D };
  }
  type View = ReturnType<typeof view>;

  const toScreen = (v: View, x: number, y: number): Pt => ({ x: v.left + x * v.sc, y: v.top + y * v.sc });
  const toPlate = (v: View, x: number, y: number): Pt => ({ x: (x - v.left) / v.sc, y: (y - v.top) / v.sc });

  // ---- The hand on the wall ------------------------------------------------
  function handScale(P: PlateSpec) {
    return (P.plate.w * 1.4) / HAND.span;
  }
  function handBounds(P: PlateSpec) {
    return {
      x0: P.plate.x + P.plate.w * 0.2,
      x1: P.wallEdge - P.plate.w * 0.1,
      y0: P.plate.y - P.plate.h * 1.2,
      y1: P.ih - 40,
    };
  }
  function handRest(P: PlateSpec): Pt {
    const b = handBounds(P);
    return {
      x: clamp(P.plate.x + P.plate.w * 0.72, b.x0, b.x1),
      y: clamp(P.plate.y + P.plate.h * 1.6, b.y0, b.y1),
    };
  }
  function switchCentre(P: PlateSpec): Pt {
    return { x: P.plate.x + P.plate.w / 2, y: P.plate.y + P.plate.h * 0.47 };
  }
  function onSwitch(P: PlateSpec, p: Pt, grow = 0) {
    const r = P.plate;
    return (
      p.x > r.x - r.w * grow && p.x < r.x + r.w * (1 + grow) && p.y > r.y - r.h * grow && p.y < r.y + r.h * (1 + grow)
    );
  }
  function aimHand(v: View, sx: number, sy: number, touch: boolean) {
    const p = toPlate(v, sx, sy - (touch ? Math.min(70, stage.h * 0.08) : 0));
    const b = handBounds(v.P);
    handGoal = { x: clamp(p.x, b.x0, b.x1), y: clamp(p.y, b.y0, b.y1) };
  }

  // ---- Lights ----------------------------------------------------------------
  function flip() {
    if (beat !== "dark") return;
    beat = "lights";
    litAt = time;
    flippedAt = time;
    glide = null;
    io.sound.click();
    io.sound.playMusic("surprise-reveal", { crossfade: 0.05 });
    io.hint("");
    const lead = still ? 0.05 : 0.12;
    popperState[0].enter = time + lead;
    popperState[1].enter = time + lead + 0.15;
    for (const p of popperState) {
      p.fire = p.enter + 0.4;
      p.out = p.fire + 0.95;
    }
  }

  function startGlide() {
    if (beat !== "dark" || glide) return;
    const v = view();
    const from = handTip ?? handRest(v.P);
    glide = { from: { ...from }, t: 0, dur: 0.55 };
  }

  // ---- Poppers -------------------------------------------------------------
  function popperPose(i: number, v: View) {
    const { w, h } = stage;
    const s = popperState[i];
    const spec = POPPERS[i];
    const pw = Math.min(700 * v.base, w * 0.5);
    const scale = pw / 1600;
    const ph = 1400 * scale;
    const kIn = easeOutBack((time - s.enter) / 0.32);
    const kOut = clamp((time - s.out) / 0.45);
    const away = (1 - kIn) + kOut * kOut;
    const recoil = s.fired ? Math.exp(-(time - s.fire) * 9) : 0;
    const side = i === 0 ? -1 : 1;
    const x0 = (i === 0 ? 0 : w - pw) + side * away * pw * 0.9 - Math.cos(spec.dir) * recoil * pw * 0.05;
    const y0 = h - ph * (i === 0 ? 0.95 : 1.02) - (i === 0 ? 0 : h * 0.04) + away * ph * 0.25 - Math.sin(spec.dir) * recoil * pw * 0.05;
    const rot = -side * ((1 - kIn) * 0.35 + kOut * 0.3) + side * recoil * 0.08;
    const pivot = { x: x0 + spec.pivot.x * scale, y: y0 + spec.pivot.y * scale };
    const mx = x0 + spec.mouth.x * scale - pivot.x;
    const my = y0 + spec.mouth.y * scale - pivot.y;
    const c = Math.cos(rot);
    const sn = Math.sin(rot);
    const mouth = { x: pivot.x + mx * c - my * sn, y: pivot.y + mx * sn + my * c };
    const visible = time >= s.enter && kOut < 1;
    return { x0, y0, pw, ph, rot, pivot, mouth, dir: spec.dir + rot, visible };
  }

  function fire(i: number, v: View) {
    const s = popperState[i];
    s.fired = true;
    io.sound.popper();
    const pose = popperPose(i, v);
    const P = v.P;
    const room = P.floor.y + P.floor.h - P.hookL.y;
    const m = toPlate(v, pose.mouth.x, pose.mouth.y);
    const count = still ? 40 : 105;
    for (let n = 0; n < count && bits.length < MAX_BITS; n++) {
      const kind: 0 | 1 | 2 = n % 8 === 0 ? 1 : random() < 0.15 ? 2 : 0;
      const spread = (random() + random() - 1) * 0.42;
      const a = pose.dir + spread;
      const speed = room * (1.4 + random() * 1.9) * (still ? 0.45 : 1) * (kind === 1 ? 0.8 : 1);
      const depth = Math.pow(random(), 0.8);
      bits.push({
        x: m.x + (random() - 0.5) * 10,
        y: m.y + (random() - 0.5) * 10,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        rot: random() * Math.PI * 2,
        vrot: (random() - 0.5) * 9,
        flip: random() * Math.PI * 2,
        vflip: (random() < 0.5 ? -1 : 1) * (5 + random() * 9),
        size: kind === 1 ? room * (0.05 + random() * 0.035) : room * (0.012 + random() * 0.008),
        aspect: kind === 1 ? 1 : 0.5 + random() * 0.25,
        color: Math.floor(random() * CONFETTI.length),
        kind,
        depth,
        floorY: P.floor.y + P.floor.h * (1 - depth) + (random() - 0.5) * 12,
        drag: (kind === 1 ? 4.6 : 3.2) + random() * 0.9,
        sway: random() * Math.PI * 2,
        swayF: 2.2 + random() * 2.4,
        age: 0,
        settled: false,
      });
    }
    // Glitter out of the mouth, in screen space.
    for (let n = 0; n < (still ? 6 : 18); n++) {
      const a = pose.dir + (random() - 0.5) * 0.9;
      const sp = (0.25 + random() * 0.6) * stage.h;
      sparks.push({ x: pose.mouth.x, y: pose.mouth.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.35 + random() * 0.35 });
    }
    flashes.push({ x: pose.mouth.x, y: pose.mouth.y, at: time, d: pose.pw * 0.7 });
  }

  function stepBits(dt: number, room: number) {
    const g = room * 0.75;
    for (const b of bits) {
      if (b.settled) continue;
      b.age += dt;
      const face = Math.abs(Math.cos(b.flip));
      b.vx *= Math.exp(-b.drag * dt);
      b.vy *= Math.exp(-(b.drag + (b.vy > 0 ? (b.kind === 1 ? 2.4 : 1.8) * face : 0)) * dt);
      b.vy += g * dt;
      const slow = clamp(1 - Math.hypot(b.vx, b.vy) / (room * 0.6));
      b.vx += Math.sin(b.age * b.swayF + b.sway) * room * 0.45 * slow * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.flip += b.vflip * dt * (0.4 + 0.6 * slow + (1 - slow) * 0.6);
      b.rot += b.vrot * dt * (0.5 + slow * 0.5);
      if (b.vy > 0 && b.y >= b.floorY) {
        b.settled = true;
        b.y = b.floorY;
      }
    }
  }

  function drawBits(v: View, settled: boolean) {
    const dpr = stage.dpr;
    for (const b of bits) {
      if (b.settled !== settled) continue;
      const x = v.left + b.x * v.sc;
      const y = v.top + b.y * v.sc;
      const far = lerp(1, 0.58, b.depth);
      const near = still ? far : lerp(1.4, far, clamp(b.age / 0.9));
      const s = (settled ? far : near) * v.sc;
      const cf = Math.cos(b.flip);
      let sx = settled ? Math.max(0.45, Math.abs(cf)) : cf;
      if (Math.abs(sx) < 0.08) sx = sx < 0 ? -0.08 : 0.08;
      const sy = settled ? 0.42 : 1;
      const cr = Math.cos(b.rot);
      const sr = Math.sin(b.rot);
      ctx.setTransform(dpr * cr * sx * s, dpr * sr * sx * s, -dpr * sr * sy * s, dpr * cr * sy * s, dpr * x, dpr * y);
      const front = cf > 0;
      if (b.kind === 1) {
        ctx.strokeStyle = front ? CONFETTI[b.color] : CONFETTI_BACK[b.color];
        ctx.lineWidth = b.size * 0.09;
        ctx.beginPath();
        const curl = settled ? b.sway : b.sway + b.age * 5;
        for (let i = 0; i <= 6; i++) {
          const px = (i / 6 - 0.5) * b.size;
          const py = Math.sin(i * 1.3 + curl) * b.size * 0.13;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      } else {
        if (b.kind === 2) ctx.fillStyle = Math.abs(cf) > 0.9 && !settled ? "#fffbe8" : FOIL;
        else ctx.fillStyle = front ? CONFETTI[b.color] : CONFETTI_BACK[b.color];
        const hw = b.size / 2;
        const hh = (b.size * b.aspect) / 2;
        ctx.fillRect(-hw, -hh, b.size, b.size * b.aspect);
      }
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  // ---- Bunting -------------------------------------------------------------
  function buildLayout(v: View): Layout {
    const P = v.P;
    const key = `${v.shape}|${Math.round(v.fit * 1000)}`;
    if (layout && layout.key === key) return layout;
    const span = P.hookR.x - P.hookL.x;
    const slotsOf = (ws: number[]) => ws.reduce((n, wi) => n + words[wi].length, 0) + (ws.length - 1) * 0.6;
    const nameIdx = nameWords.map((_, i) => i + 2);
    const options: number[][][] = nameIdx.length
      ? [[[0, 1, ...nameIdx]], [[0, 1], nameIdx], [[0], [1], nameIdx]]
      : [[[0, 1]], [[0], [1]]];
    const maxPitch = span * 0.11;
    let best = options[0];
    let bestPitch = 0;
    for (const opt of options) {
      let pitch = maxPitch;
      opt.forEach((ws, k) => {
        pitch = Math.min(pitch, (span * (0.95 - 0.09 * k)) / slotsOf(ws));
      });
      if (pitch * v.fit >= MIN_FLAG_PITCH) {
        best = opt;
        bestPitch = pitch;
        break;
      }
      if (pitch > bestPitch) {
        best = opt;
        bestPitch = pitch;
      }
    }
    const pitch = bestPitch;
    const fw = pitch * 0.96;
    const k = fw / FLAG.width;
    const fh = (FLAG.tipY - FLAG.hemY) * k;
    const rows: Row[] = [];
    let sagPrev = span * 0.06;
    best.forEach((ws, r) => {
      const width = slotsOf(ws) * pitch;
      let cursor = (span - width) / 2;
      const flags: FlagSlot[] = [];
      const stars: number[] = [];
      ws.forEach((wi, j) => {
        if (j > 0) {
          stars.push((cursor + pitch * 0.3) / span);
          cursor += pitch * 0.6;
        }
        words[wi].forEach((letter, li) => {
          const index = wordStart[wi] + li;
          flags.push({ index, letter, style: (index + styleOffset) % 6, f: (cursor + pitch / 2) / span });
          cursor += pitch;
        });
      });
      let sagTaut = sagPrev;
      if (r > 0) {
        const tOut = Math.max(0.03, (span - width) / 2 / span + pitch / 2 / span);
        sagTaut = sagPrev + (fh * 1.2) / (4 * tOut * (1 - tOut));
      }
      sagPrev = sagTaut;
      rows.push({
        flags,
        stars,
        sagTaut,
        sagSlack: 0,
        pts: new Float32Array((SEGMENTS + 1) * 2),
        lens: new Float32Array(SEGMENTS + 1),
      });
    });
    const slack0 = span * 0.46;
    for (const row of rows) row.sagSlack = slack0 + (row.sagTaut - rows[0].sagTaut);
    layout = { key, rows, pitch, fw, k };
    return layout;
  }

  /** Sag of a row for the current pull/tension. */
  function rowSag(row: Row, span: number) {
    if (sagK >= 1) return row.sagSlack + (sagK - 1) * span * 0.5;
    if (sagK >= 0) return lerp(row.sagTaut, row.sagSlack, sagK);
    return row.sagTaut * (1 + sagK * 0.6);
  }

  function traceRow(v: View, row: Row) {
    const P = v.P;
    const span = P.hookR.x - P.hookL.x;
    const sag = rowSag(row, span) + (still ? 0 : Math.sin(time * 0.9) * span * 0.003);
    const ax = P.hookL.x;
    const ay = P.hookL.y;
    const bx = P.hookR.x;
    const by = P.hookR.y;
    const cx = (ax + bx) / 2 + pullX;
    const cy = (ay + by) / 2 + 2 * sag;
    let total = 0;
    let px = 0;
    let py = 0;
    for (let i = 0; i <= SEGMENTS; i++) {
      const t = i / SEGMENTS;
      const u = 1 - t;
      const x = u * u * ax + 2 * t * u * cx + t * t * bx;
      const y = u * u * ay + 2 * t * u * cy + t * t * by;
      const sx = v.left + x * v.sc;
      const sy = v.top + y * v.sc;
      if (i > 0) total += Math.hypot(sx - px, sy - py);
      row.pts[i * 2] = sx;
      row.pts[i * 2 + 1] = sy;
      row.lens[i] = total;
      px = sx;
      py = sy;
    }
  }

  /** The point at arc fraction f, and the string's angle there. */
  function along(row: Row, f: number) {
    const total = row.lens[SEGMENTS];
    const target = clamp(f) * total;
    let i = 1;
    while (i < SEGMENTS && row.lens[i] < target) i++;
    const l0 = row.lens[i - 1];
    const l1 = row.lens[i];
    const k = l1 > l0 ? (target - l0) / (l1 - l0) : 0;
    const x0 = row.pts[(i - 1) * 2];
    const y0 = row.pts[(i - 1) * 2 + 1];
    const x1 = row.pts[i * 2];
    const y1 = row.pts[i * 2 + 1];
    return { x: lerp(x0, x1, k), y: lerp(y0, y1, k), angle: Math.atan2(y1 - y0, x1 - x0) };
  }

  function snapTaut() {
    if (taut || (beat !== "lights" && beat !== "bunting")) return;
    taut = true;
    beat = "flipping";
    pull = null;
    autoPull = -1;
    sagTarget = 0;
    pullX = 0;
    io.hint("");
    io.sound.flap(0.2);
    for (const s of flagState) s.swingV += (random() - 0.5) * 4;
    const stagger = still ? 0.06 : 0.11;
    for (let i = 0; i < flagState.length; i++) flagState[i].start = time + 0.35 + i * stagger;
    lastFlipDone = time + 0.35 + (flagState.length - 1) * stagger + 0.45;
    envelopeAt = lastFlipDone - 0.1;
    finaleAt = lastFlipDone + 1.2;
  }

  function startAutoPull() {
    if (taut || autoPull >= 0) return;
    autoPull = time;
  }

  const buntingReady = () => (beat === "lights" || beat === "bunting") && litAt >= 0 && time - litAt > 0.9;

  function drawStar(x: number, y: number, r: number, angle: number, dark: boolean) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const rr = i % 2 === 0 ? r : r * 0.45;
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
      else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fillStyle = dark ? "#3c4258" : "#FFC845";
    ctx.fill();
    ctx.lineWidth = Math.max(1, r * 0.12);
    ctx.strokeStyle = dark ? "#2a3044" : "#d99a1f";
    ctx.stroke();
    ctx.restore();
  }

  function drawBunting(v: View, dt: number) {
    const L = buildLayout(v);
    const dark = litAt < 0 || time - litAt < 0.04;
    const lineW = Math.max(1.1, 3.2 * v.sc);
    const flagScale = (L.k * v.sc) / BAKE;

    for (const row of L.rows) traceRow(v, row);

    // The strings, with their shadow on the wall.
    for (const row of L.rows) {
      for (let pass = 0; pass < 2; pass++) {
        if (pass === 0 && dark) continue;
        ctx.beginPath();
        const ox = pass === 0 ? 3 * v.sc : 0;
        const oy = pass === 0 ? 8 * v.sc : 0;
        for (let i = 0; i <= SEGMENTS; i++) {
          const x = row.pts[i * 2] + ox;
          const y = row.pts[i * 2 + 1] + oy;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.lineWidth = lineW;
        ctx.lineCap = "round";
        ctx.strokeStyle = pass === 0 ? "rgba(130,70,40,0.18)" : dark ? "#394159" : "#f4e6cf";
        ctx.stroke();
      }
    }

    // Flags and their physics.
    for (const row of L.rows) {
      for (const slot of row.flags) {
        const st = flagState[slot.index];
        const wind = still
          ? 0
          : 0.05 * Math.sin(time * 1.15 + windPhase[slot.index]) + 0.025 * Math.sin(time * 2.4 + windPhase[slot.index] * 1.7);
        st.swingV += (-18 * (st.swing - wind) - 2.4 * st.swingV - sagV * 0.4 * (slot.f - 0.5)) * dt;
        st.swing += st.swingV * dt;
        const at = along(row, slot.f);
        const angle = at.angle * 0.85 + st.swing;
        if (st.start >= 0 && time >= st.start && !st.kicked) {
          // Each flag turns with a flap of cloth and a little kick on the string.
          st.kicked = true;
          io.sound.flap(0.08 + random() * 0.06);
          st.swingV += (random() < 0.5 ? -1 : 1) * 1.6;
        }
        const p = easeInOut(st.start >= 0 ? clamp((time - st.start) / 0.45) : 0);
        const c = Math.cos(Math.PI * p);
        const front = c < 0;
        const tex = flagTexture(slot.style, front ? slot.letter : null, !front && dark);
        const sx = Math.max(0.03, Math.abs(c));
        const sk = Math.sin(Math.PI * p) * 0.22 * (c >= 0 ? 1 : -1);
        const sy = 1 - Math.sin(Math.PI * p) * 0.07;
        ctx.save();
        ctx.translate(at.x, at.y);
        ctx.rotate(angle);
        ctx.transform(sx, sk * sx, 0, sy, 0, 0);
        ctx.scale(flagScale, flagScale);
        ctx.drawImage(tex, -FLAG.hemX * BAKE, -FLAG.hemY * BAKE);
        ctx.restore();
      }
      for (const f of row.stars) {
        const at = along(row, f);
        const r = L.pitch * 0.16 * v.sc;
        const sway = still ? 0 : Math.sin(time * 1.3 + f * 9) * 0.12;
        const len = L.pitch * 0.22 * v.sc;
        const sx = at.x + Math.sin(-sway) * len;
        const sy = at.y + Math.cos(sway) * len;
        ctx.beginPath();
        ctx.moveTo(at.x, at.y);
        ctx.lineTo(sx, sy);
        ctx.lineWidth = Math.max(0.8, lineW * 0.5);
        ctx.strokeStyle = dark ? "#394159" : "#e9d6b8";
        ctx.stroke();
        drawStar(sx, sy + r * 0.8, r, sway, dark);
      }
    }
  }

  /** The letter on a ribbon under the last flag, swinging. Drawn behind the flags. */
  function drawEnvelope(v: View, hang: Pt, fw: number, dt: number) {
    if (time < envelopeAt) return;
    const { w, h } = stage;
    const ew = clamp(fw * v.sc * 2.7, 84, Math.min(w * 0.36, 260));
    const s = ew / ENVELOPE.w;
    const target = Math.max(fw * v.sc * 0.55, 16);
    const maxLen = h - 12 - (ENVELOPE.bottom - ENVELOPE.y) * s - hang.y;
    const goal = Math.max(4, Math.min(target, maxLen));
    envelopeLenV += (140 * (goal - envelopeLen) - 9 * envelopeLenV) * dt;
    envelopeLen += envelopeLenV * dt;
    envelopeSwingV += (-9 * envelopeSwing - 0.8 * envelopeSwingV + (still ? 0 : Math.sin(time * 1.4) * 0.06)) * dt;
    envelopeSwing += envelopeSwingV * dt;
    const len = Math.max(0, envelopeLen);
    let ex = hang.x + Math.sin(envelopeSwing) * len;
    const ey = hang.y + Math.cos(envelopeSwing) * len;
    ex = clamp(ex, ew / 2 + 8, w - ew / 2 - 8);
    const tilt = Math.atan2(ex - hang.x, Math.max(1, ey - hang.y)) * -0.8;
    const alpha = clamp((time - envelopeAt) / 0.25);
    ctx.save();
    ctx.globalAlpha = alpha;
    // Ribbon.
    ctx.beginPath();
    ctx.moveTo(hang.x, hang.y);
    ctx.quadraticCurveTo((hang.x + ex) / 2 + Math.sin(time * 2) * 2, (hang.y + ey) / 2 + 3, ex, ey);
    ctx.lineWidth = Math.max(1.4, ew * 0.018);
    ctx.strokeStyle = "#FF6F61";
    ctx.lineCap = "round";
    ctx.stroke();
    if (envelopeImg.naturalWidth) {
      ctx.translate(ex, ey);
      ctx.rotate(tilt);
      ctx.shadowColor = "rgba(110,60,30,0.32)";
      ctx.shadowBlur = ew * 0.06;
      ctx.shadowOffsetY = ew * 0.03;
      ctx.drawImage(envelopeImg, -ENVELOPE.x * s, -ENVELOPE.y * s, ENVELOPE.w * s, ENVELOPE.h * s);
    } else {
      ctx.translate(ex, ey);
      ctx.rotate(tilt);
      ctx.fillStyle = "#fbf1e2";
      ctx.fillRect(-ew * 0.46, 0, ew * 0.92, ew * 0.6);
    }
    ctx.restore();
    // A little bow where the ribbon ties on.
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = "#FF6F61";
    const b = Math.max(3, ew * 0.045);
    ctx.beginPath();
    ctx.ellipse(hang.x - b, hang.y, b, b * 0.55, 0.5, 0, Math.PI * 2);
    ctx.ellipse(hang.x + b, hang.y, b, b * 0.55, -0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#d9554a";
    ctx.beginPath();
    ctx.arc(hang.x, hang.y, b * 0.42, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // ---- Drawing helpers -----------------------------------------------------
  function drawPlates(v: View, lit: number) {
    const { w, h } = stage;
    const dark = v.shape === "wide" ? plates.darkWide : plates.darkTall;
    const bright = v.shape === "wide" ? plates.litWide : plates.litTall;
    const dw = v.P.iw * v.sc;
    const dh = v.P.ih * v.sc;
    if (lit < 1) {
      if (dark.naturalWidth) ctx.drawImage(dark, v.left, v.top, dw, dh);
      else {
        const g = ctx.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, "#1b2235");
        g.addColorStop(1, "#121423");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
      }
    }
    if (lit > 0) {
      ctx.globalAlpha = lit;
      if (bright.naturalWidth) ctx.drawImage(bright, v.left, v.top, dw, dh);
      else {
        const g = ctx.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, "#fbf1e2");
        g.addColorStop(1, "#e9b98a");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
      }
      ctx.globalAlpha = 1;
    }
  }

  function drawSwitch(v: View, lit: number) {
    const R = v.P.recess;
    const sx = R.w / SWITCH_RECESS.w;
    const sy = R.h / SWITCH_RECESS.h;
    const m = 5;
    const cell = beat === "dark" ? 0 : 1;
    const src = {
      x: cell * 200 + SWITCH_RECESS.x - m,
      y: SWITCH_RECESS.y - m,
      w: SWITCH_RECESS.w + 2 * m,
      h: SWITCH_RECESS.h + 2 * m,
    };
    const d = toScreen(v, R.x - m * sx, R.y - m * sy);
    const dw = src.w * sx * v.sc;
    const dh = src.h * sy * v.sc;
    const inset = (m - 3) * sx * v.sc;
    ctx.save();
    ctx.beginPath();
    roundedRect(ctx, d.x + inset, d.y + inset, dw - 2 * inset, dh - 2 * inset, 3 * v.sc);
    ctx.clip();
    const darkTex = tinted(switchImg, "switch-dark", 1, "#7f8ba0");
    const litTex = tinted(switchImg, "switch-lit", 1, "#ffe7cf");
    if (darkTex && lit < 1) ctx.drawImage(darkTex, src.x, src.y, src.w, src.h, d.x, d.y, dw, dh);
    if (litTex && lit > 0) {
      ctx.globalAlpha = lit;
      ctx.drawImage(litTex, src.x, src.y, src.w, src.h, d.x, d.y, dw, dh);
    }
    ctx.restore();
  }

  function drawSwitchGlow(v: View) {
    if (beat !== "dark") return;
    const P = v.P;
    const c = switchCentre(P);
    const tip = handTip ?? handRest(P);
    const d = Math.hypot(tip.x - c.x, tip.y - c.y) / P.plate.h;
    const near = clamp(1.7 - d) * 0.6;
    const pulse = time > 6 ? (0.5 + 0.5 * Math.sin(time * 3)) * 0.35 : 0;
    const k = Math.max(near, pulse);
    if (k <= 0.01) return;
    const s = toScreen(v, c.x, c.y);
    ctx.globalCompositeOperation = "lighter";
    stamp(ctx, glow("#9fd3ff", 0.2), s.x, s.y, P.plate.h * 2.4 * v.sc, 0.16 * k);
    ctx.globalCompositeOperation = "source-over";
    const r = toScreen(v, P.plate.x, P.plate.y);
    ctx.strokeStyle = `rgba(200,230,255,${0.38 * k})`;
    ctx.lineWidth = Math.max(1, 2.4 * v.sc);
    ctx.beginPath();
    roundedRect(ctx, r.x, r.y, P.plate.w * v.sc, P.plate.h * v.sc, 10 * v.sc);
    ctx.stroke();
  }

  function drawHand(v: View, lit: number) {
    if (!handTip) return;
    const P = v.P;
    let tip = handTip;
    if (flippedAt >= 0) {
      const k = clamp((time - flippedAt - 0.12) / 0.5);
      if (k >= 1) return;
      tip = { x: tip.x - k * 40, y: tip.y + k * k * P.ih * 0.8 };
    }
    const k = handScale(P) * v.sc;
    const rise = easeOutCubic(time / 1.2);
    const s = toScreen(v, tip.x, tip.y);
    const y = s.y + (1 - rise) * HAND.h * k * 0.8;
    const darkTex = tinted(handImg, "hand-dark", 0.5, "#46566f");
    const litTex = tinted(handImg, "hand-lit", 0.5, null);
    const rot = clamp(handVX * 0.00025, -0.12, 0.12);
    ctx.save();
    ctx.translate(s.x, y);
    ctx.rotate(rot);
    const x0 = -HAND.tipX * k;
    const y0 = -HAND.tipY * k;
    const draw = (tex: HTMLCanvasElement, alpha: number) => {
      if (alpha <= 0) return;
      ctx.globalAlpha = alpha;
      ctx.drawImage(tex, x0, y0, HAND.w * k, HAND.h * k);
      // The sleeve carries on out of the bottom of the screen.
      const below = stage.h * 1.5;
      ctx.drawImage(tex, 0, HAND.sleeveY * 0.5, tex.width, 4, x0, y0 + HAND.h * k - 2, HAND.w * k, below);
    };
    if (darkTex && litTex) {
      draw(darkTex, 1 - lit);
      draw(litTex, lit);
    } else {
      // Not loaded yet: a soft shape where the hand would be.
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = "#4b566c";
      ctx.beginPath();
      ctx.ellipse(-60 * k, 500 * k, 380 * k, 520 * k, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  /** In the dark, now and then a car's lights sweep slowly through the blinds. */
  function drawSweep(v: View, lit: number) {
    if (still || lit >= 1) return;
    const cycle = 11;
    const k = ((time + 4) % cycle) / 3.2;
    if (k > 1) return;
    const { w } = stage;
    const x = lerp(w * 1.1, -w * 0.3, k);
    const a = Math.sin(Math.PI * k) * 0.07 * (1 - lit);
    const g = ctx.createLinearGradient(x - w * 0.18, 0, x + w * 0.18, 0);
    g.addColorStop(0, "rgba(120,170,190,0)");
    g.addColorStop(0.5, `rgba(120,170,190,${a})`);
    g.addColorStop(1, "rgba(120,170,190,0)");
    ctx.globalCompositeOperation = "lighter";
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, v.top + v.P.floor.y * v.sc);
    ctx.globalCompositeOperation = "source-over";
  }

  function drawPoppers(v: View) {
    for (let i = 0; i < POPPERS.length; i++) {
      const image = popperImgs[i];
      const pose = popperPose(i, v);
      if (!pose.visible || !image.naturalWidth) continue;
      ctx.save();
      ctx.translate(pose.pivot.x, pose.pivot.y);
      ctx.rotate(pose.rot);
      ctx.translate(-pose.pivot.x, -pose.pivot.y);
      ctx.drawImage(image, pose.x0, pose.y0, pose.pw, pose.ph);
      ctx.restore();
    }
  }

  function drawSparks(dt: number) {
    if (!sparks.length && !flashes.length) return;
    ctx.globalCompositeOperation = "lighter";
    const spark = glow("#fff1c2", 0.3);
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.life -= dt;
      if (s.life <= 0) {
        sparks.splice(i, 1);
        continue;
      }
      s.vx *= damp(0.9, dt);
      s.vy = s.vy * damp(0.9, dt) + stage.h * 0.8 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      stamp(ctx, spark, s.x, s.y, 10 + s.life * 14, Math.min(1, s.life * 2.4) * (0.6 + 0.4 * Math.sin(time * 40 + i)));
    }
    const burst = glow("#fff4d6", 0.12);
    for (let i = flashes.length - 1; i >= 0; i--) {
      const f = flashes[i];
      const k = (time - f.at) / 0.18;
      if (k >= 1) {
        flashes.splice(i, 1);
        continue;
      }
      stamp(ctx, burst, f.x, f.y, f.d * (0.6 + k * 0.6), 0.85 * (1 - k));
    }
    ctx.globalCompositeOperation = "source-over";
  }

  return {
    down(px, py, e) {
      const v = view();
      if (beat === "dark") {
        const p = toPlate(v, px, py);
        if (onSwitch(v.P, p, 0.35)) {
          startGlide();
          return;
        }
        aimHand(v, px, py, e.pointerType !== "mouse");
        return;
      }
      if (buntingReady() && !taut) {
        pull = { x: px, y: py, moved: false, amount: 0 };
        autoPull = -1;
      }
    },
    move(px, py, e, pressed) {
      const v = view();
      if (beat === "dark") {
        if (glide) return;
        if (pressed || e.pointerType === "mouse") aimHand(v, px, py, e.pointerType !== "mouse");
        return;
      }
      if (pull && pressed && !taut) {
        const dy = py - pull.y;
        if (Math.hypot(px - pull.x, dy) > 8) pull.moved = true;
        pull.amount = clamp(dy / (stage.h * 0.22), 0, 1.6);
        sagTarget = 1 + pull.amount * 0.55;
        const mid = toScreen(v, (v.P.hookL.x + v.P.hookR.x) / 2, 0).x;
        pullX = clamp((px - mid) / v.sc, -300, 300) * 0.35;
      }
    },
    up() {
      if (!pull) return;
      const p = pull;
      pull = null;
      if (!p.moved) startAutoPull();
      else if (p.amount > 0.28) snapTaut();
      else {
        sagTarget = 1;
        pullX = 0;
      }
    },
    key() {
      if (beat === "dark") startGlide();
      else if (buntingReady() && !taut) startAutoPull();
    },
    frame(dt) {
      time += dt;
      const { w, h } = stage;
      const v = view();
      const P = v.P;
      const lit = litAt < 0 ? 0 : clamp((time - litAt) / 0.08);
      const since = litAt < 0 ? -1 : time - litAt;

      // ---- Hand ------------------------------------------------------------
      if (beat === "dark") {
        const rest = handRest(P);
        if (!handTip) handTip = { ...rest };
        if (glide) {
          glide.t += dt / glide.dur;
          const k = easeInOut(glide.t);
          const goal = switchCentre(P);
          const prevX = handTip.x;
          handTip = { x: lerp(glide.from.x, goal.x, k), y: lerp(glide.from.y, goal.y, k) };
          handVX = (handTip.x - prevX) / Math.max(dt, 1e-3);
          if (glide.t >= 1) flip();
        } else {
          const goal = handGoal ?? rest;
          const a = 1 - damp(0.84, dt);
          const nx = lerp(handTip.x, goal.x, a);
          handVX = (nx - handTip.x) / Math.max(dt, 1e-3);
          handTip = { x: nx, y: lerp(handTip.y, goal.y, a) };
          if (onSwitch(P, handTip)) flip();
        }
        if (!tipGiven && time > 9) {
          tipGiven = true;
          io.hint("The switch is right by the door — tap it");
        }
      } else {
        handVX *= damp(0.9, dt);
      }

      // ---- Poppers ---------------------------------------------------------
      for (let i = 0; i < popperState.length; i++) {
        const s = popperState[i];
        if (!s.fired && time >= s.fire) fire(i, v);
      }
      const room = P.floor.y + P.floor.h - P.hookL.y;
      stepBits(dt, room);

      // ---- Bunting ---------------------------------------------------------
      if (beat === "lights" && since > 0.9) beat = "bunting";
      if (beat === "bunting" && !buntingHinted && since > 2.3) {
        buntingHinted = true;
        io.hint("Pull the bunting");
      }
      if (beat === "bunting" && !buntingTip && since > 11) {
        buntingTip = true;
        io.hint("Drag the string down and let go — or tap");
      }
      if (autoPull >= 0 && !taut) {
        const k = (time - autoPull) / 0.28;
        sagTarget = 1 + Math.sin(Math.PI * clamp(k)) * 0.4;
        if (k >= 1) snapTaut();
      }
      if (!taut && !pull && autoPull < 0) sagTarget = 1;
      const stiff = taut ? 150 : 90;
      const damping = taut ? 10 : 12;
      sagV += (stiff * (sagTarget - sagK) - damping * sagV) * dt;
      sagK += sagV * dt;
      if (!taut && !pull) pullX *= damp(0.9, dt);

      if (beat === "flipping" && time >= lastFlipDone) beat = "done";
      if (!finaleCalled && time >= finaleAt) {
        finaleCalled = true;
        io.finale();
      }

      // ---- Draw ------------------------------------------------------------
      ctx.setTransform(stage.dpr, 0, 0, stage.dpr, 0, 0);
      drawPlates(v, lit);
      drawSweep(v, lit);
      drawSwitch(v, lit);
      drawSwitchGlow(v);
      if (lit > 0) drawBits(v, true);

      // The bunting: the envelope first, so it comes out from behind the last flag.
      const L = buildLayout(v);
      const lastRow = L.rows[L.rows.length - 1];
      if (time >= envelopeAt && lastRow.flags.length) {
        traceRow(v, lastRow);
        const last = lastRow.flags[lastRow.flags.length - 1];
        const at = along(lastRow, last.f);
        const st = flagState[last.index];
        const angle = at.angle * 0.85 + st.swing;
        const len = (FLAG.tipY - FLAG.hemY) * L.k * v.sc;
        drawEnvelope(v, { x: at.x - Math.sin(angle) * len, y: at.y + Math.cos(angle) * len }, L.fw, dt);
      }
      drawBunting(v, dt);

      // The lights coming on: a flash, the room over-bright for a beat.
      if (since >= 0 && since < 0.9 && !still) {
        const bright = v.shape === "wide" ? plates.litWide : plates.litTall;
        if (bright.naturalWidth) {
          ctx.globalCompositeOperation = "lighter";
          ctx.globalAlpha = 0.32 * (1 - easeOutCubic(since / 0.9));
          ctx.drawImage(bright, v.left, v.top, P.iw * v.sc, P.ih * v.sc);
          ctx.globalAlpha = 1;
          ctx.globalCompositeOperation = "source-over";
        }
      }

      if (lit > 0) drawBits(v, false);
      drawPoppers(v);
      drawSparks(dt);
      drawHand(v, lit);

      if (since >= 0 && since < 0.3) {
        ctx.fillStyle = `rgba(255,250,238,${(still ? 0.25 : 0.6) * (1 - easeOutCubic(since / 0.3))})`;
        ctx.fillRect(0, 0, w, h);
      }
      // A soft vignette in the dark, lifting with the lights.
      if (lit < 1) {
        ctx.globalAlpha = 1 - lit;
        const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.75);
        g.addColorStop(0, "rgba(10,12,24,0)");
        g.addColorStop(1, "rgba(10,12,24,0.45)");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
        ctx.globalAlpha = 1;
      }
    },
    destroy() {
      tints.clear();
      flagCache.clear();
      bits.length = 0;
      sparks.length = 0;
    },
  };
};
