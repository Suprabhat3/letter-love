// Coordinates in thousandths of one span. Time is milliseconds from pen down.
export type Point = [x: number, y: number, time: number];
export const coats = [
  { name: "Poppy", color: "#ef5263" },
  { name: "Honey", color: "#ffaf35" },
  { name: "Lagoon", color: "#29b5ac" },
  { name: "Iris", color: "#9976ed" },
];

export function coatIndex(value?: string) {
  return value && /^[0-3]$/.test(value) ? Number(value) : 0;
}

export const example: Point[] = Array.from({ length: 51 }, (_, i) => {
  const u = i / 50;
  return [i * 20, Math.round(-240 * Math.sin(u * Math.PI) + 90 * Math.sin(u * 4 * Math.PI)), i * 40];
});

export function readPath(value?: string): Point[] | null {
  if (!value || value.length > 4900) return null;
  try {
    const points: Point[] = JSON.parse(value);
    if (!Array.isArray(points) || points.length < 2 || points.length > 200) return null;
    let last = 0;
    for (const p of points) {
      if (!Array.isArray(p) || p.length !== 3 || !p.every(Number.isInteger)) return null;
      const [x, y, t] = p;
      if (x < 0 || x > 1000 || Math.abs(y) > 500 || t < last || t > 12000) return null;
      last = t;
    }
    const end = points.at(-1)!;
    return points[0].every(v => v === 0) && end[0] === 1000 && end[1] === 0 && last > 0 ? points : null;
  } catch {
    return null;
  }
}

export function appendPoint(path: Point[], x: number, y: number, ms: number) {
  const [px, py, t] = path.at(-1)!;
  const end = Math.hypot(1000 - x, y) < 105;
  if (!end && Math.hypot(px - x, py - y) < 7) return false;
  // Keep both ends and evenly thin long strokes, including the timestamps.
  if (path.length >= 199) path.splice(0, path.length, ...path.filter((_, i) => i % 2 === 0));
  const clamp = (n: number, min: number, max: number) => Math.round(Math.max(min, Math.min(n, max)));
  path.push([end ? 1000 : clamp(x, 0, 1000), end ? 0 : clamp(y, -500, 500), clamp(ms, Math.min(12000, t + 1), 12000)]);
  return end;
}
