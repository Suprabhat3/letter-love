// The map of "The Whole City": one zigzag street, the houses around it, and
// which of them turn out to be a Christmas tree.
//
// World units: x to the right, y up the screen. The art is isometric, so the
// "ground" is already flat on this plane; a building is a sprite standing on
// the lowest corner of its footprint.

/** How steeply streets climb. Matches the painted bases (a little under 2:1). */
export const SLOPE = 0.46;

export interface XY {
  x: number;
  y: number;
}

const TURNS = [-3, 3, -2, 2, -1, 1, 0];

export const ROUTE: XY[] = [];
for (const x of TURNS) {
  const last = ROUTE.at(-1);
  ROUTE.push({ x, y: last ? last.y + Math.abs(x - last.x) * SLOPE : 0 });
}
export const TOP = ROUTE.at(-1)!.y;

const STRETCH = Math.hypot(1, SLOPE);
/** Distance from the start to each turn. */
const MILES = ROUTE.reduce<number[]>((out, p, i) => {
  out.push(i ? out[i - 1] + Math.abs(p.x - ROUTE[i - 1].x) * STRETCH : 0);
  return out;
}, []);
export const LENGTH = MILES.at(-1)!;

export function legAt(s: number) {
  let i = 0;
  while (i < MILES.length - 2 && s >= MILES[i + 1]) i++;
  return i;
}

/** Where the street is after `s`, and which way it runs (+1 up-right, -1 up-left). */
export function along(s: number, side = 0) {
  const i = legAt(s);
  const a = ROUTE[i];
  const dir = Math.sign(ROUTE[i + 1].x - a.x);
  const d = Math.max(0, Math.min(LENGTH, s)) - MILES[i];
  return {
    x: a.x + (dir * d) / STRETCH + side * SLOPE,
    y: a.y + (d * SLOPE) / STRETCH - side * dir,
    dir,
    leg: i,
  };
}

// ---------------------------------------------------------------------------
// Buildings
// ---------------------------------------------------------------------------

export type Art = "home-a" | "home-b" | "home-c" | "home-d" | "home-e" | "cinema" | "bakery" | "bus-stop" | "billboard" | "tower";
/** Column order in far.webp. */
export const ART: readonly Art[] = ["home-a", "home-b", "home-c", "cinema", "bakery", "bus-stop", "billboard", "tower", "home-d", "home-e"];

export interface Sheet {
  /** Height of the sheet, in sheet widths. */
  h: number;
  /** The base's lowest corner, and the highest painted pixel, in sheet widths. */
  foot: number;
  top: number;
  /** Width of the painted base, in sheet widths. */
  base: number;
}

const sheet = (h: number, foot: number, top: number, left: number, right: number): Sheet => ({
  h: h / 1200,
  foot: foot / 1200,
  top: top / 1200,
  base: (right - left) / 1200,
});

export const SHEETS: Record<Art, Sheet> = {
  "home-a": sheet(1600, 1535, 69, 250, 1014),
  "home-b": sheet(1600, 1535, 116, 65, 1134),
  "home-c": sheet(1600, 1535, 69, 116, 1083),
  "home-d": sheet(1600, 1534, 319, 254, 1138),
  "home-e": sheet(1600, 1534, 354, 287, 1144),
  cinema: sheet(1600, 1535, 343, 270, 1141),
  bakery: sheet(1600, 1535, 69, 77, 1126),
  "bus-stop": sheet(1600, 1535, 289, 216, 1144),
  billboard: sheet(1600, 1535, 69, 121, 1079),
  tower: sheet(1800, 1727, 78, 349, 851),
};

// ---------------------------------------------------------------------------
// The small things along the street
// ---------------------------------------------------------------------------

export type Thing = "chai-stall" | "lamp" | "tree" | "dog" | "family";

/** Height of each sheet, and where its feet are, in sheet widths. */
export const THINGS: Record<Thing, { h: number; foot: number; mid: number }> = {
  "chai-stall": { h: 1, foot: 0.93, mid: 0.5 },
  lamp: { h: 2.5, foot: 2.37, mid: 0.5 },
  tree: { h: 1.25, foot: 1.18, mid: 0.484 },
  dog: { h: 500 / 600, foot: 0.74, mid: 0.5 },
  family: { h: 1, foot: 0.83, mid: 0.5 },
};

export interface Prop {
  thing: Thing;
  x: number;
  y: number;
  /** Width of the whole sheet, in units. */
  w: number;
  flip: boolean;
  r: number;
  lit: number;
}

