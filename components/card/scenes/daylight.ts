// Daylight backdrops for the love scenes that happen outdoors by day:
// a sunlit rose garden (Blooming Rose) and a spring meadow under a cherry tree
// (Petal Rain).
//
// Everything static — sky, sun, hills, hedges, the tree — is painted once per
// resize into two layers, `back` (behind the scene) and `front` (over it).
// Only the cheap living things move every frame: sun rays, clouds, birds,
// butterflies, the swing.

import { clamp, glow, hashString, mulberry32, offscreen, stamp } from "./engine";

interface Cloud {
  sprite: HTMLCanvasElement;
  x: number;
  y: number;
  w: number;
  h: number;
  speed: number;
  alpha: number;
}

interface Butterfly {
  x: number;
  y: number;
  tx: number;
  ty: number;
  retarget: number;
  phase: number;
  size: number;
  color: string;
}

interface Bird {
  x: number;
  y: number;
  speed: number;
  phase: number;
  size: number;
}

export interface Swing {
  /** Where the ropes hang from. */
  x: number;
  y: number;
  len: number;
  seat: number;
  /** Swing arc in radians; pushes raise it, it settles back to a gentle rock. */
  amp: number;
  /** The arc a push asked for; `amp` eases towards it so the seat never jumps. */
  target: number;
  phase: number;
  /** Where the seat was last drawn, for hit-testing. */
  sx: number;
  sy: number;
}

/** The rock it always settles back to. */
const SWING_REST = 0.045;

export interface Daylight {
  back: HTMLCanvasElement;
  front: HTMLCanvasElement;
  sun: { x: number; y: number };
  rays: HTMLCanvasElement;
  clouds: Cloud[];
  butterflies: Butterfly[];
  birds: Bird[];
  swing: Swing | null;
}

type Stops = [number, string][];

const layerDpr = () => Math.min(1.5, typeof window === "undefined" ? 1 : window.devicePixelRatio || 1);

function sky(ctx: CanvasRenderingContext2D, w: number, h: number, stops: Stops) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  for (const [k, c] of stops) g.addColorStop(k, c);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}

function sunGlow(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, "rgba(255,252,236,1)");
  g.addColorStop(0.05, "rgba(255,248,224,0.95)");
  g.addColorStop(0.18, "rgba(255,236,200,0.45)");
  g.addColorStop(0.5, "rgba(255,226,200,0.12)");
  g.addColorStop(1, "rgba(255,226,200,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
}

/** A filled ridge line; returns its height at any x so things can stand on it. */
function ridge(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  base: number,
  amp: number,
  color: string | CanvasGradient,
  rand: () => number,
): (x: number) => number {
  const f1 = 0.8 + rand() * 1.2;
  const f2 = 2.2 + rand() * 2.4;
  const f3 = 6 + rand() * 5;
  const p1 = rand() * 6;
  const p2 = rand() * 6;
  const p3 = rand() * 6;
  const y = (x: number) => {
    const k = x / w;
    return (
      base -
      amp *
        (0.6 * Math.sin(k * Math.PI * f1 + p1) + 0.3 * Math.sin(k * Math.PI * f2 + p2) + 0.1 * Math.sin(k * Math.PI * f3 + p3))
    );
  };
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, h);
  for (let x = 0; x <= w + 6; x += 6) ctx.lineTo(x, y(x));
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();
  return y;
}

function vgrad(ctx: CanvasRenderingContext2D, y0: number, y1: number, a: string, b: string) {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, a);
  g.addColorStop(1, b);
  return g;
}

function blob(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

/** Light falling off at the edges, and the sun's warmth washing over everything. */
function grade(ctx: CanvasRenderingContext2D, w: number, h: number, sun: { x: number; y: number }) {
  ctx.globalCompositeOperation = "soft-light";
  const warm = ctx.createRadialGradient(sun.x, sun.y, 0, sun.x, sun.y, Math.max(w, h));
  warm.addColorStop(0, "rgba(255,214,150,0.55)");
  warm.addColorStop(1, "rgba(255,214,150,0)");
  ctx.fillStyle = warm;
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = "source-over";
  const v = ctx.createRadialGradient(w / 2, h * 0.45, Math.min(w, h) * 0.35, w / 2, h * 0.45, Math.max(w, h) * 0.85);
  v.addColorStop(0, "rgba(90,40,50,0)");
  v.addColorStop(1, "rgba(90,40,50,0.2)");
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, w, h);
}

