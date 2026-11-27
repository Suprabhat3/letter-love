// Shared drawing for the love scenes: petals, hearts, glowing words.
//
// Same rules as the engine: anything with a gradient or a blur is rendered
// once into a sprite and stamped, never rebuilt per frame.

import { ensureFont, fitText, fonts, offscreen, rgb, sampleDrawing, type Pt } from "./engine";

/** Outer petals lighter, inner deeper — the order a rose is coloured in. */
export const ROSE_RAMP = ["#5e0b20", "#760f29", "#8e1532", "#a61c3d", "#bb2747", "#cc3655", "#db4a66"];
export const PETAL_COLORS = ["#e8506f", "#f07a93", "#f6a5b5", "#d93a5e", "#fbc4cf", "#f28aa0"];
/** C major pentatonic over two octaves: any order sounds sweet. */
export const PENTA = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51, 1567.98, 1760];

export function mix(hex: string, toward: string, k: number): string {
  const [r, g, b] = rgb(hex);
  const [R, G, B] = rgb(toward);
  const c = (a: number, z: number) => Math.round(a + (z - a) * k);
  return `rgb(${c(r, R)},${c(g, G)},${c(b, B)})`;
}

// ---------------------------------------------------------------------------
// Petals
// ---------------------------------------------------------------------------

export interface Sprite {
  canvas: HTMLCanvasElement;
  /** CSS-pixel size the sprite was designed at. */
  w: number;
  h: number;
}

const petalCache = new Map<string, Sprite>();

/**
 * One rose petal, base at the bottom centre, tip up, with the shallow notch a
 * real rose petal has. Shaded dark at the base, light at the lip.
 */
export function petalSprite(color: string, size = 64): Sprite {
  const key = `${color}|${size}`;
  const hit = petalCache.get(key);
  if (hit) return hit;
  const W = size * 0.86;
  const H = size;
  const { canvas, ctx } = offscreen(W, H, 2);

  ctx.beginPath();
  ctx.moveTo(W / 2, H);
  ctx.bezierCurveTo(W * 0.04, H * 0.82, -W * 0.03, H * 0.32, W * 0.2, H * 0.09);
  ctx.quadraticCurveTo(W * 0.36, -H * 0.01, W * 0.5, H * 0.1);
  ctx.quadraticCurveTo(W * 0.64, -H * 0.01, W * 0.8, H * 0.09);
  ctx.bezierCurveTo(W * 1.03, H * 0.32, W * 0.96, H * 0.82, W / 2, H);
  ctx.closePath();

  const g = ctx.createLinearGradient(0, H, 0, 0);
  g.addColorStop(0, mix(color, "#2a0010", 0.45));
  g.addColorStop(0.45, color);
  g.addColorStop(1, mix(color, "#fff4f6", 0.32));
  ctx.fillStyle = g;
  ctx.fill();

  // A soft sheen across the middle, and the lip catching light.
  ctx.save();
  ctx.clip();
  const sheen = ctx.createRadialGradient(W * 0.38, H * 0.4, 0, W * 0.38, H * 0.4, W * 0.55);
  sheen.addColorStop(0, "rgba(255,240,244,0.28)");
  sheen.addColorStop(1, "rgba(255,240,244,0)");
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = "rgba(60,0,20,0.18)";
  ctx.lineWidth = Math.max(0.6, size / 70);
  ctx.beginPath();
  ctx.moveTo(W / 2, H * 0.96);
  ctx.quadraticCurveTo(W * 0.47, H * 0.55, W * 0.5, H * 0.2);
  ctx.stroke();
  ctx.restore();

  ctx.strokeStyle = mix(color, "#ffffff", 0.45);
  ctx.globalAlpha = 0.5;
  ctx.lineWidth = Math.max(0.6, size / 60);
  ctx.stroke();
  ctx.globalAlpha = 1;

  const sprite = { canvas, w: W, h: H };
  petalCache.set(key, sprite);
  return sprite;
}

const leafCache = new Map<number, Sprite>();