/** A blank sign's corners on the 1200 px sheet, clockwise from top left. */
export type Quad = readonly (readonly [number, number])[];

export interface SignSpot {
  art: Art;
  quad: Quad;
  /** Distance along the route at which the sign is dead ahead. */
  at: number;
  /** The panel's middle, in world units, and its width. */
  x: number;
  y: number;
  width: number;
  flip: boolean;
}

export interface Building {
  art: Art;
  /** The lowest corner of the base. */
  x: number;
  y: number;
  /** Width of the whole sheet, in units. */
  w: number;
  flip: boolean;
  /** What it becomes from above: 0 city, 1 tree, 2 trunk. */
  part: 0 | 1 | 2;
  /** Index into the sender's signs, or -1. */
  sign: number;
  /** Per-building randomness, 0..1. */
  r: number;
  /** Scene seconds at which its lights came on. */
  lit: number;
}

const SIGNS: { art: Art; quad: Quad; leg: number; x: number; base: number; flip?: boolean }[] = [
  { art: "cinema", leg: 0, x: -0.5, base: 1, quad: [[629, 1021], [1124, 850], [1124, 1013], [629, 1204]] },
  { art: "bakery", leg: 1, x: 0.75, base: 1, quad: [[100, 810], [574, 988], [574, 1133], [100, 942]] },
  { art: "bus-stop", leg: 2, x: -0.35, base: 0.86, quad: [[528, 887], [979, 741], [979, 977], [528, 1128]] },
  { art: "billboard", leg: 3, x: 1.3, base: 1, flip: true, quad: [[511, 275], [1004, 92], [1004, 397], [511, 568]] },
];

/** The tree's outline: [y, left edge, right edge], bottom to top. */
const OUTLINE = [
  [-0.4, -3.3, 3.3],
  [2.76, -2.75, 3.2],
  [5.06, -2.25, 2.7],
  [6.9, -1.7, 2.2],
  [8.28, -1.2, 1.6],
  [9.2, -0.75, 1.15],
  [TOP + 0.3, -0.35, 0.4],
] as const;

function partOf(x: number, y: number): 0 | 1 | 2 {
  if (y < OUTLINE[0][0]) return y > -1.9 && Math.abs(x) < 0.55 ? 2 : 0;
  for (let i = 1; i < OUTLINE.length; i++) {
    const [y1, l1, r1] = OUTLINE[i];
    if (y > y1) continue;
    const [y0, l0, r0] = OUTLINE[i - 1];
    const k = (y - y0) / (y1 - y0);
    return x > l0 + (l1 - l0) * k && x < r0 + (r1 - r0) * k ? 1 : 0;
  }
  return 0;
}

/** Vertical gap from the nearest streets at `x`: every street's y there. */
function streetsAt(x: number): number[] {
  const out: number[] = [];
  for (let i = 1; i < ROUTE.length; i++) {
    const a = ROUTE[i - 1], b = ROUTE[i];
    const lo = Math.min(a.x, b.x) - 0.12, hi = Math.max(a.x, b.x) + 0.12;
    if (x < lo || x > hi) continue;
    out.push(a.y + ((x - a.x) / (b.x - a.x)) * (b.y - a.y));
  }
  return out;
}

const PITCH = 0.54;
const BASE = 0.47;
const DEPTH = BASE * SLOPE;
/** Where the last row of houses meets the sky. */
export const HORIZON = TOP + 0.85;
export const TOWER = { x: 0, y: TOP + 0.24, base: 0.52 };

/** Would this sprite stand on a street, or hide one behind it? */
function blocks(x: number, foot: number, height: number) {
  for (let i = -2; i <= 2; i++) {
    const dx = (i / 2) * (BASE / 2 + 0.02);
    const near = foot + Math.abs(dx) * SLOPE;
    const top = foot + height - Math.abs(dx) * 0.2;
    for (const street of streetsAt(x + dx)) {
      if (near < street + 0.2 && top > street - 0.2) return true;
    }
  }
  return false;
}

/** Room for something narrow standing at (x, foot), off every street and hiding none. */
function clear(x: number, foot: number, height: number, half: number) {
  return [-half, 0, half].every((dx) =>
    streetsAt(x + dx).every((street) => foot > street + 0.19 || foot + height < street - 0.2));
}

const streetY = (leg: number, x: number) => ROUTE[leg].y + Math.abs(x - ROUTE[leg].x) * SLOPE;

