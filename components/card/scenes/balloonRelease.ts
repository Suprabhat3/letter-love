// Birthday scene — Balloon Release.
//
// A hilltop at golden hour. A bunch of balloons is tied to an old fence post,
// each carrying a kraft tag with a word of the sender's wish. The recipient
// lets them go one at a time; they rise, shrink into the distance and settle
// in a line across the sky until the whole wish reads there. The last balloon
// is too heavy to rise: it carries the envelope, and drifts down into two
// cupped hands.
//
// Everything on the hill is simulated in plate pixels (the painting's own
// coordinates) and drawn through the plate's cover-fit transform, so the
// balloons stay tied to the painted post whatever the screen does.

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

interface PlateDef {
  name: string;
  iw: number;
  ih: number;
  /** Where the strings leave the post. */
  knot: readonly [number, number];
  sun: readonly [number, number];
  /** The lowest sky the words may use. */
  skyBottom: number;
  /** Drawn width of one balloon cell (400 px in the sheet) while tied. */
  cell: number;
  /** Shortest and longest tether, knot to balloon. */
  lengths: readonly [number, number];
  /** The envelope resting on the grass: centre and width. */
  envelope: readonly [number, number, number];
  /** The wide plate only has a worn groove: code ties the twine round it. */
  wraps: boolean;
}

/**
 * Measured on the PNGs. The wide knot is the front of the worn groove; the
 * tall plate already has a painted rope wrapped round the post, and the
 * strings leave from its frayed knot on the right (not the anchors.md point,
 * which is the middle of the front wrap).
 */
const PLATES: Record<"wide" | "tall", PlateDef> = {
  wide: {
    name: "balloons/hill-wide",
    iw: 2400,
    ih: 1350,
    knot: [752, 884],
    sun: [2128, 838],
    skyBottom: 742,
    cell: 250,
    lengths: [300, 470],
    envelope: [968, 1080, 220],
    wraps: true,
  },
  tall: {
    name: "balloons/hill-tall",
    iw: 1350,
    ih: 2400,
    knot: [578, 1690],
    sun: [1190, 1561],
    skyBottom: 1250,
    cell: 290,
    lengths: [430, 650],
    envelope: [770, 1985, 250],
    wraps: false,
  },
};

/** balloons.webp: 8 cells of 400 × 560, knot tip at (200, 528). */
const CELL_W = 400;
const CELL_H = 560;
const KNOT_X = 200;
const KNOT_Y = 528;
const COLORS = ["#FF7A6B", "#FFB38A", "#FFDB70", "#A8C79A", "#8EC5E8", "#B9A2E0", "#F7A8C0", "#FFF1DA"];
const CREAM = 7;
/** tag.webp: 600 × 280, hole (159, 137), writing area (205, 57, 333, 163). */
const TAG_W = 600;
const TAG_H = 280;
const HOLE_X = 159;
const HOLE_Y = 137;
/** envelope.webp: 1200 × 860, string attaches at the top centre (600, 70). */
const ENV_RATIO = 860 / 1200;
const ENV_ANCHOR = (70 - 430) / 1200; // of the envelope's width, from its centre
/** hands-catch.webp: 2000 × 1400. The hollow both palms make (anchors.md says y 773, the heel line). */
const HANDS_W = 2000;
const HANDS_H = 1400;
const PALMS = { x: 1005, y: 680 };

const INK = "#4a3226";
const HAND_FONT = "lucy, 'Segoe Script', cursive";
const DEFAULT_WISH = "May this year be your best";
const PENTA = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51, 1567.98];
const MAX_BALLOONS = 8;
/** The letter balloon: its cell relative to a word balloon's, and its string in those cells. */
const LETTER_SIZE = 0.88;
const LETTER_ROPE = 0.82;

/** Rope nodes from the balloon's knot (0) to the free or tied end. The tag hangs on node TAG_NODE. */
const NODES = 10;
const TAG_NODE = 2;

/** Sky slot geometry, in sky-balloon cell widths (c). */
const TAG_SCALE_SKY = 1.45;
const TAG_SCALE_TIED = 0.8;
const SKY_SEG = 0.11;
/** A slot spans the balloon (±0.375c about its knot) and the tag hanging right of it. */
const TAG_RIGHT = ((575 - HOLE_X) / TAG_W) * TAG_SCALE_SKY;
const SLOT_W = 0.375 + Math.max(0.375, TAG_RIGHT) + 0.1;
const SLOT_SHIFT = (Math.max(0.375, TAG_RIGHT) - 0.375) / 2;
/** Balloon above the knot, the hang to the tag's hole, the tag below its hole, a gap. */
const ROW_H = 0.92 + SKY_SEG * TAG_NODE + ((256 - HOLE_Y) / TAG_W) * TAG_SCALE_SKY + 0.15;

type Beat = "tied" | "complete" | "flight" | "held";
type State = "tied" | "rising" | "sky" | "flight";

interface Balloon {
  text: string;
  /** Word order; -1 for the letter balloon. */
  order: number;
  letter: boolean;
  cell: number;
  /** Tied cell width relative to the plate's balloon cell. */
  size: number;
  phase: number;
  /** Tether length (plate px) while tied. */
  length: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  rotV: number;
  /** Depth scale: 1 on the hill, smaller in the sky, bigger when it comes to the hands. */
  k: number;
  state: State;
  startY: number;
  progress: number;
  settled: boolean;
  face: number;
  /** x, y, oldX, oldY for each rope node. */
  rope: Float32Array;
  tag: HTMLCanvasElement | null;
  squeakIn: number;
}

