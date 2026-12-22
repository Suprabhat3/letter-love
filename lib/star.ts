// The Christmas star a sender draws by hand: a few pen strokes in a
// 1000 × 1000 box, each stored flat as [x, y, x, y, …].

export type Stroke = number[];

export const STAR_BOX = 1000;
const MAX_POINTS = 420;
const MAX_STROKES = 8;

/** Five lines without lifting the pen, the way everyone learns to draw one. */
export const EXAMPLE_STAR: Stroke[] = [[262, 860, 496, 118, 752, 846, 118, 398, 884, 388, 262, 860]];

/** The stored drawing, or null if there is none worth showing. */
export function readStar(value?: string): Stroke[] | null {
  if (!value || value.length > 4900) return null;
  try {
    const strokes: unknown = JSON.parse(value);
    if (!Array.isArray(strokes) || strokes.length < 1 || strokes.length > MAX_STROKES) return null;
    for (const s of strokes) {
      if (!Array.isArray(s) || s.length < 4 || s.length % 2) return null;
      if (!s.every((n) => Number.isInteger(n) && n >= 0 && n <= STAR_BOX)) return null;
    }
    const flat = (strokes as Stroke[]).flat();
    if (flat.length > MAX_POINTS * 2) return null;
    return bigEnough(strokes as Stroke[]) ? (strokes as Stroke[]) : null;
  } catch {
    return null;
  }
}

export function starBounds(strokes: Stroke[]) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const s of strokes) {
    for (let i = 0; i < s.length; i += 2) {
      x0 = Math.min(x0, s[i]);
      x1 = Math.max(x1, s[i]);
      y0 = Math.min(y0, s[i + 1]);
      y1 = Math.max(y1, s[i + 1]);
    }
  }
  return { x: (x0 + x1) / 2, y: (y0 + y1) / 2, size: Math.max(x1 - x0, y1 - y0) };
}

/** A dot or a slip of the finger is not a star. */
export function bigEnough(strokes: Stroke[]) {
  return strokes.length > 0 && starBounds(strokes).size >= 220;
}

/** Adds a pen position; keeps points far enough apart to stay small when stored. */
export function addPoint(strokes: Stroke[], x: number, y: number): Stroke[] {
  const px = Math.round(Math.max(0, Math.min(STAR_BOX, x)));
  const py = Math.round(Math.max(0, Math.min(STAR_BOX, y)));
  const last = strokes.at(-1)!;
  if (Math.hypot(px - last.at(-2)!, py - last.at(-1)!) < 14) return strokes;
  if (strokes.reduce((n, s) => n + s.length, 0) >= MAX_POINTS * 2) return strokes;
  return [...strokes.slice(0, -1), [...last, px, py]];
}

export const canAddStroke = (strokes: Stroke[]) => strokes.length < MAX_STROKES;