export function buildCity(rand: () => number, reach: number) {
  const buildings: Building[] = [];
  const spots: SignSpot[] = [];
  const props: Prop[] = [];
  const put = (thing: Thing, x: number, y: number, w: number, flip = false) =>
    props.push({ thing, x, y, w, flip, r: rand(), lit: Infinity });

  SIGNS.forEach(({ art, quad, leg, x, base, flip = false }, sign) => {
    const a = ROUTE[leg], b = ROUTE[leg + 1];
    const s = SHEETS[art];
    const w = base / s.base;
    const y = a.y + ((x - a.x) / (b.x - a.x)) * (b.y - a.y) + 0.27;
    buildings.push({ art, x, y, w, flip, part: 1, sign, r: rand(), lit: Infinity });
    const cx = quad.reduce((n, p) => n + p[0], 0) / 4 / 1200 - 0.5;
    const cy = quad.reduce((n, p) => n + p[1], 0) / 4 / 1200;
    const px = x + (flip ? -cx : cx) * w;
    spots.push({
      art, quad, flip,
      at: MILES[leg] + Math.abs(px - a.x) * STRETCH,
      x: px,
      y: y + (s.foot - cy) * w,
      width: ((quad[1][0] - quad[0][0]) / 1200) * w,
    });
  });
  buildings.push({
    art: "tower", ...TOWER, w: TOWER.base / SHEETS.tower.base, flip: false, part: 1, sign: -1, r: 0, lit: Infinity,
  });
  const signs = buildings.map((b) => ({ x: b.x, y: b.y, base: b.w * SHEETS[b.art].base }));
  // Where the drive begins; asleep beside the bus stop; and under the tower, looking up.
  put("chai-stall", -2.2, streetY(0, -2.2) + 0.29, 0.44);
  put("dog", 0.02, streetY(2, 0.02) + 0.225, 0.17);
  put("family", 0.5, TOP + 0.03, 0.42, true);
  const landmarks = [...signs, { x: -2.2, y: props[0].y - 0.02, base: 0.6 }, { x: 0.5, y: TOP, base: 0.5 }];

  // A lamp every so often on the far kerb, clear of the signs.
  for (let s = 1.35; s < LENGTH - 0.5; s += 0.92) {
    const p = along(s);
    const y = p.y + 0.215;
    const hides = landmarks.some((l) => Math.abs(p.x - l.x) < l.base / 2 + 0.12 && y < l.y + 0.7 && y > l.y - 0.35);
    if (!hides && clear(p.x, y, 0.46, 0.02)) put("lamp", p.x, y, 0.19);
  }

  const step = PITCH / 2;
  const rows = Math.ceil((TOP + 7) / (step * SLOPE));
  const cols = Math.ceil(reach / step);
  for (let row = 0; row < rows; row++) {
    for (let col = -cols; col <= cols; col++) {
      if ((row + col) % 2) continue;
      const x = col * step;
      const mid = -6 + row * step * SLOPE;
      if (mid > HORIZON + 0.16 * Math.sin(x * 1.3)) continue;
      const foot = mid - DEPTH / 2;
      const crowded = landmarks.some((l) => {
        const half = (l.base + BASE) / 2 + 0.03;
        return Math.abs(x - l.x) / half + Math.abs(mid - (l.y + (l.base * SLOPE) / 2)) / (half * SLOPE) < 1;
      });
      if (crowded) continue;
      // Prefer the art we roll, but a house in front of a street has to be low.
      const roll = rand();
      const order: Art[] = roll < 0.22 ? ["home-a", "home-d", "home-b"] : roll < 0.4 ? ["home-b", "home-e"]
        : roll < 0.58 ? ["home-d", "home-b"] : roll < 0.76 ? ["home-e", "home-b"] : ["home-c", "home-a", "home-e", "home-b"];
      const r = rand();
      const flip = rand() < 0.5;
      const art = order.find((o) => !blocks(x, foot, ((SHEETS[o].foot - SHEETS[o].top) * BASE) / SHEETS[o].base));
      if (!art) {
        // Too close to a street for a house. A tree may still fit.
        const w = 0.34 + r * 0.07;
        if (partOf(x, mid) && clear(x, foot + 0.06, w * 1.13, 0.1)) put("tree", x, foot + 0.06, w, flip);
        continue;
      }
      buildings.push({ art, x, y: foot, w: BASE / SHEETS[art].base, flip, part: partOf(x, mid), sign: -1, r, lit: Infinity });
    }
  }
  // Painter's order: the far side of the city first.
  buildings.sort((a, b) => b.y - a.y);
  props.sort((a, b) => b.y - a.y);
  return { buildings, spots, props };
}
