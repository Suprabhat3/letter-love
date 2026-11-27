// The painted backdrop (public/hero-background.webp), fitted to the stage.
//
// The art is one wide sheet with a transparent sky:
//   cherry tree (left) · meadow and hills (bottom) · mailbox and fence (right).
//
// Fitting it. Screens are rarely its 2.33:1 shape, so the sheet is cut in
// three: the tree side is pinned to the left edge, the mailbox side to the
// right edge, and the middle (only meadow and hills) stretches to fill.
//
// Moving it. This file only prepares two images at stage size: the fitted
// art, and a low-res *weight map* saying how much each spot may move
// (R = canopy, G = grass, B = "in front of the characters"). windGl.ts then
// bends the art per pixel on the GPU, so nothing tears: the canopy sways more
// the further it is from the trunk, grass tips ripple while roots stay put,
// and the trunk, mailbox and fence never move.

import { clamp, offscreen } from "@/components/card/scenes/engine";

export const BACKDROP_SRC = "/hero-background.webp";

/** Size of the source art, in px. All spots below are in these units. */
export const ART_W = 1916;
export const ART_H = 821;

/** Places in the art, measured from the file. */
export const SPOTS = {
  /** The mailbox door (its heart face), hinged at the bottom. */
  door: { x0: 1709, x1: 1774, y0: 497, y1: 588, r: 30 },
  /** Where the flag's arm pivots, on the box's side. */
  flag: { x: 1830, y: 548, arm: 60 },
  /** The furthest the blossom reaches, as a fraction of the width. */
  canopyRight: 0.45,
  canopyBottom: 0.42,
};

/** Where the sheet is cut: [left piece | middle | right piece]. */
const CUT_L = 0.46;
const CUT_R = 0.84;

/** Never moves: trunk base, mailbox, fence, post. */
function rigid(x: number, y: number) {
  return x > 1650 && y < 736;
}

const sm = (a: number, b: number, x: number) => {
  const k = clamp((x - a) / (b - a));
  return k * k * (3 - 2 * k);
};

/** How much a point of the art moves with the wind: [tree, grass] weights. */
function weights(u: number, v: number): [number, number] {
  const x = u * ART_W;
  const y = v * ART_H;
  if (rigid(x, y)) return [0, 0];
  // canopy: more the higher and the further from the trunk
  const tree = u < 0.5 && v < 0.72 ? sm(0.66, 0.08, v) * sm(0.02, 0.24, u) : 0;
  // grass: tips move, roots don't; the corners are the long grass
  let grass = 0;
  if (v > 0.66) {
    const tall = clamp((0.995 - v) / 0.3);
    const corner = u < 0.24 || u > 0.74 ? 1 : 0.3;
    grass = tall * corner;
  }
  return [tree, grass];
}

interface Piece {
  /** On-screen box (CSS px). */
  x: number;
  y: number;
  w: number;
  h: number;
  /** Art-space u range this piece covers. */
  u0: number;
  u1: number;
}

export interface Backdrop {
  /** The fitted art at stage size (device px). */
  art: HTMLCanvasElement;
  /** Low-res motion weights over the stage: R canopy, G grass, B front band. */
  weights: HTMLCanvasElement;
  /** Map a point in art px to screen CSS px. */
  toScreen(ax: number, ay: number): { x: number; y: number };
  /** Uniform scale of art px → CSS px (vertical). */
  scale: number;
  /** Points on the painted blossom, on screen: falling petals start here. */
  blossom: { x: number; y: number }[];
  /** The canopy's screen box, for tap-to-shake. */
  canopy: { right: number; top: number; bottom: number };
  /** The door, cut out of the art so it can swing open, and its shaded back. */
  door: HTMLCanvasElement;
  doorBack: HTMLCanvasElement;
}

/** One weight-map texel covers this many CSS px; the GPU smooths between. */
const WEIGHT_CELL = 6;

/**
 * Fit the art to a w×h stage.
 *
 * Desktop: the meadow and mailbox take ~88% of the height; the tree side is
 * scaled a touch larger so its canopy runs off the top of the screen (the art
 * stops flat at the top of the blossom). Phones: the scene takes the lower
 * part of the screen, the copy sits above, and the canopy's top edge is
 * feathered into the sky instead.
 */