/** A rose leaf, serrated just enough to read, base at the bottom. */
export function leafSprite(size = 64): Sprite {
  const hit = leafCache.get(size);
  if (hit) return hit;
  const W = size * 0.56;
  const H = size;
  const { canvas, ctx } = offscreen(W, H, 2);
  ctx.beginPath();
  ctx.moveTo(W / 2, H);
  ctx.bezierCurveTo(-W * 0.05, H * 0.7, W * 0.1, H * 0.2, W / 2, 0);
  ctx.bezierCurveTo(W * 0.9, H * 0.2, W * 1.05, H * 0.7, W / 2, H);
  const g = ctx.createLinearGradient(0, 0, W, 0);
  g.addColorStop(0, "#24452c");
  g.addColorStop(0.5, "#3d6b43");
  g.addColorStop(1, "#1d3a24");
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = "rgba(170,210,160,0.35)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(W / 2, H);
  ctx.lineTo(W / 2, H * 0.06);
  for (let i = 1; i < 5; i++) {
    const y = H * (0.2 + i * 0.15);
    ctx.moveTo(W / 2, y);
    ctx.lineTo(W * 0.2, y - H * 0.1);
    ctx.moveTo(W / 2, y);
    ctx.lineTo(W * 0.8, y - H * 0.1);
  }
  ctx.stroke();
  const sprite = { canvas, w: W, h: H };
  leafCache.set(size, sprite);
  return sprite;
}

/**
 * Draw a sprite rotated, scaled and anchored, without save/restore: one
 * setTransform per sprite. Call `ctx.setTransform(dpr,0,0,dpr,0,0)` after the
 * batch. `ax/ay` is the anchor within the sprite (0.5,1 = base centre).
 */
export function drawSprite(
  ctx: CanvasRenderingContext2D,
  dpr: number,
  s: Sprite,
  x: number,
  y: number,
  rot: number,
  scale: number,
  sx = 1,
  sy = 1,
  ax = 0.5,
  ay = 0.5,
) {
  const c = Math.cos(rot) * scale;
  const n = Math.sin(rot) * scale;
  ctx.setTransform(dpr * c * sx, dpr * n * sx, -dpr * n * sy, dpr * c * sy, dpr * x, dpr * y);
  ctx.drawImage(s.canvas, -s.w * ax, -s.h * ay, s.w, s.h);
}

// ---------------------------------------------------------------------------
// Hearts
// ---------------------------------------------------------------------------

/**
 * The classic heart curve, normalised to roughly [-1,1] on both axes and
 * centred. t=0 is the dip at the top, t=π the point at the bottom.
 */
export function heartAt(t: number): Pt {
  const s = Math.sin(t);
  const x = 16 * s * s * s;
  const y = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
  return { x: x / 16, y: (y - 3) / 16 };
}

export function heartPath(ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number, steps = 90) {
  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const p = heartAt((i / steps) * Math.PI * 2);
    const x = cx + p.x * size;
    const y = cy + p.y * size;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

// ---------------------------------------------------------------------------
// Text
// ---------------------------------------------------------------------------

const textCache = new Map<string, Sprite>();

/** A line of glowing text, blurred once. */
export function textSprite(text: string, font: string, color: string, glowColor: string, blur = 14): Sprite {
  const key = `${text}|${font}|${color}|${glowColor}|${blur}`;
  const hit = textCache.get(key);
  if (hit) return hit;
  const probe = offscreen(4, 4).ctx;
  probe.font = font;
  const m = probe.measureText(text);
  const px = parseFloat(/(\d+(?:\.\d+)?)px/.exec(font)?.[1] ?? "20");
  const pad = blur * 2 + 6;
  const W = Math.ceil(m.width + pad * 2);
  const H = Math.ceil(px * 1.6 + pad * 2);
  const { canvas, ctx } = offscreen(W, H, 2);
  ctx.font = font;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.shadowColor = glowColor;
  ctx.shadowBlur = blur;
  ctx.fillStyle = color;
  ctx.fillText(text, W / 2, H / 2);
  ctx.shadowBlur = blur * 0.4;
  ctx.fillText(text, W / 2, H / 2);
  const sprite = { canvas, w: W, h: H };
  if (textCache.size > 120) textCache.clear();
  textCache.set(key, sprite);
  return sprite;
}

export const scriptFont = (px: number) => `700 ${px}px ${fonts().script}`;
export const serifFont = (px: number) => `italic 600 ${px}px ${fonts().serif}`;

/**
 * Points covering their name in script, fitted into a box. The basis for
 * "the petals / stars spell your name".
 */
export async function namePoints(
  name: string,
  w: number,
  h: number,
  cx: number,
  cy: number,
  maxW: number,
  maxPx: number,
  maxPoints: number,
): Promise<{ pts: Pt[]; px: number; gap: number }> {
  await ensureFont(scriptFont(80));
  const probe = offscreen(4, 4).ctx;
  const px = fitText(probe, name, scriptFont, maxW, maxPx, 26);
  const gap = Math.max(3, px / 16);
  const pts = sampleDrawing(
    w,
    h,
    gap,
    (c) => {
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillStyle = "#fff";
      c.font = scriptFont(px);
      c.fillText(name, cx, cy);
    },
    maxPoints,
  );
  return { pts, px, gap };
}

/** Seeded shuffle. */
export function shuffled<T>(items: readonly T[], rand: () => number): T[] {
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