/** Up to eight balanced groups of 1–3 (or more, for a long wish) words. */
function groupWords(text: string): string[] {
  let words = text.split(/\s+/).filter(Boolean);
  if (words.length > 32) words = [...words.slice(0, 31), `${words[31]}…`];
  if (words.length <= MAX_BALLOONS) return words;
  const groups: string[] = [];
  const count = MAX_BALLOONS;
  let at = 0;
  for (let g = 0; g < count; g++) {
    const size = Math.floor(words.length / count) + (g < words.length % count ? 1 : 0);
    groups.push(words.slice(at, at + size).join(" "));
    at += size;
  }
  return groups;
}

export const createBalloonRelease: SceneFactory = (stage, io) => {
  const { ctx } = stage;
  const plates = { wide: painting(PLATES.wide.name), tall: painting(PLATES.tall.name) };
  const sheet = painting("balloons/balloons");
  const tagImage = painting("balloons/tag");
  const hands = painting("balloons/hands-catch");
  const envelope = painting("birthday-card/envelope");
  const random = mulberry32(hashString(`${io.seed}|balloons`));
  const reduced =
    typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

  io.sound.loadMusic(["balloons-bed", "balloons-reveal"]);
  io.sound.playMusic("balloons-bed", { fadeIn: 1.5 });

  // --- The balloons -------------------------------------------------------
  const words = groupWords(io.wish?.trim() || DEFAULT_WISH);
  const palette = [0, 1, 2, 3, 4, 5, 6];
  for (let i = palette.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [palette[i], palette[j]] = [palette[j], palette[i]];
  }
  // Tether lengths shuffled so neighbours in the sentence aren't neighbours in the bunch.
  const lengthOrder = words.map((_, i) => (words.length > 1 ? i / (words.length - 1) : 0.5));
  for (let i = lengthOrder.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [lengthOrder[i], lengthOrder[j]] = [lengthOrder[j], lengthOrder[i]];
  }

  function makeBalloon(text: string, order: number): Balloon {
    return {
      text,
      order,
      letter: order < 0,
      cell: order < 0 ? CREAM : palette[order % palette.length],
      size: order < 0 ? LETTER_SIZE : 0.94 + random() * 0.12,
      phase: random() * Math.PI * 2,
      length: 0,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      rot: 0,
      rotV: 0,
      k: 1,
      state: "tied",
      startY: 0,
      progress: 0,
      settled: false,
      face: 0,
      rope: new Float32Array(NODES * 4),
      tag: null,
      squeakIn: 0,
    };
  }
  const flock = words.map((word, i) => makeBalloon(word, i));
  const letter = makeBalloon("", -1);
  /** Draw order: the letter last (it is nearest). */
  const all = [...flock, letter];

  let shape: "wide" | "tall" | null = null;
  let plate = PLATES.wide;
  let warmed = false;
  let time = 0;
  let age = 0;
  let beat: Beat = "tied";
  let released = 0;
  let settledCount = 0;
  let idleTip = false;
  let heavyTipUntil = 0;
  let tiltK = 0;
  let glowK = 0;
  let flightAge = 0;
  let heldAge = 0;
  let finaleDone = false;
  let handDip = 0;
  let handDipV = 0;
  /** The envelope in plate px: centre, rotation, depth scale. */
  const env = { x: 0, y: 0, rot: -0.07, k: 1 };
  let restEnv = { x: 0, y: 0 };
  let riseEnv = { x: 0, y: 0 };
  let grab: {
    b: Balloon;
    sx: number;
    sy: number;
    px: number;
    py: number;
    lastY: number;
    lastT: number;
    vy: number;
    moved: number;
  } | null = null;

  const motes = Array.from({ length: 26 }, () => ({
    x: random(),
    y: 0.25 + random() * 0.75,
    speed: 0.004 + random() * 0.01,
    phase: random() * Math.PI * 2,
    size: 3 + random() * 5,
  }));

  // --- Tags: the tag painting with the words inked on, cached -------------
  let fontReady = false;
  let tagKey = "";
  void ensureFont(`60px ${HAND_FONT}`).then(() => {
    fontReady = true;
  });

  function inkTag(text: string) {
    const { canvas, ctx: c } = offscreen(TAG_W, TAG_H);
    if (tagImage.naturalWidth) c.drawImage(tagImage, 0, 0, TAG_W, TAG_H);
    else {
      c.fillStyle = "#d4a464";
      c.beginPath();
      c.moveTo(120, 60);
      c.lineTo(190, 28);
      c.lineTo(570, 28);
      c.lineTo(570, 250);
      c.lineTo(190, 250);
      c.lineTo(120, 216);
      c.closePath();
      c.fill();
      c.fillStyle = "#8a5a32";
      c.beginPath();
      c.arc(HOLE_X, HOLE_Y, 22, 0, Math.PI * 2);
      c.fill();
    }
    // The writing area, with a little breathing room.
    const ax = 216;
    const aw = 310;
    const cy = 139;
    const ah = 150;
    const parts = text.split(" ");
    let best = { px: 0, lines: [text] };
    for (let n = 1; n <= Math.min(3, parts.length); n++) {
      const lines: string[] = [];
      const per = Math.ceil(parts.length / n);
      for (let i = 0; i < parts.length; i += per) lines.push(parts.slice(i, i + per).join(" "));
      let px = Math.min(lines.length === 1 ? 118 : 100, (ah / lines.length) * 0.98);
      c.font = `${px}px ${HAND_FONT}`;
      const widest = Math.max(...lines.map((l) => c.measureText(l).width));
      if (widest > aw) px *= aw / widest;
      if (px > best.px * 1.08) best = { px, lines };
    }
    c.save();
    c.translate(ax + aw / 2, cy);
    c.rotate(-0.035);
    c.fillStyle = INK;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.font = `${best.px}px ${HAND_FONT}`;
    const lh = best.px * 1.0;
    best.lines.forEach((line, i) => {
      c.fillText(line, 0, (i - (best.lines.length - 1) / 2) * lh);
    });
    c.restore();
    return canvas;
  }

  function refreshTags() {
    const key = `${tagImage.naturalWidth}|${fontReady}`;
    if (key === tagKey) return;
    tagKey = key;
    for (const b of flock) b.tag = inkTag(b.text);
  }

  // --- The camera ---------------------------------------------------------
  function view() {
    const { w, h } = stage;
    const which: "wide" | "tall" = w / h >= 0.9 ? "wide" : "tall";
    const def = PLATES[which];
    const image = plates[which];
    const s = Math.max(w / def.iw, h / def.ih) * 1.06;
    const cam = camera(w, h, def, s);
    const left = cam.left + (reduced ? 0 : Math.sin(time * 0.06) * cam.drift);
    // Looking a little up once the wish is complete: the hill sinks.
    const top = cam.top + cam.tilt * easeInOut(tiltK);
    return { which, def, image, s, left, top };
  }

  /** The resting camera, how far it drifts sideways, and how far it tilts up at the end. */
  function camera(w: number, h: number, def: PlateDef, s: number) {
    const spareX = def.iw * s - w;
    const spareY = def.ih * s - h;
    const top = -spareY * 0.72;
    return {
      left: -spareX * 0.5,
      top,
      drift: Math.min(spareX * 0.08, w * 0.015),
      tilt: Math.min(spareY * 0.4, h * 0.04),
    };
  }
  type View = ReturnType<typeof view>;

  const toPlate = (v: View, x: number, y: number) => ({ x: (x - v.left) / v.s, y: (y - v.top) / v.s });

  /** Where each word's balloon knot settles in the sky (plate px), and the sky cell width. */
  let layoutKey = "";
  let layout: { c: number; slots: { x: number; y: number }[] } = { c: 1, slots: [] };
  function skyLayout(v: View) {
    const { w, h } = stage;
    const key = `${v.which}|${w}|${h}`;
    if (key === layoutKey) return layout;
    layoutKey = key;
    const { def, s } = v;
    // The resting camera, inset by the drift, so the slots never leave the screen.
    const cam = camera(w, h, def, s);
    const top0 = cam.top;
    const x0 = (-cam.left + cam.drift) / s;
    const x1 = (w - cam.left - cam.drift) / s;
    const y0 = -top0 / s;
    const y1 = (h - top0) / s;
    const mx = (x1 - x0) * 0.04;
    const regionL = x0 + mx;
    const regionR = x1 - mx;
    const regionT = y0 + (y1 - y0) * 0.035;
    // Keep the words clear of where the letter balloon floats once it is caught
    // (measured with the camera tilted up, as it will be by then).
    const pose = catchPose(def, s);
    const kEnd = pose.envW / (def.envelope[2] * s);
    const letterTop =
      pose.palmY -
      pose.envW * ENV_RATIO * 0.12 +
      ENV_ANCHOR * pose.envW -
      (LETTER_ROPE * 0.85 + 0.92) * LETTER_SIZE * def.cell * kEnd * s;
    const tiltedTop = cam.top + cam.tilt;
    const regionB = Math.min(
      def.skyBottom,
      y1 - (y1 - y0) * 0.3,
      (letterTop - tiltedTop) / s - def.cell * 0.15,
    );
    const availW = regionR - regionL;
    const availH = Math.max(regionB - regionT, (y1 - y0) * 0.25);
    const n = flock.length;
    const cMax = def.cell * 0.9;
    let rows = 1;
    let c = 0;
    for (let r = 1; r <= Math.min(4, n); r++) {
      const cols = Math.ceil(n / r);
      const fit = Math.min(availW / (cols * SLOT_W), availH / (r * ROW_H), cMax);
      if (fit > c * 1.04) {
        c = fit;
        rows = r;
      }
    }
    const rowH = ROW_H * c;
    const startY = regionT + Math.max(0, availH - rows * rowH) * 0.12;
    const cx = (regionL + regionR) / 2;
    const slots: { x: number; y: number }[] = [];
    for (let r = 0; r < rows; r++) {
      const count = Math.floor(n / rows) + (r < n % rows ? 1 : 0);
      for (let j = 0; j < count; j++) {
        const centre = cx + (j - (count - 1) / 2) * SLOT_W * c;
        slots.push({ x: centre - SLOT_SHIFT * c, y: startY + r * rowH + 0.97 * c });
      }
    }
    layout = { c, slots };
    return layout;
  }

  // --- Placement ----------------------------------------------------------
  function envAnchor() {
    const width = plate.envelope[2] * env.k;
    const dy = ENV_ANCHOR * width;
    return { x: env.x - Math.sin(env.rot) * dy, y: env.y + Math.cos(env.rot) * dy };
  }

  function resetRope(b: Balloon, ax: number, ay: number) {
    for (let i = 0; i < NODES; i++) {
      const u = i / (NODES - 1);
      const x = lerp(b.x, ax, u);
      const y = lerp(b.y, ay, u);
      b.rope[i * 4] = x;
      b.rope[i * 4 + 1] = y;
      b.rope[i * 4 + 2] = x;
      b.rope[i * 4 + 3] = y;
    }
  }

  function place() {
    const [kx, ky] = plate.knot;
    const [l0, l1] = plate.lengths;
    flock.forEach((b, i) => {
      b.length = lerp(l0, l1, lengthOrder[i]);
      const a = lerp(-0.45, 0.8, flock.length > 1 ? i / (flock.length - 1) : 0.5) + (random() - 0.5) * 0.15;
      b.x = kx + Math.sin(a) * b.length;
      b.y = ky - Math.cos(a) * b.length;
      resetRope(b, kx, ky);
    });
    restEnv = { x: plate.envelope[0], y: plate.envelope[1] };
    env.x = restEnv.x;
    env.y = restEnv.y;
    letter.length = plate.cell * LETTER_SIZE * LETTER_ROPE;
    const anchor = envAnchor();
    letter.x = anchor.x + plate.cell * 0.15;
    letter.y = anchor.y - letter.length;
    resetRope(letter, anchor.x, anchor.y);
  }

  /** The screen changed orientation: carry everything across to the other plate. */
  function remap(from: PlateDef, to: PlateDef) {
    const ratio = to.cell / from.cell;
    const mx = (x: number) => to.knot[0] + (x - from.knot[0]) * ratio;
    const my = (y: number) => to.knot[1] + (y - from.knot[1]) * ratio;
    for (const b of all) {
      b.x = mx(b.x);
      b.y = my(b.y);
      b.vx *= ratio;
      b.vy *= ratio;
      b.startY = my(b.startY);
      if (b.state === "tied" && !b.letter) {
        const [l0, l1] = to.lengths;
        b.length = lerp(l0, l1, (b.length - from.lengths[0]) / (from.lengths[1] - from.lengths[0]));
      }
      for (let i = 0; i < NODES; i++) {
        b.rope[i * 4] = mx(b.rope[i * 4]);
        b.rope[i * 4 + 1] = my(b.rope[i * 4 + 1]);
        b.rope[i * 4 + 2] = mx(b.rope[i * 4 + 2]);
        b.rope[i * 4 + 3] = my(b.rope[i * 4 + 3]);
      }
    }
    letter.length = to.cell * LETTER_SIZE * LETTER_ROPE;
    restEnv = { x: to.envelope[0], y: to.envelope[1] };
    riseEnv = { x: mx(riseEnv.x), y: my(riseEnv.y) };
    if (beat === "tied" || beat === "complete") {
      env.x = restEnv.x;
      env.y = restEnv.y;
    } else {
      env.x = mx(env.x);
      env.y = my(env.y);
    }
  }

  // --- Physics ------------------------------------------------------------
  function wind(b: Balloon, t: number) {
    const gust = Math.pow(Math.max(0, Math.sin(t * 0.21 + 1.3)), 3) * 70;
    return (
      28 +
      gust +
      Math.sin(t * 0.8 + b.phase) * 42 +
      Math.sin(t * 1.9 + b.phase * 2) * 20 +
      Math.sin(t * 0.37 + b.phase * 3) * 26
    );
  }

  /** Body centre: half a cell above the knot, along the balloon's axis. */
  function body(b: Balloon) {
    const c = plate.cell * b.size * b.k;
    return { x: b.x + Math.sin(b.rot) * c * 0.5, y: b.y - Math.cos(b.rot) * c * 0.5, r: c * 0.37 };
  }

  function stepRope(b: Balloon, dt: number, seg: number, tied: boolean, ax: number, ay: number, windX: number) {
    const r = b.rope;
    const last = NODES - 1;
    const g = 650;
    const dt2 = dt * dt;
    r[0] = b.x;
    r[1] = b.y;
    r[2] = b.x;
    r[3] = b.y;
    for (let i = 1; i < NODES; i++) {
      if (tied && i === last) continue;
      const o = i * 4;
      const x = r[o];
      const y = r[o + 1];
      const vx = (x - r[o + 2]) * 0.985;
      const vy = (y - r[o + 3]) * 0.985;
      r[o + 2] = x;
      r[o + 3] = y;
      r[o] = x + vx + windX * 0.35 * dt2;
      r[o + 1] = y + vy + g * dt2;
    }
    if (tied) {
      const o = last * 4;
      r[o] = ax;
      r[o + 1] = ay;
      r[o + 2] = ax;
      r[o + 3] = ay;
    }
    for (let it = 0; it < 8; it++) {
      for (let i = 0; i < last; i++) {
        const a = i * 4;
        const c = a + 4;
        const dx = r[c] - r[a];
        const dy = r[c + 1] - r[a + 1];
        const d = Math.hypot(dx, dy) || 0.0001;
        const wa = i === 0 ? 0 : 1;
        const wb = tied && i + 1 === last ? 0 : 1;
        const sum = wa + wb;
        if (!sum) continue;
        const diff = (d - seg) / d / sum;
        r[a] += dx * diff * wa;
        r[a + 1] += dy * diff * wa;
        r[c] -= dx * diff * wb;
        r[c + 1] -= dy * diff * wb;
      }
    }
  }

  /** The tether: the balloon can drift closer to its anchor, never further than the string. */
  function tether(b: Balloon, ax: number, ay: number, length: number) {
    const dx = b.x - ax;
    const dy = b.y - ay;
    const d = Math.hypot(dx, dy);
    if (d <= length || d === 0) return;
    const nx = dx / d;
    const ny = dy / d;
    b.x = ax + nx * length;
    b.y = ay + ny * length;
    const out = b.vx * nx + b.vy * ny;
    if (out > 0) {
      // A little snap back along the string: the tug.
      b.vx -= nx * out * 1.15;
      b.vy -= ny * out * 1.15;
    }
  }

  function step(dt: number, v: View) {
    const t = time;
    const [kx, ky] = plate.knot;
    const lay = skyLayout(v);
    const visTop = -v.top / v.s;
    const pointer = grab ? toPlate(v, grab.px, grab.py) : null;

    // Separation: balloons on the hill (and on their way up) jostle, never stack.
    for (let i = 0; i < all.length; i++) {
      const a = all[i];
      if (a.state === "sky" || a.state === "flight") continue;
      const pa = body(a);
      for (let j = i + 1; j < all.length; j++) {
        const b = all[j];
        if (b.state === "sky" || b.state === "flight") continue;
        const pb = body(b);
        const dx = pb.x - pa.x;
        const dy = pb.y - pa.y;
        const d = Math.hypot(dx, dy) || 0.001;
        const min = (pa.r + pb.r) * 0.92;
        if (d >= min) continue;
        const nx = dx / d;
        const ny = dy / d;
        const push = (min - d) * 22 * dt;
        a.vx -= nx * push;
        a.vy -= ny * push;
        b.vx += nx * push;
        b.vy += ny * push;
        const closing = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
        if (closing > plate.cell * 0.35 && a.squeakIn <= 0 && b.squeakIn <= 0 && random() < 0.5) {
          io.sound.squeak(0.025 + random() * 0.02);
          a.squeakIn = b.squeakIn = 1.2;
        }
      }
    }

    for (const b of all) {
      b.squeakIn -= dt;
      const wx = wind(b, t);
      let ax = 0;
      let ay = 0;
      let anchor: { x: number; y: number } | null = null;
      let length = 0;
      let seg = 0;

      if (b.state === "tied") {
        if (b.letter) {
          anchor = envAnchor();
          length = b.length;
          ax = wx * 0.35 - b.vx * 2;
          ay = -170 - b.vy * 2 + Math.sin(t * 0.9 + b.phase) * 25;
        } else {
          anchor = { x: kx, y: ky };
          // Never so long the balloon is out of the top of the frame.
          length = Math.max(
            b.length * 0.45,
            Math.min(b.length, ky - visTop - plate.cell * b.size * 1.02 - 20),
          );
          ax = wx - b.vx * 1.4;
          ay = -300 - b.vy * 1.4 + Math.sin(t * 1.3 + b.phase) * 34;
        }
        if (grab?.b === b && pointer) {
          const c = body(b);
          ax = (pointer.x - c.x) * 10 - b.vx * 2.5;
          ay = (pointer.y - c.y) * 10 - b.vy * 2.5;
        }
        seg = length / (NODES - 1);
      } else if (b.state === "rising" || b.state === "sky") {
        const slot = lay.slots[b.order] ?? { x: kx, y: visTop + 200 };
        const kSky = lay.c / (plate.cell * b.size);
        if (b.state === "rising") {
          const span = Math.max(1, b.startY - slot.y);
          b.progress = Math.max(b.progress, clamp((b.startY - b.y) / span));
          ax = (slot.x - b.x) * 0.9 * (0.3 + b.progress) - b.vx * 0.9 + wx * 0.35;
          ay = -330 - b.vy * 1.25;
          if (b.y < slot.y + lay.c * 0.45) b.state = "sky";
        } else {
          b.progress = Math.min(1, b.progress + dt * 1.2);
          const bobX = reduced ? 0 : Math.sin(t * 0.6 + b.phase) * lay.c * 0.025;
          const bobY = reduced ? 0 : Math.sin(t * 0.9 + b.phase * 1.7) * lay.c * 0.035;
          ax = (slot.x + bobX - b.x) * 4 - b.vx * 3.1 + wx * 0.08;
          ay = (slot.y + bobY - b.y) * 4 - b.vy * 3.1;
          if (
            !b.settled &&
            Math.hypot(slot.x - b.x, slot.y - b.y) < lay.c * 0.08 &&
            Math.hypot(b.vx, b.vy) < lay.c * 0.25
          ) {
            b.settled = true;
            io.sound.note(PENTA[Math.min(PENTA.length - 1, settledCount)], 0.07);
            settledCount++;
          }
        }
        b.k = lerp(1, kSky, easeInOut(b.progress));
        b.face = Math.min(1, b.face + dt * (b.state === "sky" ? 1.4 : 0.5 * b.progress));
        seg = lerp(b.length / (NODES - 1), SKY_SEG * lay.c, easeOutCubic(b.progress));
      } else {
        // The letter on its way to the hands: tied to the moving envelope.
        anchor = envAnchor();
        length = b.length * env.k * lerp(1, 0.85, clamp(flightAge / 4));
        ax = wx * 0.3 * env.k - b.vx * 2.2;
        ay = -260 * env.k - b.vy * 2.2;
        b.k = env.k;
        seg = length / (NODES - 1);
      }

      b.vx += ax * dt;
      b.vy += ay * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (anchor) tether(b, anchor.x, anchor.y, length);

      // The balloon leans along its string, with a little inertia.
      const r = b.rope;
      const sx = r[0] - r[4];
      const sy = r[5] - r[1];
      const lean = sy > 0.5 ? clamp(Math.atan2(sx, sy), -0.6, 0.6) : 0;
      const target = b.state === "sky" ? lean * 0.5 : lean * 0.85;
      b.rotV += ((target - b.rot) * 18 - b.rotV * 4.5) * dt;
      b.rot += b.rotV * dt;

      const tied = b.state === "tied" || b.state === "flight";
      stepRope(b, dt, seg, tied, anchor?.x ?? 0, anchor?.y ?? 0, wx);
    }
  }

  // --- Beats --------------------------------------------------------------
  function release(b: Balloon) {
    if (b.state !== "tied") return;
    if (b.letter) {
      if (beat !== "complete") {
        // Too heavy to go first: a tug, and a word about it.
        b.vy -= plate.cell * 0.9;
        io.sound.squeak(0.04);
        io.hint("That one's heavy… the words go first");
        heavyTipUntil = time + 2.6;
        return;
      }
      untieLetter();
      return;
    }
    b.state = "rising";
    b.startY = b.y;
    b.progress = 0;
    b.vy -= 160;
    b.vx += 30;
    // The string slips from the knot: the loose end flicks up a little.
    const o = (NODES - 1) * 4;
    b.rope[o + 3] += 6;
    io.sound.untie();
    if (random() < 0.5) io.sound.squeak(0.03);
    released++;
  }

  function untieLetter() {
    if (letter.state !== "tied") return;
    letter.state = "flight";
    beat = "flight";
    flightAge = 0;
    riseEnv = { x: restEnv.x - plate.cell * 0.1, y: restEnv.y - plate.cell * 1.05 };
    io.sound.untie();
    io.hint("");
  }

  function nextWord() {
    let next: Balloon | null = null;
    for (const b of flock) if (b.state === "tied" && (!next || b.order < next.order)) next = b;
    return next;
  }

  /** The palms on screen, the hands' drawn width, and the envelope's width when held. */
  function catchPose(def: PlateDef, s: number) {
    const { w, h } = stage;
    // Bigger than it looked on the grass if there's room (it is coming
    // closer), but never so big the letter balloon climbs into the words.
    const width = Math.min(
      Math.max(Math.min(w * 0.95, h * 0.6), (def.envelope[2] * s * 1.2) / 0.33),
      h * 0.55,
    );
    const hs = width / HANDS_W;
    const y = h - HANDS_H * hs + 4;
    return {
      hs,
      x: w / 2 - PALMS.x * hs,
      y,
      palmX: w / 2,
      palmY: y + PALMS.y * hs,
      envW: width * 0.33,
    };
  }

  const FLIGHT_RISE = reduced ? 0.6 : 1.4;
  const FLIGHT_GLIDE = reduced ? 2.4 : 4.4;

  function flyEnvelope(dt: number, v: View) {
    const pose = catchPose(v.def, v.s);
    const kEnd = pose.envW / (plate.envelope[2] * v.s);
    const kRise = Math.min(0.85, kEnd * 0.7);
    const envH = pose.envW * ENV_RATIO;
    const target = toPlate(v, pose.palmX, pose.palmY - envH * 0.12 + handDip);
    if (beat === "flight") {
      flightAge += dt;
      if (flightAge < FLIGHT_RISE) {
        const e = easeOutCubic(flightAge / FLIGHT_RISE);
        env.x = lerp(restEnv.x, riseEnv.x, e) + Math.sin(flightAge * 2.2) * plate.cell * 0.04 * e;
        env.y = lerp(restEnv.y, riseEnv.y, e);
        env.rot = lerp(-0.07, 0.05, e);
        // Rising, it goes a little further away first.
        env.k = lerp(1, kRise, e);
      } else {
        const q = clamp((flightAge - FLIGHT_RISE) / FLIGHT_GLIDE);
        const e = easeInOut(q);
        // Perspective: it grows the way something does as it comes to you.
        env.k = 1 / lerp(1 / kRise, 1 / kEnd, e);
        const sway = reduced ? 0 : Math.sin(q * Math.PI * 2.5) * (1 - e) * plate.cell * 0.5;
        env.x = lerp(riseEnv.x, target.x, e) + sway;
        env.y = lerp(riseEnv.y, target.y, e);
        env.rot = reduced ? -0.03 : lerp(0.05, -0.03, e) + Math.cos(q * Math.PI * 2.5) * 0.12 * (1 - e);
        if (q >= 1) {
          beat = "held";
          heldAge = 0;
          handDipV = pose.envW * 0.5;
          io.sound.chime();
        }
      }
    } else {
      env.k = kEnd;
      env.x = target.x;
      env.y = target.y;
      env.rot = -0.03;
    }
  }

  // --- Drawing ------------------------------------------------------------
  function drawString(b: Balloon, lw: number, alpha: number) {
    const r = b.rope;
    const curl = plate.cell * b.size * b.k * 0.012;
    ctx.beginPath();
    let px = r[0];
    let py = r[1];
    ctx.moveTo(px, py);
    for (let i = 1; i < NODES; i++) {
      const x = r[i * 4];
      const y = r[i * 4 + 1];
      const dx = x - px;
      const dy = y - py;
      const d = Math.hypot(dx, dy) || 1;
      const off = i < NODES - 1 ? Math.sin(i * 1.9 + b.phase) * curl : 0;
      const cx = x - (dy / d) * off;
      const cy = y + (dx / d) * off;
      if (i < NODES - 1) {
        const nx = r[(i + 1) * 4];
        const ny = r[(i + 1) * 4 + 1];
        ctx.quadraticCurveTo(cx, cy, (cx + nx) / 2, (cy + ny) / 2);
      } else ctx.lineTo(x, y);
      px = x;
      py = y;
    }
    ctx.globalAlpha = alpha * 0.32;
    ctx.strokeStyle = "#5a3d24";
    ctx.lineWidth = lw * 1.9;
    ctx.stroke();
    ctx.globalAlpha = alpha * 0.95;
    ctx.strokeStyle = "#fff8ec";
    ctx.lineWidth = lw;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  function drawBalloon(b: Balloon) {
    const c = plate.cell * b.size * b.k;
    const sc = c / CELL_W;
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.rot);
    if (sheet.naturalWidth) {
      ctx.drawImage(sheet, b.cell * CELL_W, 0, CELL_W, CELL_H, -KNOT_X * sc, -KNOT_Y * sc, CELL_W * sc, CELL_H * sc);
    } else {
      ctx.fillStyle = COLORS[b.cell];
      ctx.beginPath();
      ctx.ellipse(0, -c * 0.5, c * 0.37, c * 0.44, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawTag(b: Balloon, glowing: number) {
    if (!b.tag) return;
    const r = b.rope;
    const o = TAG_NODE * 4;
    const hx = r[o];
    const hy = r[o + 1];
    const dx = r[o + 4] - r[o - 4];
    const dy = r[o + 5] - r[o - 3];
    const lean = dy > 0.5 ? clamp(Math.atan2(-dx, dy), -0.6, 0.6) : 0;
    const f = easeInOut(b.face);
    const tiedRot = lean * 0.5 + 0.12 + (reduced ? 0 : Math.sin(time * 1.1 + b.phase) * 0.1);
    const rot = lerp(tiedRot, reduced ? 0 : Math.sin(time * 0.7 + b.phase) * 0.025, f);
    // A tag on a string turns slowly about it; in the sky it squares up to read.
    const twist = lerp(0.74 + 0.26 * Math.sin(time * 0.7 + b.phase * 2), 1, f);
    const width = plate.cell * b.size * b.k * lerp(TAG_SCALE_TIED, TAG_SCALE_SKY, f);
    const s = width / TAG_W;
    if (glowing > 0.01) {
      const gx = hx + ((371 - HOLE_X) * s) * Math.cos(rot);
      const gy = hy + ((371 - HOLE_X) * s) * Math.sin(rot);
      ctx.globalCompositeOperation = "lighter";
      stamp(ctx, glow("#fff0c4", 0.3), gx, gy, width * 1.7, glowing);
      ctx.globalCompositeOperation = "source-over";
    }
    ctx.save();
    ctx.translate(hx, hy);
    ctx.rotate(rot);
    ctx.scale(s * twist, s);
    ctx.drawImage(b.tag, -HOLE_X, -HOLE_Y);
    ctx.restore();
  }

  function drawTwine(lw: number) {
    if (!plate.wraps) return;
    // Three turns of twine in the post's worn groove, and the knot.
    const [kx, ky] = plate.knot;
    const cx = 750;
    for (let i = 0; i < 3; i++) {
      const y = ky - 16 + i * 6;
      ctx.beginPath();
      ctx.ellipse(cx, y, 95 - i, 9, 0.02, 0.05, Math.PI - 0.05);
      ctx.strokeStyle = "rgba(70,48,28,0.55)";
      ctx.lineWidth = Math.max(7, lw * 3);
      ctx.stroke();
      ctx.strokeStyle = i === 1 ? "#e6cf9c" : "#d9bd85";
      ctx.lineWidth = Math.max(4.5, lw * 2);
      ctx.stroke();
    }
    ctx.fillStyle = "#cfb07a";
    ctx.beginPath();
    ctx.ellipse(kx, ky - 4, 11, 8, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(70,48,28,0.6)";
    ctx.lineWidth = 2.5;
    ctx.stroke();
    // Two loose ends.
    ctx.strokeStyle = "#d9bd85";
    ctx.lineWidth = Math.max(4, lw * 1.8);
    ctx.beginPath();
    ctx.moveTo(kx - 4, ky);
    ctx.quadraticCurveTo(kx - 10, ky + 18, kx - 4, ky + 30);
    ctx.moveTo(kx + 4, ky);
    ctx.quadraticCurveTo(kx + 14, ky + 14, kx + 12, ky + 26);
    ctx.stroke();
  }

  function drawEnvelope() {
    const width = plate.envelope[2] * env.k;
    const height = width * ENV_RATIO;
    if (beat === "tied" || beat === "complete" || (beat === "flight" && flightAge < FLIGHT_RISE)) {
      // Its shadow on the grass, fading as it lifts.
      const lift = beat === "flight" ? easeOutCubic(flightAge / FLIGHT_RISE) : 0;
      ctx.save();
      ctx.translate(restEnv.x, restEnv.y + height * 0.42);
      ctx.scale(1, 0.22);
      stamp(ctx, glow("#3a2a10", 0.5), 0, 0, width * (1.2 + lift * 0.4), 0.45 * (1 - lift));
      ctx.restore();
    }
    ctx.save();
    ctx.translate(env.x, env.y);
    ctx.rotate(env.rot);
    if (envelope.naturalWidth) ctx.drawImage(envelope, -width / 2, -height / 2, width, height);
    else {
      ctx.fillStyle = "#f6ead2";
      ctx.fillRect(-width * 0.46, -height * 0.42, width * 0.92, height * 0.84);
      ctx.fillStyle = "#b8343a";
      ctx.beginPath();
      ctx.arc(0, 0, width * 0.08, 0, Math.PI * 2);
      ctx.fill();
    }
    // The low sun, warm on the paper.
    ctx.globalCompositeOperation = "soft-light";
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = "#ffb455";
    ctx.fillRect(-width * 0.455, -height * 0.42, width * 0.91, height * 0.84);
    ctx.restore();
  }

  function drawPlate(v: View) {
    const { w, h } = stage;
    if (v.image.naturalWidth) {
      ctx.drawImage(v.image, v.left, v.top, v.def.iw * v.s, v.def.ih * v.s);
      return;
    }
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, "#9CC3DA");
    sky.addColorStop(0.45, "#F7C873");
    sky.addColorStop(0.6, "#F29E6B");
    sky.addColorStop(0.64, "#9AAE5A");
    sky.addColorStop(1, "#6E7F3A");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);
  }

  function drawHands(v: View) {
    if (beat !== "flight" && beat !== "held") return;
    const q = beat === "held" ? 1 : clamp((flightAge - FLIGHT_RISE) / FLIGHT_GLIDE);
    const rise = easeOutCubic(clamp((q - 0.4) / 0.6));
    if (rise <= 0) return;
    const pose = catchPose(v.def, v.s);
    const height = HANDS_H * pose.hs;
    const y = pose.y + (1 - rise) * (height + 20) + handDip;
    if (hands.naturalWidth) ctx.drawImage(hands, pose.x, y, HANDS_W * pose.hs, height);
  }

  // --- The loop -----------------------------------------------------------
  io.hint("Let the balloons go, one at a time");

  function hitTest(sx: number, sy: number): Balloon | null {
    const v = view();
    const p = toPlate(v, sx, sy);
    const slack = 14 / v.s;
    // Front-most first.
    for (let i = all.length - 1; i >= 0; i--) {
      const b = all[i];
      if (b.state !== "tied") continue;
      const c = body(b);
      if (Math.hypot(p.x - c.x, p.y - c.y) < c.r * 1.2 + slack * 0.5) return b;
    }
    for (let i = all.length - 1; i >= 0; i--) {
      const b = all[i];
      if (b.state !== "tied") continue;
      const r = b.rope;
      for (let n = 1; n < NODES; n++) {
        if (Math.hypot(p.x - r[n * 4], p.y - r[n * 4 + 1]) < slack + plate.cell * 0.06) return b;
      }
      // The tag.
      const width = plate.cell * b.size * TAG_SCALE_TIED;
      const tx = r[TAG_NODE * 4] + width * 0.35;
      const ty = r[TAG_NODE * 4 + 1];
      if (!b.letter && Math.abs(p.x - tx) < width * 0.45 && Math.abs(p.y - ty) < width * 0.25) return b;
    }
    if (beat === "complete") {
      // The envelope on the grass unties the letter too.
      if (Math.hypot(p.x - env.x, p.y - env.y) < plate.envelope[2] * 0.6) return letter;
    }
    return null;
  }

  return {
    down(x, y) {
      const b = hitTest(x, y);
      if (!b) return;
      grab = { b, sx: x, sy: y, px: x, py: y, lastY: y, lastT: performance.now() / 1000, vy: 0, moved: 0 };
      if (!b.letter) io.sound.squeak(0.02);
    },
    move(x, y, _e, pressed) {
      if (!grab || !pressed) return;
      const now = performance.now() / 1000;
      const dt = Math.max(1 / 240, now - grab.lastT);
      grab.vy = lerp(grab.vy, (y - grab.lastY) / dt, 0.5);
      grab.lastY = y;
      grab.lastT = now;
      grab.px = x;
      grab.py = y;
      grab.moved = Math.max(grab.moved, Math.hypot(x - grab.sx, y - grab.sy));
    },
    up() {
      if (!grab) return;
      const g = grab;
      grab = null;
      const tap = g.moved < 12;
      const flick = g.vy < -350 || g.py - g.sy < -40;
      if (tap || flick) release(g.b);
    },
    key() {
      if (beat === "tied") {
        const b = nextWord();
        if (b) release(b);
      } else if (beat === "complete") untieLetter();
    },
    destroy() {
      grab = null;
    },
    frame(dt) {
      time += dt;
      age += dt;
      const { w, h } = stage;
      let v = view();
      if (shape !== v.which) {
        const before = shape;
        shape = v.which;
        const from = plate;
        plate = v.def;
        if (before) remap(from, plate);
        else place();
        layoutKey = "";
      }
      refreshTags();
      if (!warmed) {
        warmed = true;
        for (let i = 0; i < 150; i++) {
          time += 1 / 60;
          step(1 / 60, v);
        }
        time -= 150 / 60;
      }

      // Beats.
      if (beat === "tied") {
        if (!idleTip && released === 0 && age > 9) {
          idleTip = true;
          io.hint("Tap a balloon, or flick it up, to untie it");
        }
        if (heavyTipUntil && time > heavyTipUntil) {
          heavyTipUntil = 0;
          io.hint("Let the balloons go, one at a time");
        }
        if (settledCount >= flock.length) {
          beat = "complete";
          age = 0;
          io.sound.playMusic("balloons-reveal", { crossfade: 1.5 });
          io.sound.twinkle(783.99);
          io.hint("One left…");
        }
      } else if (beat === "complete") {
        if (age > 3.2) untieLetter();
      } else if (beat === "held") {
        heldAge += dt;
        if (!finaleDone && heldAge > 1) {
          finaleDone = true;
          io.finale();
        }
      }
      if (beat !== "tied") {
        tiltK = reduced ? 0 : Math.min(1, tiltK + dt / 2.6);
        glowK = Math.min(1, glowK + dt / 1.8);
      }
      handDipV += (-handDip * 90 - handDipV * 11) * dt;
      handDip += handDipV * dt;

      v = view();
      if (beat === "flight" || beat === "held") flyEnvelope(dt, v);
      const sub = dt > 1 / 45 ? 2 : 1;
      for (let i = 0; i < sub; i++) step(dt / sub, v);

      // The hill.
      drawPlate(v);
      ctx.save();
      ctx.translate(v.left, v.top);
      ctx.scale(v.s, v.s);
      // The sun's warmth, breathing a little.
      ctx.globalCompositeOperation = "lighter";
      stamp(
        ctx,
        glow("#ffd790", 0.25),
        plate.sun[0],
        plate.sun[1],
        plate.iw * 0.32,
        0.22 + (reduced ? 0 : Math.sin(time * 0.5) * 0.04),
      );
      ctx.globalCompositeOperation = "source-over";

      const lw = Math.max(2.4, 1.1 / v.s);
      // The sky first (further away), then the bunch on the post.
      const glowing = glowK * (0.3 + (reduced ? 0 : Math.sin(time * 1.2) * 0.06));
      for (const b of flock) {
        if (b.state !== "sky" && b.state !== "rising") continue;
        drawString(b, Math.max(lw * b.k, 0.9 / v.s), lerp(1, 0.7, b.face));
        drawBalloon(b);
        drawTag(b, b.settled ? glowing : 0);
      }
      for (const b of flock) {
        if (b.state !== "tied") continue;
        drawString(b, lw, 1);
      }
      drawTwine(lw);
      for (const b of flock) {
        if (b.state !== "tied") continue;
        drawBalloon(b);
        drawTag(b, 0);
      }
      ctx.restore();

      // Golden dust in the low light.
      ctx.globalCompositeOperation = "lighter";
      const mote = glow("#fff1c4", 0.3);
      for (const m of motes) {
        const x = ((m.x + (reduced ? 0 : time * m.speed)) % 1) * w + Math.sin(time * 0.4 + m.phase) * 12;
        const y = m.y * h + Math.sin(time * 0.3 + m.phase * 2) * 18;
        stamp(ctx, mote, x, y, m.size * 2.2, 0.16 + Math.sin(time * 1.3 + m.phase) * 0.1);
      }
      ctx.globalCompositeOperation = "source-over";

      // The hands, then the letter in front of everything.
      drawHands(v);
      ctx.save();
      ctx.translate(v.left, v.top);
      ctx.scale(v.s, v.s);
      drawString(letter, Math.max(lw, lw * letter.k * 0.8), 1);
      drawEnvelope();
      drawBalloon(letter);
      ctx.restore();
    },
  };
};