function tinyFlowers(ctx: CanvasRenderingContext2D, rand: () => number, w: number, y0: number, y1: number, n: number) {
  const colors = ["#ffffff", "#fff2a8", "#f8b4c4", "#e9d5ff", "#ffffff"];
  for (let i = 0; i < n; i++) {
    const k = rand();
    const y = y0 + (y1 - y0) * k;
    const r = 0.8 + k * 2.4;
    ctx.globalAlpha = 0.55 + k * 0.4;
    blob(ctx, rand() * w, y, r, colors[Math.floor(rand() * colors.length)]);
  }
  ctx.globalAlpha = 1;
}

/** Out-of-focus foliage in a corner: depth of field for free. */
function foliage(ctx: CanvasRenderingContext2D, rand: () => number, cx: number, cy: number, size: number, flowers: string[]) {
  ctx.save();
  ctx.filter = "blur(5px)";
  for (let i = 0; i < 9; i++) {
    const a = rand() * Math.PI * 2;
    const d = rand() * size * 0.5;
    ctx.fillStyle = i % 3 === 0 ? "#2f5530" : i % 3 === 1 ? "#3f6b3e" : "#4f7f48";
    ctx.beginPath();
    ctx.ellipse(cx + Math.cos(a) * d, cy + Math.sin(a) * d, size * (0.16 + rand() * 0.14), size * (0.07 + rand() * 0.05), rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.filter = "blur(4px)";
  for (let i = 0; i < 4; i++) {
    const a = rand() * Math.PI * 2;
    const d = rand() * size * 0.4;
    blob(ctx, cx + Math.cos(a) * d, cy + Math.sin(a) * d, size * (0.05 + rand() * 0.04), flowers[i % flowers.length]);
  }
  ctx.restore();
}

function cloudSprite(rand: () => number, W: number): HTMLCanvasElement {
  const H = W * 0.5;
  const { canvas, ctx } = offscreen(W, H, 1);
  ctx.filter = "blur(2px)";
  ctx.fillStyle = "#fff";
  const n = 5 + Math.floor(rand() * 3);
  for (let i = 0; i < n; i++) {
    const k = (i + 0.5) / n;
    const r = H * (0.16 + 0.22 * Math.sin(k * Math.PI) * (0.7 + rand() * 0.5));
    blob(ctx, W * (0.1 + 0.8 * k), H * 0.72 - r * 0.6, r, "#fff");
  }
  ctx.fillRect(W * 0.1, H * 0.62, W * 0.8, H * 0.22);
  ctx.filter = "none";
  // Shaded underside, a little blush from the low sun.
  ctx.globalCompositeOperation = "source-atop";
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, "rgba(255,255,255,0)");
  g.addColorStop(0.55, "rgba(255,240,240,0.1)");
  g.addColorStop(1, "rgba(222,186,204,0.7)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  return canvas;
}

function raysSprite(rand: () => number): HTMLCanvasElement {
  const S = 512;
  const { canvas, ctx } = offscreen(S, S, 1);
  const g = ctx.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  g.addColorStop(0, "rgba(255,250,230,0.5)");
  g.addColorStop(0.4, "rgba(255,246,220,0.16)");
  g.addColorStop(1, "rgba(255,246,220,0)");
  ctx.fillStyle = g;
  let a = 0;
  while (a < Math.PI * 2) {
    const wid = 0.04 + rand() * 0.1;
    ctx.beginPath();
    ctx.moveTo(S / 2, S / 2);
    ctx.arc(S / 2, S / 2, S / 2, a, a + wid);
    ctx.closePath();
    ctx.fill();
    a += wid + 0.08 + rand() * 0.22;
  }
  return canvas;
}

function makeClouds(rand: () => number, w: number, h: number): Cloud[] {
  const n = Math.round(clamp(w / 260, 3, 6));
  return Array.from({ length: n }, (_, i) => {
    const cw = clamp(w * (0.22 + rand() * 0.2), 140, 380);
    return {
      sprite: cloudSprite(rand, cw),
      x: ((i + rand() * 0.6) / n) * (w + cw) - cw * 0.5,
      y: h * (0.05 + rand() * 0.3),
      w: cw,
      h: cw * 0.5,
      speed: 3 + rand() * 7,
      alpha: 0.75 + rand() * 0.25,
    };
  });
}

// ---------------------------------------------------------------------------
// The rose garden
// ---------------------------------------------------------------------------

export function roseGarden(w: number, h: number, seed: string): Daylight {
  const rand = mulberry32(hashString(`${seed}:garden`));
  const dpr = layerDpr();
  const sun = { x: w * 0.2, y: h * 0.14 };
  const { canvas: back, ctx } = offscreen(w, h, dpr);

  sky(ctx, w, h, [
    [0, "#a3c9ea"],
    [0.36, "#d4e3f2"],
    [0.6, "#f7dedb"],
    [0.76, "#fde6cc"],
  ]);
  sunGlow(ctx, sun.x, sun.y, Math.max(w, h) * 0.6);

  // Far hills in lavender haze, then nearer ones with a line of trees.
  ridge(ctx, w, h, h * 0.67, h * 0.035, "#d3c3e0", rand);
  const mid = ridge(ctx, w, h, h * 0.72, h * 0.025, vgrad(ctx, h * 0.68, h * 0.8, "#b9cfa8", "#a3c191"), rand);
  for (let x = rand() * 30; x < w; x += 18 + rand() * 46) {
    const y = mid(x);
    const r = 5 + rand() * 9;
    ctx.fillStyle = "#8aa883";
    ctx.fillRect(x - 0.8, y - r * 0.3, 1.6, r * 0.6);
    blob(ctx, x, y - r * 0.8, r, rand() < 0.5 ? "#94b38c" : "#86a77f");
    blob(ctx, x - r * 0.3, y - r * 1.1, r * 0.5, "#a7c49d");
  }

  // The hedge, dotted with roses.
  const hedgeY = h * 0.79;
  for (let x = -20; x < w + 20; x += 12) {
    const r = 15 + rand() * 12;
    blob(ctx, x, hedgeY - rand() * h * 0.018, r, "#5a8754");
  }
  for (let x = -20; x < w + 20; x += 16) {
    const r = 8 + rand() * 8;
    blob(ctx, x - 3, hedgeY - h * 0.02 - rand() * h * 0.01, r, "#6f9c66");
  }
  const blooms = ["#e2506f", "#f28aa0", "#fff1f3", "#c93a59", "#f7b7c4"];
  for (let i = 0; i < Math.round(w / 14); i++) {
    const x = rand() * w;
    const y = hedgeY - h * 0.025 + rand() * h * 0.03;
    const r = 2.6 + rand() * 2.6;
    blob(ctx, x, y, r, blooms[Math.floor(rand() * blooms.length)]);
    ctx.globalAlpha = 0.5;
    blob(ctx, x - r * 0.3, y - r * 0.3, r * 0.4, "#ffffff");
    ctx.globalAlpha = 1;
  }

  // A white picket fence in front of it.
  const top = h * 0.785;
  const bottom = h * 0.85;
  const pw = clamp(w / 90, 7, 11);
  ctx.fillStyle = "#efe6dc";
  ctx.fillRect(0, top + (bottom - top) * 0.28, w, pw * 0.55);
  ctx.fillRect(0, top + (bottom - top) * 0.68, w, pw * 0.55);
  for (let x = 4; x < w; x += pw * 2.3) {
    ctx.fillStyle = "#fbf7f1";
    ctx.beginPath();
    ctx.moveTo(x, bottom);
    ctx.lineTo(x, top + pw * 0.6);
    ctx.lineTo(x + pw / 2, top);
    ctx.lineTo(x + pw, top + pw * 0.6);
    ctx.lineTo(x + pw, bottom);
    ctx.fill();
    ctx.fillStyle = "rgba(160,130,120,0.22)";
    ctx.fillRect(x + pw * 0.7, top + pw * 0.6, pw * 0.3, bottom - top - pw * 0.6);
  }

  // Lawn, with mowing stripes and daisies.
  ctx.fillStyle = vgrad(ctx, h * 0.84, h, "#a9cf86", "#6c9c55");
  ctx.fillRect(0, h * 0.84, w, h * 0.16);
  ctx.fillStyle = "rgba(255,255,255,0.05)";
  for (let i = 0; i < 6; i++) ctx.fillRect(0, h * (0.85 + i * 0.03), w, h * 0.012);
  tinyFlowers(ctx, rand, w, h * 0.86, h, Math.round(w / 9));

  grade(ctx, w, h, sun);

  const { canvas: front, ctx: f } = offscreen(w, h, dpr);
  const fs = Math.min(w, h) * 0.55;
  foliage(f, rand, -fs * 0.05, h + fs * 0.05, fs, ["#e86a86", "#f6a5b5"]);
  foliage(f, rand, w + fs * 0.08, h + fs * 0.02, fs * 0.9, ["#fbc4cf", "#e2506f"]);
  foliage(f, rand, w + fs * 0.1, -fs * 0.1, fs * 0.7, ["#f6a5b5"]);

  const butterflies: Butterfly[] = Array.from({ length: w > 700 ? 3 : 2 }, (_, i) => ({
    x: rand() * w,
    y: h * (0.55 + rand() * 0.2),
    tx: rand() * w,
    ty: h * (0.5 + rand() * 0.25),
    retarget: 0,
    phase: rand() * 6,
    size: 7 + rand() * 4,
    color: ["#f6a04d", "#ffffff", "#b79cf0"][i % 3],
  }));

  return {
    back,
    front,
    sun,
    rays: raysSprite(rand),
    clouds: makeClouds(rand, w, h),
    butterflies,
    birds: [],
    swing: null,
  };
}

// ---------------------------------------------------------------------------
// The cherry tree meadow
// ---------------------------------------------------------------------------

const BLOSSOM = ["#f9c6d3", "#f6a5b5", "#fbd9e1", "#f28aa0", "#fde4ea"];

export function cherryMeadow(w: number, h: number, seed: string): Daylight {
  const rand = mulberry32(hashString(`${seed}:meadow`));
  const dpr = layerDpr();
  const sun = { x: w * 0.82, y: h * 0.12 };
  const { canvas: back, ctx } = offscreen(w, h, dpr);

  sky(ctx, w, h, [
    [0, "#8cc1ea"],
    [0.4, "#cbe3f2"],
    [0.64, "#f6e4ee"],
    [0.76, "#fdefe4"],
  ]);
  sunGlow(ctx, sun.x, sun.y, Math.max(w, h) * 0.6);

  // Mountains in blue haze.
  ridge(ctx, w, h, h * 0.63, h * 0.06, vgrad(ctx, h * 0.55, h * 0.7, "#b4c0de", "#cdd3e6"), rand);
  // Far meadow, with little cherry trees in bloom.
  const far = ridge(ctx, w, h, h * 0.7, h * 0.025, vgrad(ctx, h * 0.66, h * 0.76, "#c5dea6", "#b2d391"), rand);
  for (let x = rand() * 40; x < w; x += 30 + rand() * 70) {
    const y = far(x);
    const r = 5 + rand() * 7;
    ctx.fillStyle = "#8a6a5e";
    ctx.fillRect(x - 0.8, y - r, 1.6, r);
    blob(ctx, x, y - r * 1.4, r, "#f4bfcc");
    blob(ctx, x + r * 0.5, y - r * 1.1, r * 0.7, "#f8cfd9");
    blob(ctx, x - r * 0.5, y - r * 1.2, r * 0.7, "#efb0c0");
  }
  const near = ridge(ctx, w, h, h * 0.78, h * 0.03, vgrad(ctx, h * 0.74, h, "#a6d283", "#6fa857"), rand);

  // A footpath winding off over the meadow.
  const px = w * 0.64;
  const py = near(px) + 3;
  const half = clamp(w * 0.09, 28, 90);
  ctx.fillStyle = vgrad(ctx, py, h, "rgba(238,224,196,0.75)", "rgba(236,218,184,0.95)");
  ctx.beginPath();
  ctx.moveTo(px - 2, py);
  ctx.bezierCurveTo(w * 0.5, h * 0.84, w * 0.62, h * 0.92, w * 0.5 - half, h + 4);
  ctx.lineTo(w * 0.5 + half, h + 4);
  ctx.bezierCurveTo(w * 0.7, h * 0.92, w * 0.56, h * 0.84, px + 2, py);
  ctx.closePath();
  ctx.fill();
  tinyFlowers(ctx, rand, w, h * 0.8, h, Math.round(w / 8));

  grade(ctx, w, h, sun);

  // --- Front: the cherry tree over the scene -------------------------------
  const { canvas: front, ctx: f } = offscreen(w, h, dpr);
  const tw = clamp(w * 0.05, 22, 52);
  const trunkTop = { x: w * 0.1, y: h * 0.1 };
  f.fillStyle = vgrad(f, 0, h, "#5b3e36", "#3e2a25");
  f.beginPath();
  f.moveTo(-tw * 0.4, h);
  f.quadraticCurveTo(tw * 1.1, h * 0.55, trunkTop.x - tw * 0.3, trunkTop.y);
  f.lineTo(trunkTop.x + tw * 0.35, trunkTop.y);
  f.quadraticCurveTo(tw * 2.1, h * 0.55, tw * 1.3, h);
  f.closePath();
  f.fill();
  // Bark light on the sunny side.
  f.strokeStyle = "rgba(255,220,200,0.18)";
  f.lineWidth = tw * 0.2;
  f.beginPath();
  f.moveTo(tw * 1.15, h);
  f.quadraticCurveTo(tw * 1.85, h * 0.55, trunkTop.x + tw * 0.2, trunkTop.y + h * 0.05);
  f.stroke();

  // Limbs reaching across the top.
  f.strokeStyle = "#4a322c";
  f.lineCap = "round";
  const limbs: { x: number; y: number }[] = [];
  const limb = (x: number, y: number, a: number, L: number, width: number, depth: number) => {
    const ex = x + Math.cos(a) * L;
    // Nothing droops below the canopy line: the middle of the sky is the stage.
    const ey = Math.min(y + Math.sin(a) * L, h * 0.2);
    f.lineWidth = width;
    f.beginPath();
    f.moveTo(x, y);
    f.quadraticCurveTo((x + ex) / 2, (y + ey) / 2 + L * 0.08, ex, ey);
    f.stroke();
    limbs.push({ x: ex, y: ey }, { x: (x + ex) / 2, y: (y + ey) / 2 });
    if (depth <= 0) return;
    for (let i = 0; i < 2; i++) {
      const t = 0.4 + rand() * 0.55;
      limb(x + (ex - x) * t, y + (ey - y) * t, a + (rand() - 0.6) * 1.0, L * (0.4 + rand() * 0.25), width * 0.55, depth - 1);
    }
  };
  const reach = Math.min(w * 0.66, 760);
  limb(trunkTop.x, trunkTop.y + h * 0.02, -0.08, reach, tw * 0.45, 2);
  limb(trunkTop.x, trunkTop.y + h * 0.03, -1.9, h * 0.14, tw * 0.35, 1);

  // Blossom: shadowed clusters first, sunlit ones on top.
  const clusters = limbs.concat(
    Array.from({ length: 10 }, (_, i) => ({ x: (i / 10) * reach, y: -h * 0.01 + rand() * h * 0.05 })),
  );
  for (const pass of [0, 1]) {
    for (const c of clusters) {
      const n = pass ? 5 : 4;
      for (let i = 0; i < n; i++) {
        const r = clamp(w / 45, 10, 26) * (0.6 + rand() * 0.7);
        const x = c.x + (rand() - 0.5) * r * 3;
        const y = c.y + (rand() - 0.5) * r * 2 - (pass ? r * 0.4 : 0);
        blob(f, x, y, r, pass ? BLOSSOM[Math.floor(rand() * BLOSSOM.length)] : "#dc8aa0");
        if (pass) {
          f.globalAlpha = 0.45;
          blob(f, x - r * 0.3, y - r * 0.35, r * 0.45, "#fff6f8");
          f.globalAlpha = 1;
        }
      }
    }
  }

  // Grass along the very bottom edge.
  f.strokeStyle = "#4f8a43";
  f.lineWidth = 2;
  for (let x = 0; x < w; x += 5) {
    const bh = 8 + rand() * 18;
    f.beginPath();
    f.moveTo(x, h + 2);
    f.quadraticCurveTo(x + 2, h - bh * 0.6, x + (rand() - 0.5) * 8, h - bh);
    f.stroke();
  }
  const fs = Math.min(w, h) * 0.5;
  foliage(f, rand, w + fs * 0.08, h + fs * 0.05, fs, ["#f6a5b5", "#ffffff", "#fff2a8"]);

  const seat = clamp(w * 0.09, 44, 86);
  const swingX = clamp(w * 0.2, tw * 2.2, 260);

  return {
    back,
    front,
    sun,
    rays: raysSprite(rand),
    clouds: makeClouds(rand, w, h),
    butterflies: [],
    birds: Array.from({ length: 3 }, () => ({
      x: rand() * w,
      y: h * (0.2 + rand() * 0.2),
      speed: 14 + rand() * 12,
      phase: rand() * 6,
      size: 5 + rand() * 4,
    })),
    swing: { x: swingX, y: h * 0.12, len: h * 0.6, seat, amp: SWING_REST, target: SWING_REST, phase: 0, sx: swingX, sy: h * 0.72 },
  };
}

// ---------------------------------------------------------------------------
// Per frame
// ---------------------------------------------------------------------------

/** Sun rays, clouds and birds: everything alive in the sky. Draw after `back`. */
export function drawSky(ctx: CanvasRenderingContext2D, d: Daylight, dt: number, t: number, w: number, h: number) {
  const D = Math.max(w, h) * 1.5;
  ctx.save();
  ctx.translate(d.sun.x, d.sun.y);
  ctx.rotate(t * 0.012);
  ctx.globalAlpha = 0.55 + 0.1 * Math.sin(t * 0.4);
  ctx.drawImage(d.rays, -D / 2, -D / 2, D, D);
  ctx.restore();

  for (const c of d.clouds) {
    c.x += c.speed * dt;
    if (c.x > w + 10) c.x = -c.w - 10;
    ctx.globalAlpha = c.alpha;
    ctx.drawImage(c.sprite, c.x, c.y, c.w, c.h);
  }
  ctx.globalAlpha = 1;

  ctx.strokeStyle = "rgba(70,60,90,0.55)";
  ctx.lineWidth = 1.4;
  ctx.lineCap = "round";
  for (const b of d.birds) {
    b.x += b.speed * dt;
    b.y += Math.sin(t * 0.6 + b.phase) * 4 * dt;
    if (b.x > w + 20) {
      b.x = -20;
      b.y = h * (0.15 + Math.random() * 0.25);
    }
    const flap = Math.sin(t * 7 + b.phase) * 0.7;
    const s = b.size;
    ctx.beginPath();
    ctx.moveTo(b.x - s, b.y - s * flap * 0.6);
    ctx.quadraticCurveTo(b.x - s * 0.5, b.y - s * (0.3 + flap * 0.4), b.x, b.y);
    ctx.quadraticCurveTo(b.x + s * 0.5, b.y - s * (0.3 + flap * 0.4), b.x + s, b.y - s * flap * 0.6);
    ctx.stroke();
  }
}

/** Butterflies wandering the garden. Pass the point to avoid (the rose) and its radius. */
export function drawButterflies(
  ctx: CanvasRenderingContext2D,
  d: Daylight,
  dt: number,
  t: number,
  w: number,
  h: number,
  avoid: { x: number; y: number; r: number },
) {
  for (const b of d.butterflies) {
    b.retarget -= dt;
    if (b.retarget <= 0) {
      b.retarget = 2 + Math.random() * 3;
      for (let i = 0; i < 6; i++) {
        b.tx = w * (0.08 + Math.random() * 0.84);
        b.ty = h * (0.4 + Math.random() * 0.4);
        if (Math.hypot(b.tx - avoid.x, b.ty - avoid.y) > avoid.r) break;
      }
    }
    const dx = b.tx - b.x;
    const dy = b.ty - b.y;
    const dist = Math.hypot(dx, dy) || 1;
    const sp = Math.min(60, dist * 0.8);
    b.x += (dx / dist) * sp * dt + Math.sin(t * 3 + b.phase) * 12 * dt;
    b.y += (dy / dist) * sp * dt + Math.cos(t * 4.3 + b.phase) * 18 * dt;

    const flap = 0.25 + 0.75 * Math.abs(Math.sin(t * 13 + b.phase));
    const s = b.size;
    const dir = dx < 0 ? -1 : 1;
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.scale(dir, 1);
    ctx.fillStyle = b.color;
    ctx.strokeStyle = "rgba(60,40,40,0.35)";
    ctx.lineWidth = 0.6;
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(side * flap, 1);
      ctx.beginPath();
      ctx.ellipse(s * 0.55, -s * 0.35, s * 0.6, s * 0.45, -0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(s * 0.4, s * 0.3, s * 0.38, s * 0.3, 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    ctx.fillStyle = "#3b2a2a";
    ctx.fillRect(-0.8, -s * 0.5, 1.6, s);
    ctx.restore();
  }
}

/** Is (x, y) on the seat, or close enough to the ropes to count as a push? */
export function swingHit(s: Swing, x: number, y: number): boolean {
  const half = s.seat / 2 + 22;
  if (Math.abs(y - s.sy) < 30 && Math.abs(x - s.sx) < half) return true;
  // Anywhere along the lower half of the ropes.
  const k = (y - s.y) / (s.sy - s.y);
  if (k < 0.45 || k > 1) return false;
  const rx = s.x + (s.sx - s.x) * k;
  return Math.abs(x - rx) < half;
}

/** A push: higher and faster each time, up to a joyful-but-safe arc. Returns the new arc. */
export function pushSwing(s: Swing): number {
  s.target = Math.min(0.42, Math.max(s.target, s.amp) + 0.11);
  return s.target;
}

/** The swing hanging from the cherry tree. Draw before the front layer. */
export function drawSwing(ctx: CanvasRenderingContext2D, s: Swing, t: number, dt: number) {
  // A pendulum swings a little faster the higher it goes (at least it feels
  // that way), and friction brings it back to a lazy rock over ~10 seconds.
  s.target = SWING_REST + (s.target - SWING_REST) * Math.pow(0.86, dt);
  s.amp += (s.target - s.amp) * (1 - Math.pow(0.03, dt));
  s.phase += dt * (1.05 + s.amp * 1.6);
  const a = Math.sin(s.phase) * s.amp;
  const sx = s.x + Math.sin(a) * s.len;
  const sy = s.y + Math.cos(a) * s.len;
  s.sx = sx;
  s.sy = sy;
  const half = s.seat / 2;
  ctx.strokeStyle = "rgba(120,90,70,0.85)";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(s.x - half, s.y);
  ctx.lineTo(sx - half, sy);
  ctx.moveTo(s.x + half, s.y);
  ctx.lineTo(sx + half, sy);
  ctx.stroke();
  // The seat tilts with the ropes.
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(-a);
  ctx.fillStyle = "#8a5a44";
  ctx.fillRect(-half - 6, -3, s.seat + 12, 7);
  ctx.fillStyle = "rgba(255,230,210,0.35)";
  ctx.fillRect(-half - 6, -3, s.seat + 12, 2);
  ctx.restore();
  // A soft shadow on the grass below, following the seat.
  ctx.fillStyle = "rgba(40,70,30,0.18)";
  ctx.beginPath();
  ctx.ellipse(sx, s.y + s.len * 1.17, s.seat * 0.7, 5, 0, 0, Math.PI * 2);
  ctx.fill();
}

/** Sunlit dust drifting in the air: tiny warm glints, not snow. */
export function drawMotes(
  ctx: CanvasRenderingContext2D,
  motes: { x: number; y: number; vx: number; vy: number; phase: number }[],
  dt: number,
  t: number,
  w: number,
  h: number,
) {
  ctx.globalCompositeOperation = "lighter";
  const g = glow("#fff2d0", 0.3);
  for (const m of motes) {
    m.x += (m.vx + Math.sin(t * 0.5 + m.phase) * 6) * dt;
    m.y += m.vy * dt;
    if (m.y < -10) m.y = h + 10;
    if (m.x > w + 10) m.x = -10;
    if (m.x < -10) m.x = w + 10;
    stamp(ctx, g, m.x, m.y, 7, 0.35 + 0.35 * Math.sin(t * 1.7 + m.phase));
  }
  ctx.globalCompositeOperation = "source-over";
}

export function makeMotes(rand: () => number, w: number, h: number, n: number) {
  return Array.from({ length: n }, () => ({
    x: rand() * w,
    y: rand() * h,
    vx: (rand() - 0.3) * 6,
    vy: -3 - rand() * 6,
    phase: rand() * 6,
  }));
}