export function makeBackdrop(img: HTMLImageElement, w: number, h: number, dpr: number, mobile: boolean): Backdrop {
  const scale = mobile ? (h * 0.58) / ART_H : Math.max(w / ART_W, (h * 0.88) / ART_H);
  const scaleL = mobile ? scale : Math.max(scale, (h * 1.03) / ART_H);
  const top = h - ART_H * scale;
  const topL = h - ART_H * scaleL;
  const leftW = ART_W * CUT_L * scaleL;
  const rightW = ART_W * (1 - CUT_R) * scale;
  const midW = Math.max(0, w - leftW - rightW);
  const midX = leftW;
  const rightX = w - rightW;

  const pieces: Piece[] = [];
  // u0, u1, screen x, screen w, screen top, height
  const spec: [number, number, number, number, number, number][] = [
    [0, CUT_L, 0, leftW, topL, ART_H * scaleL],
    [CUT_L, CUT_R, midX, midW, top, ART_H * scale],
    [CUT_R, 1, rightX, rightW, top, ART_H * scale],
  ];
  const art = offscreen(w, h, dpr);
  let treePiece: HTMLCanvasElement | null = null;

  for (const [u0, u1, x, pw, py, ph] of spec) {
    if (pw < 1) continue;
    const { canvas, ctx } = offscreen(pw, ph, dpr);
    ctx.drawImage(img, u0 * ART_W, 0, (u1 - u0) * ART_W, ART_H, 0, 0, pw, ph);
    if (py > 2) {
      // the canopy stops flat at the top of the art: let it dissolve instead
      ctx.globalCompositeOperation = "destination-out";
      const g = ctx.createLinearGradient(0, 0, 0, ph * 0.16);
      g.addColorStop(0, "rgba(0,0,0,1)");
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, pw, ph * 0.16);
      ctx.globalCompositeOperation = "source-over";
    }
    art.ctx.drawImage(canvas, x, py, pw, ph);
    if (u0 === 0) treePiece = canvas;
    pieces.push({ x, y: py, w: pw, h: ph, u0, u1 });
  }

  // the weight map, one texel per few CSS px
  const ww = Math.ceil(w / WEIGHT_CELL);
  const wh = Math.ceil(h / WEIGHT_CELL);
  const map = offscreen(ww, wh, 1);
  const px = map.ctx.createImageData(ww, wh);
  for (let j = 0; j < wh; j++) {
    for (let i = 0; i < ww; i++) {
      const sx = (i + 0.5) * WEIGHT_CELL;
      const sy = (j + 0.5) * WEIGHT_CELL;
      let tree = 0;
      let grass = 0;
      let front = 0;
      for (const pc of pieces) {
        if (sx < pc.x || sx > pc.x + pc.w || sy < pc.y || sy > pc.y + pc.h) continue;
        const u = pc.u0 + ((sx - pc.x) / pc.w) * (pc.u1 - pc.u0);
        const v = (sy - pc.y) / pc.h;
        const [t, g] = weights(u, v);
        tree = Math.max(tree, t); // where pieces overlap, a sway wins over stillness
        grass = g;
        front = rigid(u * ART_W, v * ART_H) ? 0 : sm(0.86, 0.92, v);
      }
      const k = (j * ww + i) * 4;
      px.data[k] = Math.round(tree * 255);
      px.data[k + 1] = Math.round(grass * 255);
      px.data[k + 2] = Math.round(front * 255);
      px.data[k + 3] = 255;
    }
  }
  map.ctx.putImageData(px, 0, 0);

  const toScreen = (ax: number, ay: number) => {
    const u = ax / ART_W;
    if (u <= CUT_L) return { x: ax * scaleL, y: topL + ay * scaleL };
    const y = top + ay * scale;
    if (u >= CUT_R) return { x: rightX + (ax - CUT_R * ART_W) * scale, y };
    return { x: midX + ((u - CUT_L) / (CUT_R - CUT_L)) * midW, y };
  };

  // the door, cut out along its rounded top; its back is the same shape, shaded
  const d = SPOTS.door;
  const dw = d.x1 - d.x0;
  const dh = d.y1 - d.y0;
  const cut = () => {
    const c = offscreen(dw * scale, dh * scale, dpr);
    c.ctx.scale(scale, scale);
    c.ctx.beginPath();
    c.ctx.roundRect(0, 0, dw, dh, [d.r, d.r, 2, 2]);
    c.ctx.clip();
    c.ctx.drawImage(img, d.x0, d.y0, dw, dh, 0, 0, dw, dh);
    return c;
  };
  const door = cut();
  const back = cut();
  back.ctx.globalCompositeOperation = "source-atop";
  back.ctx.fillStyle = "rgba(74,50,56,0.55)";
  back.ctx.fillRect(0, 0, dw, dh);

  return {
    art: art.canvas,
    weights: map.canvas,
    toScreen,
    scale,
    blossom: blossomPoints(treePiece, pieces[0]),
    canopy: {
      right: Math.min(w, SPOTS.canopyRight * ART_W * scaleL),
      top: topL,
      bottom: topL + SPOTS.canopyBottom * ART_H * scaleL,
    },
    door: door.canvas,
    doorBack: back.canvas,
  };
}

/** Pink, opaque pixels in the tree piece, as screen points. */
function blossomPoints(canvas: HTMLCanvasElement | null, piece: Piece | undefined, max = 220): { x: number; y: number }[] {
  if (!canvas || !piece) return [];
  const ctx = canvas.getContext("2d");
  if (!ctx) return [];
  let data: Uint8ClampedArray;
  try {
    data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  } catch {
    return [];
  }
  const W = canvas.width;
  const H = canvas.height;
  const pts: { x: number; y: number }[] = [];
  const step = Math.max(4, Math.floor(Math.sqrt((W * H) / 8000)));
  for (let y = 0; y < H * 0.6; y += step) {
    for (let x = 0; x < W; x += step) {
      const i = (y * W + x) * 4;
      const r = data[i];
      const g = data[i + 1];
      const bl = data[i + 2];
      if (data[i + 3] > 200 && r > 200 && r - g > 30 && bl > g) {
        pts.push({ x: piece.x + (x / W) * piece.w, y: piece.y + (y / H) * piece.h });
      }
    }
  }
  if (pts.length <= max) return pts;
  const out: { x: number; y: number }[] = [];
  for (let i = 0; i < max; i++) out.push(pts[Math.floor((i / max) * pts.length)]);
  return out;
}
