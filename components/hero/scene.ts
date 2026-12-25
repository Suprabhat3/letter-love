// The hero: a breezy spring afternoon under a cherry tree, painted in code.
//
// Plain Canvas 2D on the template-scene kit (components/card/scenes). Nothing
// here touches React per frame:
//   • static things (sky, hills, trunk and branches, fence, mailbox body) are
//     painted once per resize into one offscreen layer;
//   • living things (blossom clusters, petals, hearts, grass, the mailbox door
//     and flag, the envelope and letter) are drawn every frame;
//   • one `wind` value drives all of it. Gusts alternate sides, and the
//     pointer adds its own local stir.
//
// Scroll drives the letter story (see DESIGN.md §8). It is a pure function
// of scroll progress, so scrolling back up plays it backwards.
//
// The letter is real DOM. With HTML-in-Canvas it's drawn into this canvas
// (`drawElementImage`) between the open flap and the envelope pocket, so
// petals blow in front of it. Without it, the same element sits over the
// canvas and gets the same placement as a CSS matrix.

import { clamp, easeInOut, easeOutCubic, hashString, lerp, mulberry32, offscreen } from "@/components/card/scenes/engine";
import type { DrawableCanvas, DrawableContext2D } from "@/lib/html-in-canvas";
import { LETTER_SIZE } from "./HeroLetter";
import { BACKDROP_SRC, SPOTS, makeBackdrop, type Backdrop } from "./backdrop";
import { createWindGl, type WindGl } from "./windGl";

// ---------------------------------------------------------------------------
// Palette: DESIGN.md §2 plus the illustration-only colours
// ---------------------------------------------------------------------------

const INK = "91,84,87"; // --ll-graphite as rgb, for pencil strokes at any alpha
const SKY = ["#f9d9e6", "#fbe5ee", "#fdeff2", "#fdf0ee"];
const HILL_FAR = "#f7d5dd";
const HILL_NEAR = "#f3c7d1";
const MEADOW = ["#f4d7d6", "#ecd2c4"];
const BARK = "#6e4b57";
const BARK_DARK = "#563a44";
const BLOSSOM = ["#f7a3c0", "#f9b6cb", "#fbc8d7", "#f493b4", "#fddbe6"];
const PETAL = ["#f7a3c0", "#f9b6cb", "#f493b4", "#fbc8d7", "#ec7fa6"];
const GRASS = ["#a9b48a", "#98a57b", "#c4bb8f", "#8d9971"];
const ROSE = "#e2306f";
const PAPER = "#fbf4ea";
const PAPER_SHADE = "#f3e6d7";
const PAPER_INSIDE = "#eedccb";
const FENCE = "#c9b2b5";
const MAILBOX = "#a8848f";

const LW = LETTER_SIZE.w;
const LH = LETTER_SIZE.h;
/** Envelope size at scale 1 (CSS px); the letter fits at 92% of its width. */
const EW = LW * 1.12;
const EH = LW * 0.74;

const smooth = (a: number, b: number, x: number) => {
  const k = clamp((x - a) / (b - a));
  return k * k * (3 - 2 * k);
};
const span = (a: number, b: number, x: number) => clamp((x - a) / (b - a));

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface Cluster {
  sprite: HTMLCanvasElement;
  size: number;
  /** Branch point it hangs from (the pivot). */
  x: number;
  y: number;
  /** Sprite centre, relative to the pivot. */
  ox: number;
  oy: number;
  angle: number;
  vel: number;
  flex: number;
}

interface Petal {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  spin: number;
  flip: number;
  flipSpeed: number;
  size: number;
  sprite: HTMLCanvasElement;
  depth: number;
  phase: number;
}

interface Heart {
  x: number;
  y: number;
  size: number;
  speed: number;
  phase: number;
  alpha: number;
}

interface Blade {
  x: number;
  h: number;
  color: number;
  phase: number;
  lean: number;
  flower: boolean;
}

interface Layout {
  w: number;
  h: number;
  mobile: boolean;
  groundY: number;
  k: number;
  canopy: { right: number; bottom: number };
  mailbox: {
    x: number;
    top: number;
    bw: number;
    bh: number;
    doorX: number;
    doorY: number;
    fw: number;
    flagX: number;
    flagY: number;
  };
  boy: { cx: number; bottom: number; height: number };
  girl: { cx: number; bottom: number; height: number };
}

export interface HeroSceneOptions {
  canvas: HTMLCanvasElement;
  /** The sticky stage the canvas fills; pointer input is read from here. */
  stage: HTMLElement;
  /** The tall section whose scroll drives the story. */
  section: HTMLElement;
  /** The letter element: a `drawable` child of the canvas, or the overlay. */
  letter: () => HTMLElement | null;
  drawable: boolean;
  reduced: boolean;
  /** The headline block and scroll cue, faded by scroll. */
  copy: () => HTMLElement | null;
  cue: () => HTMLElement | null;
  /** Once per pass, when the letter is out and the words should begin. */
  onLetterOpen: () => void;
  /** HTML-in-Canvas never produced a snapshot; switch to the DOM letter. */
  onDrawableFailed: () => void;
}

// ---------------------------------------------------------------------------
// Sprites (painted once)
// ---------------------------------------------------------------------------

/** A cherry petal: soft oval with the little notch at the tip, pencil edge. */
function cherryPetal(color: string): HTMLCanvasElement {
  const S = 28;
  const { canvas, ctx } = offscreen(S, S, 2);
  ctx.translate(S / 2, S / 2);
  ctx.beginPath();
  ctx.moveTo(0, S * 0.42);
  ctx.bezierCurveTo(-S * 0.42, S * 0.15, -S * 0.32, -S * 0.36, -S * 0.08, -S * 0.4);
  ctx.lineTo(0, -S * 0.3);
  ctx.lineTo(S * 0.08, -S * 0.4);
  ctx.bezierCurveTo(S * 0.32, -S * 0.36, S * 0.42, S * 0.15, 0, S * 0.42);
  ctx.closePath();
  const g = ctx.createLinearGradient(0, S * 0.42, 0, -S * 0.4);
  g.addColorStop(0, "#fff1f5");
  g.addColorStop(0.55, color);
  g.addColorStop(1, color);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = `rgba(${INK},0.28)`;
  ctx.lineWidth = 0.8;
  ctx.stroke();
  return canvas;
}

function heartSprite(): HTMLCanvasElement {
  const S = 24;
  const { canvas, ctx } = offscreen(S, S, 2);
  ctx.translate(S / 2, S / 2 + 1);
  ctx.beginPath();
  ctx.moveTo(0, S * 0.36);
  ctx.bezierCurveTo(-S * 0.5, S * 0.02, -S * 0.36, -S * 0.42, 0, -S * 0.14);
  ctx.bezierCurveTo(S * 0.36, -S * 0.42, S * 0.5, S * 0.02, 0, S * 0.36);
  ctx.closePath();
  ctx.fillStyle = "#f7a3c0";
  ctx.fill();
  ctx.strokeStyle = `rgba(${INK},0.45)`;
  ctx.lineWidth = 1;
  ctx.stroke();
  return canvas;
}

function cloudSprite(rand: () => number, W: number): HTMLCanvasElement {
  const H = W * 0.42;
  const { canvas, ctx } = offscreen(W, H, 1);
  for (let i = 0; i < 9; i++) {
    const x = W * (0.18 + rand() * 0.64);
    const y = H * (0.45 + (rand() - 0.5) * 0.3);
    const r = W * (0.12 + rand() * 0.12);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, "rgba(255,255,255,0.55)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  return canvas;
}

/** A puff of blossom: overlapping washes, little five-petal flowers, pencil arcs. */
function clusterSprite(rand: () => number, size: number): HTMLCanvasElement {
  const S = size * 2.4;
  const { canvas, ctx } = offscreen(S, S, 1.5);
  const c = S / 2;
  const blobs = 10 + Math.floor(rand() * 6);
  const pts: [number, number, number][] = [];
  for (let i = 0; i < blobs; i++) {
    const a = rand() * Math.PI * 2;
    const d = Math.sqrt(rand()) * size * 0.7;
    const r = size * (0.28 + rand() * 0.22);
    pts.push([c + Math.cos(a) * d * 1.15, c + Math.sin(a) * d * 0.75, r]);
  }
  // shadow wash, then the lit blossom
  for (const [x, y, r] of pts) {
    ctx.fillStyle = "#e58fab";
    ctx.beginPath();
    ctx.arc(x + r * 0.12, y + r * 0.18, r, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const [x, y, r] of pts) {
    ctx.fillStyle = BLOSSOM[Math.floor(rand() * BLOSSOM.length)];
    ctx.beginPath();
    ctx.arc(x, y, r * 0.92, 0, Math.PI * 2);
    ctx.fill();
  }
  // pencil scallops along some edges
  ctx.strokeStyle = `rgba(${INK},0.32)`;
  ctx.lineWidth = 1;
  for (const [x, y, r] of pts) {
    if (rand() < 0.55) continue;
    const a0 = rand() * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(x, y, r * 0.92, a0, a0 + 0.8 + rand() * 1.2);
    ctx.stroke();
  }
  // little flowers with a dark eye
  const flowers = 6 + Math.floor(rand() * 6);
  for (let i = 0; i < flowers; i++) {
    const a = rand() * Math.PI * 2;
    const d = Math.sqrt(rand()) * size * 0.75;
    const x = c + Math.cos(a) * d * 1.1;
    const y = c + Math.sin(a) * d * 0.7;
    const r = size * (0.07 + rand() * 0.05);
    ctx.fillStyle = "#fff4f7";
    for (let p = 0; p < 5; p++) {
      const pa = (p / 5) * Math.PI * 2 + a;
      ctx.beginPath();
      ctx.arc(x + Math.cos(pa) * r, y + Math.sin(pa) * r, r * 0.75, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "#c2416f";
    ctx.beginPath();
    ctx.arc(x, y, r * 0.35, 0, Math.PI * 2);
    ctx.fill();
  }
  // a few highlights where the sun catches
  ctx.fillStyle = "rgba(255,255,255,0.45)";
  for (let i = 0; i < 4; i++) {
    const [x, y, r] = pts[Math.floor(rand() * pts.length)];
    ctx.beginPath();
    ctx.arc(x - r * 0.3, y - r * 0.35, r * 0.35, 0, Math.PI * 2);
    ctx.fill();
  }
  return canvas;
}

/** A soft drop shadow for a sheet of paper, stretched to fit at draw time. */
function paperShadow(): HTMLCanvasElement {
  const W = 200;
  const H = 240;
  const { canvas, ctx } = offscreen(W, H, 1);
  ctx.filter = "blur(14px)";
  ctx.fillStyle = "rgba(120,40,70,0.28)";
  ctx.fillRect(30, 36, W - 60, H - 60);
  return canvas;
}

// ---------------------------------------------------------------------------
// Static painting helpers
// ---------------------------------------------------------------------------

/** A ridge line made of a few sines; returns its height function too. */
function ridge(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  base: number,
  amp: number,
  fill: string | CanvasGradient,
  rand: () => number,
) {
  const f1 = 0.002 + rand() * 0.002;
  const f2 = 0.006 + rand() * 0.004;
  const p1 = rand() * 10;
  const p2 = rand() * 10;
  const at = (x: number) => base - (Math.sin(x * f1 + p1) * 0.65 + Math.sin(x * f2 + p2) * 0.35) * amp;
  ctx.beginPath();
  ctx.moveTo(0, h);
  for (let x = 0; x <= w + 20; x += 16) ctx.lineTo(x, at(x));
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  // pencil along the crest, broken like a hand drew it
  ctx.strokeStyle = `rgba(${INK},0.18)`;
  ctx.lineWidth = 1;
  let drawing = false;
  ctx.beginPath();
  for (let x = 0; x <= w; x += 8) {
    if (rand() < 0.08) drawing = !drawing;
    if (drawing) ctx.lineTo(x, at(x) + 1);
    else ctx.moveTo(x, at(x) + 1);
  }
  ctx.stroke();
  return at;
}

/** Stroke a path twice, slightly offset: reads as pencil, not vector. */
function pencil(ctx: CanvasRenderingContext2D, draw: () => void, alpha = 0.6, width = 1.3) {
  ctx.strokeStyle = `rgba(${INK},${alpha})`;
  ctx.lineWidth = width;
  ctx.beginPath();
  draw();
  ctx.stroke();
  ctx.save();
  ctx.translate(0.6, -0.4);
  ctx.strokeStyle = `rgba(${INK},${alpha * 0.4})`;
  ctx.lineWidth = width * 0.7;
  ctx.beginPath();
  draw();
  ctx.stroke();
  ctx.restore();
}

// ---------------------------------------------------------------------------
// The scene
// ---------------------------------------------------------------------------

export function createHeroScene(o: HeroSceneOptions) {
  const { canvas, stage, section } = o;
  const ctx = canvas.getContext("2d") as DrawableContext2D;
  const rand = mulberry32(hashString("letterlove:hero"));

  let w = 1;
  let h = 1;
  let dpr = 1;
  let L!: Layout;
  let staticLayer: HTMLCanvasElement | null = null;
  let clusters: Cluster[] = [];
  let petals: Petal[] = [];
  let hearts: Heart[] = [];
  let blades: Blade[] = [];
  let clouds: { sprite: HTMLCanvasElement; x: number; y: number; w: number; speed: number }[] = [];

  const petalSprites = PETAL.map(cherryPetal);
  const heartImg = heartSprite();
  const shadowImg = paperShadow();

  // the painted backdrop; until it arrives the scene draws its own stand-ins
  let destroyed = false;
  let backdrop: Backdrop | null = null;
  let windGl: WindGl | null = null;
  let bgReady = false;
  let bgShownAt = 0;
  const bgImg = new Image();
  bgImg.decoding = "async";
  bgImg.src = BACKDROP_SRC;
  bgImg
    .decode()
    .then(() => {
      if (destroyed) return;
      bgReady = true;
      bgShownAt = performance.now();
      resize();
    })
    .catch(() => {
      /* keep the stand-ins */
    });

  // the painted tree's own spring, for a tap on a branch
  const shake = { x: 0, v: 0 };

  // A phone draws them about 320 device pixels tall, a desktop up to 1280.
  const size = window.innerWidth < 768 ? "-m" : "";
  const boy = new Image();
  boy.src = `/hero-boy${size}.webp`;
  const girl = new Image();
  girl.src = `/hero-girl${size}.webp`;

  // --- wind -----------------------------------------------------------------
  const wind = {
    v: 0,
    dir: -1,
    gustT: 0,
    gustLen: 0,
    gustAmp: 0,
    next: 1.6,
    finale: 0,
  };
  function stepWind(dt: number, t: number) {
    wind.next -= dt;
    if (wind.next <= 0) {
      wind.dir = -wind.dir; // alternate sides
      wind.gustT = 0;
      wind.gustLen = 3 + rand() * 2;
      wind.gustAmp = 0.65 + rand() * 0.4;
      wind.next = wind.gustLen + 2.5 + rand() * 3;
    }
    let gust = 0;
    if (wind.gustT < wind.gustLen) {
      wind.gustT += dt;
      const k = clamp(wind.gustT / wind.gustLen);
      gust = Math.pow(Math.sin(Math.PI * k), 2) * wind.gustAmp * wind.dir;
    }
    wind.finale = Math.max(0, wind.finale - dt);
    const fin = wind.finale > 0 ? Math.sin(Math.PI * (1 - wind.finale / 2.4)) * 1.5 : 0;
    const breeze = 0.16 * Math.sin(t * 0.6) + 0.07 * Math.sin(t * 1.7 + 1.3);
    wind.v = breeze + gust + fin;
  }

  // --- pointer: a local stir ------------------------------------------------
  const pointer = { x: -9999, y: -9999, vx: 0, vy: 0, nx: 0, ny: 0, last: 0 };
  const onMove = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    const x = e.clientX - r.left;
    const y = e.clientY - r.top;
    const now = performance.now();
    const dt = Math.max(8, now - pointer.last) / 1000;
    if (pointer.last && pointer.x > -9000) {
      pointer.vx = lerp(pointer.vx, clamp((x - pointer.x) / dt, -2500, 2500), 0.5);
      pointer.vy = lerp(pointer.vy, clamp((y - pointer.y) / dt, -2500, 2500), 0.5);
    }
    pointer.x = x;
    pointer.y = y;
    pointer.last = now;
    if (e.pointerType !== "touch") {
      pointer.nx = (x / w) * 2 - 1;
      pointer.ny = (y / h) * 2 - 1;
    }
  };
  const onLeave = () => {
    pointer.x = -9999;
    pointer.y = -9999;
  };
  const onDown = (e: PointerEvent) => {
    if ((e.target as Element | null)?.closest?.("a,button")) return;
    const r = canvas.getBoundingClientRect();
    const x = e.clientX - r.left;
    const y = e.clientY - r.top;
    // a branch was tapped: shake it, and let the blossom go
    if (x < L.canopy.right && y < L.canopy.bottom) {
      for (const c of clusters) {
        const d = Math.hypot(c.x + c.ox - x, c.y + c.oy - y);
        if (d < 220) c.vel += (rand() < 0.5 ? -1 : 1) * (1.6 - d / 160) * c.flex;
      }
      shake.v += (rand() < 0.5 ? -1 : 1) * 260;
      release(x, y, L.mobile ? 8 : 14);
    } else {
      release(x, y, 5, true);
    }
  };

  // --- layout ---------------------------------------------------------------
  function layout(): Layout {
    const mobile = w < 768;
    const k = clamp(Math.min(w / 1440, h / 820), 0.55, 1.25);
    const groundY = h * (mobile ? 0.9 : 0.86);
    const mk = mobile ? k * 0.75 : k;
    const bw = 120 * mk;
    const bh = 72 * mk;
    const mx = w * (mobile ? 0.9 : 0.925);
    const top = groundY - 130 * mk - bh;
    const fw = bh * 0.62;
    const charH = mobile ? h * 0.25 : Math.min(h * 0.64, 640);
    return {
      w,
      h,
      mobile,
      groundY,
      k,
      canopy: { right: w * (mobile ? 0.62 : 0.44), bottom: h * (mobile ? 0.2 : 0.34) },
      mailbox: {
        x: mx,
        top,
        bw,
        bh,
        fw,
        doorX: mx - bw / 2 - fw * 0.15,
        doorY: top + bh,
        flagX: mx + bw * 0.28,
        flagY: top + bh * 0.55,
      },
      boy: { cx: w * (mobile ? 0.3 : 0.2), bottom: h * (mobile ? 0.99 : 0.95), height: charH },
      girl: { cx: w * (mobile ? 0.6 : 0.79), bottom: h * (mobile ? 0.99 : 0.95), height: charH * 0.96 },
    };
  }

  function paintStatic() {
    const { canvas: layer, ctx: s } = offscreen(w, h, dpr);
    const r = mulberry32(hashString(`static:${Math.round(w)}x${Math.round(h)}`));

    // sky
    const g = s.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, SKY[0]);
    g.addColorStop(0.4, SKY[1]);
    g.addColorStop(0.75, SKY[2]);
    g.addColorStop(1, SKY[3]);
    s.fillStyle = g;
    s.fillRect(0, 0, w, h);
    const sun = s.createRadialGradient(w * 0.62, h * 0.12, 0, w * 0.62, h * 0.12, Math.max(w, h) * 0.55);
    sun.addColorStop(0, "rgba(255,255,255,0.7)");
    sun.addColorStop(1, "rgba(255,255,255,0)");
    s.fillStyle = sun;
    s.fillRect(0, 0, w, h);

    if (backdrop) {
      // the painted sheet brings its own hills, tree, mailbox and meadow
      clusters = [];
      staticLayer = layer;
      return;
    }

    // hills, in haze
    ridge(s, w, h, h * 0.8, h * 0.05, HILL_FAR, r);
    ridge(s, w, h, h * 0.86, h * 0.035, HILL_NEAR, r);
    const mg = s.createLinearGradient(0, L.groundY - 10, 0, h);
    mg.addColorStop(0, MEADOW[0]);
    mg.addColorStop(1, MEADOW[1]);
    ridge(s, w, h, L.groundY, h * 0.012, mg, r);

    paintFence(s, r);
    paintMailboxBody(s);
    paintTree(s, r);
    staticLayer = layer;
  }

  function paintFence(s: CanvasRenderingContext2D, r: () => number) {
    const { x: mx, bw } = L.mailbox;
    const k = L.mobile ? L.k * 0.75 : L.k;
    const gap = 22 * k;
    const ph = 64 * k;
    const base = L.groundY + 6;
    const x0 = mx - bw * 0.1;
    // rails
    s.fillStyle = FENCE;
    for (const y of [base - ph * 0.72, base - ph * 0.32]) {
      s.fillRect(x0, y, w - x0 + 10, 5 * k);
      pencil(s, () => s.rect(x0, y, w - x0 + 10, 5 * k), 0.4, 1);
    }
    for (let x = x0; x < w + gap; x += gap) {
      const ht = ph * (0.92 + r() * 0.14);
      const pw = 10 * k;
      s.beginPath();
      s.moveTo(x, base);
      s.lineTo(x, base - ht);
      s.lineTo(x + pw / 2, base - ht - pw * 0.6);
      s.lineTo(x + pw, base - ht);
      s.lineTo(x + pw, base);
      s.closePath();
      s.fillStyle = FENCE;
      s.fill();
      pencil(
        s,
        () => {
          s.moveTo(x, base);
          s.lineTo(x, base - ht);
          s.lineTo(x + pw / 2, base - ht - pw * 0.6);
          s.lineTo(x + pw, base - ht);
          s.lineTo(x + pw, base);
        },
        0.45,
        1,
      );
    }
  }

  function paintMailboxBody(s: CanvasRenderingContext2D) {
    const { x: mx, top, bw, bh } = L.mailbox;
    const k = L.mobile ? L.k * 0.75 : L.k;
    // post
    const pw = 12 * k;
    s.fillStyle = BARK;
    s.fillRect(mx - pw / 2, top + bh - 2, pw, L.groundY + 12 - (top + bh));
    pencil(s, () => s.rect(mx - pw / 2, top + bh - 2, pw, L.groundY + 12 - (top + bh)), 0.55, 1.1);
    // box (side view, arched roof)
    const x0 = mx - bw / 2;
    const roof = bh * 0.45;
    const body = () => {
      s.moveTo(x0, top + bh);
      s.lineTo(x0, top + roof);
      s.quadraticCurveTo(x0, top, x0 + roof, top);
      s.lineTo(x0 + bw - roof, top);
      s.quadraticCurveTo(x0 + bw, top, x0 + bw, top + roof);
      s.lineTo(x0 + bw, top + bh);
      s.closePath();
    };
    const bg = s.createLinearGradient(0, top, 0, top + bh);
    bg.addColorStop(0, "#b8959f");
    bg.addColorStop(1, MAILBOX);
    s.fillStyle = bg;
    s.beginPath();
    body();
    s.fill();
    pencil(s, body, 0.6, 1.3);
    // a painted heart on the side
    const hx = mx + bw * 0.05;
    const hy = top + bh * 0.56;
    const hs = bh * 0.26;
    s.fillStyle = "#f0809d";
    s.beginPath();
    s.moveTo(hx, hy + hs * 0.6);
    s.bezierCurveTo(hx - hs, hy, hx - hs * 0.6, hy - hs * 0.8, hx, hy - hs * 0.25);
    s.bezierCurveTo(hx + hs * 0.6, hy - hs * 0.8, hx + hs, hy, hx, hy + hs * 0.6);
    s.fill();
    pencil(
      s,
      () => {
        s.moveTo(hx, hy + hs * 0.6);
        s.bezierCurveTo(hx - hs, hy, hx - hs * 0.6, hy - hs * 0.8, hx, hy - hs * 0.25);
        s.bezierCurveTo(hx + hs * 0.6, hy - hs * 0.8, hx + hs, hy, hx, hy + hs * 0.6);
      },
      0.5,
      1,
    );
  }

  function paintTree(s: CanvasRenderingContext2D, r: () => number) {
    const mobile = L.mobile;
    const tw = clamp(w * 0.045, 18, 56);
    const top = { x: w * (mobile ? 0.07 : 0.07), y: h * (mobile ? 0.06 : 0.1) };
    // trunk
    const trunk = () => {
      s.moveTo(-tw * 0.6, h);
      s.quadraticCurveTo(tw * 1.0, h * 0.6, top.x - tw * 0.35, top.y);
      s.lineTo(top.x + tw * 0.35, top.y);
      s.quadraticCurveTo(tw * 2.2, h * 0.6, tw * 1.5, h);
      s.closePath();
    };
    const tg = s.createLinearGradient(0, 0, tw * 2, 0);
    tg.addColorStop(0, BARK_DARK);
    tg.addColorStop(1, BARK);
    s.fillStyle = tg;
    s.beginPath();
    trunk();
    s.fill();
    pencil(s, trunk, 0.65, 1.5);
    // bark texture: short pencil strokes
    s.strokeStyle = `rgba(${INK},0.35)`;
    s.lineWidth = 1;
    for (let i = 0; i < 40; i++) {
      const y = top.y + r() * (h - top.y);
      const k = (y - top.y) / (h - top.y);
      const cx = lerp(top.x, tw * 0.45, k) + (r() - 0.5) * tw * 0.8;
      s.beginPath();
      s.moveTo(cx, y);
      s.quadraticCurveTo(cx + 2, y + 6, cx + (r() - 0.5) * 3, y + 10 + r() * 14);
      s.stroke();
    }

    // limbs reaching right across the top; their tips carry the blossom
    const anchors: { x: number; y: number; flex: number }[] = [];
    const limb = (x: number, y: number, a: number, len: number, width: number, depth: number) => {
      const ex = x + Math.cos(a) * len;
      const ey = Math.min(y + Math.sin(a) * len, L.canopy.bottom - 20);
      const mx = (x + ex) / 2;
      const my = (y + ey) / 2 + len * 0.07;
      s.lineCap = "round";
      s.strokeStyle = `rgba(${INK},0.7)`;
      s.lineWidth = width + 2;
      s.beginPath();
      s.moveTo(x, y);
      s.quadraticCurveTo(mx, my, ex, ey);
      s.stroke();
      s.strokeStyle = BARK;
      s.lineWidth = width;
      s.stroke();
      anchors.push({ x: ex, y: ey, flex: 1.4 - depth * 0.3 }, { x: mx, y: my, flex: 0.9 - depth * 0.2 });
      if (depth <= 0) return;
      const kids = depth === 2 ? 3 : 2;
      for (let i = 0; i < kids; i++) {
        const t = 0.35 + r() * 0.6;
        limb(
          x + (ex - x) * t,
          y + (ey - y) * t,
          a + (r() - 0.55) * 1.1,
          len * (0.38 + r() * 0.25),
          width * 0.55,
          depth - 1,
        );
      }
    };
    const reach = mobile ? w * 0.5 : Math.min(w * 0.38, 640);
    limb(top.x, top.y + h * 0.02, 0.12, reach, tw * 0.5, 2);
    limb(top.x, top.y + h * 0.06, 0.55, reach * 0.55, tw * 0.35, 1);
    limb(top.x, top.y, -1.75, h * 0.12, tw * 0.3, 1);

    // blossom clusters on the anchors (drawn live so they can sway)
    const size = clamp(w / 22, 30, 74) * (mobile ? 0.85 : 1);
    const max = mobile ? 12 : 22;
    const picked = anchors.filter((_, i) => i % 2 === 0 || r() < 0.4).slice(0, max);
    // and a crown along the top edge so the canopy reads as full
    for (let i = 0; i < (mobile ? 4 : 7); i++) {
      picked.push({ x: (i / (mobile ? 4 : 7)) * reach + top.x, y: -size * 0.2 + r() * size * 0.5, flex: 0.6 });
    }
    clusters = picked.map((a) => {
      const sz = size * (0.75 + r() * 0.5);
      return {
        sprite: clusterSprite(r, sz),
        size: sz,
        x: a.x,
        y: a.y,
        ox: (r() - 0.5) * sz * 0.4,
        oy: sz * 0.15,
        angle: 0,
        vel: 0,
        flex: clamp(a.flex, 0.4, 1.4),
      };
    });
  }

  function makeLiving() {
    const n = L.mobile ? 22 : 55;
    petals = Array.from({ length: n }, () => spawnPetal(true));
    hearts = Array.from({ length: L.mobile ? 5 : 10 }, () => ({
      x: rand() * w,
      y: rand() * h * 0.8,
      size: 0.45 + rand() * 0.45,
      speed: 6 + rand() * 10,
      phase: rand() * 6,
      alpha: 0.5 + rand() * 0.4,
    }));
    // grass: taller and denser in the corners, a light fringe across the middle
    blades = [];
    const step = L.mobile ? 5 : 4;
    for (let x = -10; x < w + 10; x += step * (0.6 + rand() * 0.8)) {
      const edge = Math.max(1 - x / (w * 0.3), (x - w * 0.7) / (w * 0.3), 0);
      const hb = (10 + rand() * 16) * (1 + edge * 2.6) * (L.mobile ? 0.8 : 1);
      blades.push({
        x,
        h: hb,
        color: Math.floor(rand() * GRASS.length),
        phase: rand() * 6,
        lean: (rand() - 0.5) * 0.4,
        flower: rand() < 0.05,
      });
    }
    clouds = Array.from({ length: 3 }, (_, i) => {
      const cw = clamp(w * 0.28, 180, 420);
      return { sprite: cloudSprite(rand, cw), x: (i / 3) * w + rand() * 200, y: h * (0.06 + rand() * 0.22), w: cw, speed: 4 + rand() * 5 };
    });
  }

  function spawnPetal(anywhere: boolean): Petal {
    const p: Petal = {
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      rot: rand() * Math.PI * 2,
      spin: (rand() - 0.5) * 3,
      flip: rand() * Math.PI * 2,
      flipSpeed: 1.5 + rand() * 2.5,
      size: 0.55 + rand() * 0.6,
      sprite: petalSprites[Math.floor(rand() * petalSprites.length)],
      depth: 0.55 + rand() * 0.7,
      phase: rand() * 6,
    };
    placePetal(p, anywhere);
    return p;
  }

  function placePetal(p: Petal, anywhere: boolean) {
    if (anywhere) {
      p.x = rand() * w;
      p.y = rand() * h;
    } else if (rand() < 0.75 && backdrop && backdrop.blossom.length) {
      const b = backdrop.blossom[Math.floor(rand() * backdrop.blossom.length)];
      p.x = b.x + (rand() - 0.5) * 12;
      p.y = b.y + (rand() - 0.5) * 12;
    } else if (rand() < 0.7 && clusters.length) {
      const c = clusters[Math.floor(rand() * clusters.length)];
      p.x = c.x + c.ox + (rand() - 0.5) * c.size;
      p.y = c.y + c.oy + (rand() - 0.5) * c.size * 0.5;
    } else {
      // blown in from the side the wind comes from
      p.x = wind.v >= 0 ? -20 : w + 20;
      p.y = rand() * h * 0.6;
    }
    p.vx = wind.v * 60;
    p.vy = 10 + rand() * 20;
  }

  /** Put `n` petals at a point (recycling the ones furthest along). */
  function release(x: number, y: number, n: number, soft = false) {
    const sorted = [...petals].sort((a, b) => b.y - a.y);
    for (let i = 0; i < Math.min(n, sorted.length); i++) {
      const p = sorted[i];
      p.x = x + (rand() - 0.5) * 60;
      p.y = y + (rand() - 0.5) * 40;
      const a = rand() * Math.PI * 2;
      const sp = soft ? 60 : 140;
      p.vx = Math.cos(a) * sp + wind.v * 60;
      p.vy = Math.sin(a) * sp * 0.6 - 20;
    }
  }

  // --- per frame: living things ----------------------------------------------
  function stepPetals(dt: number, t: number) {
    const R = 130;
    const pv = Math.hypot(pointer.vx, pointer.vy);
    for (const p of petals) {
      const tx = wind.v * 150 * p.depth + Math.sin(t * 0.9 + p.phase) * 18;
      p.vx += (tx - p.vx) * Math.min(1, dt * 1.4);
      const fall = 34 * p.depth - Math.abs(wind.v) * 14;
      p.vy += (fall - p.vy) * Math.min(1, dt * 1.1);
      if (pv > 40) {
        const dx = p.x - pointer.x;
        const dy = p.y - pointer.y;
        const d = Math.hypot(dx, dy);
        if (d < R) {
          const f = (1 - d / R) * dt * 3.2;
          p.vx += pointer.vx * f * 0.5 + (dx / (d + 1)) * pv * f * 0.2;
          p.vy += pointer.vy * f * 0.5 + (dy / (d + 1)) * pv * f * 0.2;
        }
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.spin * dt * (1 + Math.abs(wind.v));
      p.flip += p.flipSpeed * dt * (1 + Math.abs(wind.v) * 0.8);
      if (p.y > h + 24 || p.x < -60 || p.x > w + 60 || p.y < -80) placePetal(p, false);
    }
    for (const hr of hearts) {
      hr.y -= hr.speed * dt;
      hr.x += (Math.sin(t * 0.8 + hr.phase) * 8 + wind.v * 22) * dt;
      if (hr.y < -20 || hr.x < -20 || hr.x > w + 20) {
        hr.y = h * (0.5 + rand() * 0.4);
        hr.x = rand() * w;
      }
    }
    for (const c of clouds) {
      c.x += (c.speed + wind.v * 6) * dt;
      if (c.x > w + 40) c.x = -c.w - 40;
      if (c.x < -c.w - 60) c.x = w + 20;
    }
    pointer.vx *= Math.pow(0.02, dt);
    pointer.vy *= Math.pow(0.02, dt);
  }

  function stepClusters(dt: number, t: number) {
    shake.v += (-shake.x * 34 - shake.v * 4.2) * dt;
    shake.x += shake.v * dt;
    for (const c of clusters) {
      const target = (wind.v * 0.07 + Math.sin(t * 1.3 + c.x * 0.01) * 0.012) * c.flex;
      c.vel += ((target - c.angle) * 22 - c.vel * 4.5) * dt;
      c.angle += c.vel * dt;
    }
  }

  function drawPetal(p: Petal) {
    const s = p.size * (0.7 + p.depth * 0.5);
    const c = Math.cos(p.rot) * s;
    const n = Math.sin(p.rot) * s;
    const fx = Math.cos(p.flip);
    const sx = (Math.abs(fx) < 0.12 ? 0.12 * Math.sign(fx || 1) : fx);
    ctx.setTransform(dpr * c * sx, dpr * n * sx, -dpr * n, dpr * c, dpr * p.x, dpr * p.y);
    ctx.globalAlpha = 0.55 + p.depth * 0.35;
    ctx.drawImage(p.sprite, -14, -14, 28, 28);
  }

  function drawGrass(t: number) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalAlpha = 1;
    ctx.lineCap = "round";
    const base = h + 2;
    for (let ci = 0; ci < GRASS.length; ci++) {
      ctx.strokeStyle = GRASS[ci];
      ctx.lineWidth = L.mobile ? 1.6 : 2;
      ctx.beginPath();
      for (const b of blades) {
        if (b.color !== ci) continue;
        let bend = (wind.v * 0.55 + b.lean + Math.sin(t * 2.1 + b.phase + b.x * 0.015) * 0.12) * b.h * 0.6;
        const dx = b.x - pointer.x;
        if (Math.abs(dx) < 90 && pointer.y > h - 160) bend += (pointer.vx * 0.02 + Math.sign(dx) * 10) * (1 - Math.abs(dx) / 90);
        ctx.moveTo(b.x, base);
        ctx.quadraticCurveTo(b.x + bend * 0.3, base - b.h * 0.55, b.x + bend, base - b.h + Math.abs(bend) * 0.25);
      }
      ctx.stroke();
    }
    // a pencil line through some blades, and tiny wildflowers
    ctx.strokeStyle = `rgba(${INK},0.3)`;
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    for (let i = 0; i < blades.length; i += 4) {
      const b = blades[i];
      const bend = (wind.v * 0.55 + b.lean + Math.sin(t * 2.1 + b.phase + b.x * 0.015) * 0.12) * b.h * 0.6;
      ctx.moveTo(b.x + 0.8, base);
      ctx.quadraticCurveTo(b.x + bend * 0.3 + 0.8, base - b.h * 0.55, b.x + bend + 0.8, base - b.h + Math.abs(bend) * 0.25);
    }
    ctx.stroke();
    for (const b of blades) {
      if (!b.flower) continue;
      const bend = (wind.v * 0.55 + b.lean + Math.sin(t * 2.1 + b.phase + b.x * 0.015) * 0.12) * b.h * 0.6;
      const x = b.x + bend;
      const y = base - b.h + Math.abs(bend) * 0.25;
      ctx.fillStyle = "#fbd0dc";
      ctx.beginPath();
      ctx.arc(x, y, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#e2306f";
      ctx.beginPath();
      ctx.arc(x, y, 1.1, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawCharacter(img: HTMLImageElement, c: Layout["boy"], px: number, t: number, phase: number) {
    if (!img.complete || !img.naturalWidth) return;
    const ih = c.height;
    const iw = (img.naturalWidth / img.naturalHeight) * ih;
    const bob = Math.sin(t * 0.8 + phase) * 2;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalAlpha = 1;
    ctx.drawImage(img, c.cx - iw / 2 + px, c.bottom - ih + bob, iw, ih);
  }

  // --- the mailbox's moving parts ----------------------------------------------
  function drawMailboxParts(doorK: number, flagK: number) {
    const { doorX, doorY, fw, bh, flagX, flagY, bw } = L.mailbox;
    const k = L.mobile ? L.k * 0.75 : L.k;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalAlpha = 1;
    const arch = (c: CanvasRenderingContext2D) => {
      c.moveTo(-fw / 2, 0);
      c.lineTo(-fw / 2, -bh * 0.55);
      c.quadraticCurveTo(-fw / 2, -bh, 0, -bh);
      c.quadraticCurveTo(fw / 2, -bh, fw / 2, -bh * 0.55);
      c.lineTo(fw / 2, 0);
      c.closePath();
    };
    // the opening, dark inside, seen once the door swings down
    ctx.save();
    ctx.translate(doorX, doorY);
    if (doorK > 0.02) {
      ctx.fillStyle = "#4a3238";
      ctx.beginPath();
      arch(ctx);
      ctx.fill();
    }
    // the door, hinged at the bottom
    const sy = lerp(1, -0.38, easeOutCubic(doorK));
    ctx.scale(1, sy);
    ctx.fillStyle = doorK > 0.5 ? "#9a7782" : "#b38f99";
    ctx.beginPath();
    arch(ctx);
    ctx.fill();
    ctx.strokeStyle = `rgba(${INK},0.65)`;
    ctx.lineWidth = 1.3 / Math.max(0.3, Math.abs(sy));
    ctx.stroke();
    ctx.restore();
    // the flag: down along the side, up when there's post
    ctx.save();
    ctx.translate(flagX, flagY);
    ctx.rotate(lerp(0, -Math.PI / 2, easeOutCubic(flagK)));
    const fl = bw * 0.42;
    ctx.fillStyle = "#8d6b74";
    ctx.fillRect(-fl, -2 * k, fl, 4 * k);
    ctx.fillStyle = ROSE;
    ctx.beginPath();
    ctx.rect(-fl - 2 * k, -2 * k, 16 * k, 13 * k);
    ctx.fill();
    ctx.strokeStyle = `rgba(${INK},0.6)`;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 3 * k, 0, Math.PI * 2);
    ctx.fillStyle = "#6f5058";
    ctx.fill();
    ctx.restore();
  }

  // --- the envelope --------------------------------------------------------
  interface EnvPose {
    cx: number;
    cy: number;
    s: number;
    rot: number;
    alpha: number;
    /** Flap: 1 closed (over the front), −1 fully open (behind the letter). */
    flap: number;
    seal: number;
  }

  function envTransform(e: EnvPose) {
    const c = Math.cos(e.rot) * e.s;
    const n = Math.sin(e.rot) * e.s;
    ctx.setTransform(dpr * c, dpr * n, -dpr * n, dpr * c, dpr * e.cx, dpr * e.cy);
    ctx.globalAlpha = e.alpha;
  }

  function flapPath(sy: number) {
    ctx.beginPath();
    ctx.moveTo(-EW / 2, -EH / 2);
    ctx.quadraticCurveTo(-EW * 0.06, -EH / 2 + EH * 0.56 * sy, 0, -EH / 2 + EH * 0.6 * sy);
    ctx.quadraticCurveTo(EW * 0.06, -EH / 2 + EH * 0.56 * sy, EW / 2, -EH / 2);
    ctx.closePath();
  }

  /** Inside of the envelope and the open flap: everything behind the letter. */
  function drawEnvelopeBack(e: EnvPose) {
    envTransform(e);
    ctx.fillStyle = PAPER_INSIDE;
    ctx.beginPath();
    ctx.roundRect(-EW / 2, -EH / 2, EW, EH, 8);
    ctx.fill();
    if (e.flap < 0) {
      flapPath(e.flap);
      ctx.fillStyle = PAPER_SHADE;
      ctx.fill();
      ctx.strokeStyle = `rgba(${INK},0.55)`;
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
  }

  /** The pocket, the closed flap and the seal: everything in front of the letter. */
  function drawEnvelopeFront(e: EnvPose) {
    envTransform(e);
    // pocket: the body with its folded side and bottom flaps
    ctx.fillStyle = PAPER;
    ctx.beginPath();
    ctx.moveTo(-EW / 2, -EH / 2 + 6);
    ctx.lineTo(0, EH * 0.06);
    ctx.lineTo(EW / 2, -EH / 2 + 6);
    ctx.lineTo(EW / 2, EH / 2 - 8);
    ctx.quadraticCurveTo(EW / 2, EH / 2, EW / 2 - 8, EH / 2);
    ctx.lineTo(-EW / 2 + 8, EH / 2);
    ctx.quadraticCurveTo(-EW / 2, EH / 2, -EW / 2, EH / 2 - 8);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = `rgba(${INK},0.6)`;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    // fold lines, with a touch of shade on the bottom flap
    ctx.fillStyle = "rgba(226,48,111,0.04)";
    ctx.beginPath();
    ctx.moveTo(-EW / 2, EH / 2);
    ctx.lineTo(0, -EH * 0.02);
    ctx.lineTo(EW / 2, EH / 2);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = `rgba(${INK},0.35)`;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(-EW / 2 + 4, EH / 2 - 3);
    ctx.lineTo(0, -EH * 0.02);
    ctx.lineTo(EW / 2 - 4, EH / 2 - 3);
    ctx.stroke();

    if (e.flap >= 0) {
      flapPath(e.flap);
      ctx.fillStyle = PAPER_SHADE;
      ctx.fill();
      ctx.strokeStyle = `rgba(${INK},0.6)`;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    // the rose wax seal; it breaks in two and falls away
    if (e.seal < 1) {
      const r = EW * 0.075;
      const sy = -EH / 2 + EH * 0.58 * Math.max(e.flap, 0);
      for (const side of [-1, 1]) {
        ctx.save();
        const k = e.seal;
        ctx.globalAlpha = e.alpha * (1 - k);
        ctx.translate(side * k * 34, sy + k * k * 140);
        ctx.rotate(side * k * 0.9);
        ctx.beginPath();
        ctx.rect(side < 0 ? -r * 1.3 : 0, -r * 1.3, r * 1.3, r * 2.6);
        ctx.clip();
        ctx.fillStyle = "#c92a62";
        ctx.beginPath();
        ctx.arc(0, 0, r * 1.08, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = ROSE;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.84, 0, Math.PI * 2);
        ctx.fill();
        // the heart pressed into the wax
        ctx.fillStyle = "#f58fb1";
        const hs = r * 0.5;
        ctx.beginPath();
        ctx.moveTo(0, hs * 0.65);
        ctx.bezierCurveTo(-hs, 0, -hs * 0.6, -hs * 0.85, 0, -hs * 0.25);
        ctx.bezierCurveTo(hs * 0.6, -hs * 0.85, hs, 0, 0, hs * 0.65);
        ctx.fill();
        ctx.restore();
      }
    }
    ctx.globalAlpha = 1;
  }

  // --- the letter ----------------------------------------------------------
  let snapshotReady = false;
  let drawableFailed = false;
  const drawable = o.drawable ? (canvas as DrawableCanvas) : null;
  if (drawable) {
    drawable.onpaint = () => {
      snapshotReady = true;
    };
    try {
      drawable.requestPaint();
    } catch {
      /* the first paint will come on its own */
    }
  }
  const started = performance.now();

  interface LetterPose {
    cx: number;
    cy: number;
    s: number;
    rot: number;
    alpha: number;
    /** Hide everything below this canvas y (the envelope's top edge), or null. */
    clipY: number | null;
  }

  function drawLetterCanvas(lp: LetterPose, el: HTMLElement) {
    const c = Math.cos(lp.rot) * lp.s;
    const n = Math.sin(lp.rot) * lp.s;
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (lp.clipY !== null) {
      ctx.beginPath();
      ctx.rect(0, 0, w, lp.clipY);
      ctx.clip();
    }
    ctx.setTransform(dpr * c, dpr * n, -dpr * n, dpr * c, dpr * lp.cx, dpr * lp.cy);
    ctx.globalAlpha = lp.alpha;
    if (lp.clipY === null) ctx.drawImage(shadowImg, -LW / 2 - 40, -LH / 2 - 30, LW + 80, LH + 90);
    try {
      ctx.drawElementImage(el, -LW / 2, -LH / 2, LW, LH);
    } catch {
      // the snapshot isn't usable after all: fall back to the DOM letter
      if (!drawableFailed) {
        drawableFailed = true;
        o.onDrawableFailed();
      }
    }
    ctx.strokeStyle = `rgba(${INK},0.4)`;
    ctx.lineWidth = 1.2 / lp.s;
    ctx.beginPath();
    ctx.roundRect(-LW / 2, -LH / 2, LW, LH, 6);
    ctx.stroke();
    ctx.restore();
  }

  function placeLetterDom(lp: LetterPose | null, el: HTMLElement) {
    if (!lp) {
      el.style.visibility = "hidden";
      return;
    }
    const a = Math.cos(lp.rot) * lp.s;
    const b = Math.sin(lp.rot) * lp.s;
    const c = -b;
    const d = a;
    const e = lp.cx - (LW / 2) * a - (LH / 2) * c;
    const f = lp.cy - (LW / 2) * b - (LH / 2) * d;
    el.style.visibility = "visible";
    el.style.opacity = String(lp.alpha);
    el.style.transform = `matrix(${a},${b},${c},${d},${e},${f})`;
    if (lp.clipY !== null) {
      const visible = (lp.clipY - f) / lp.s;
      el.style.clipPath = `inset(0 0 ${Math.max(0, LH - visible)}px 0)`;
    } else {
      el.style.clipPath = "none";
    }
  }

  // --- the story, as a function of scroll ------------------------------------
  let opened = false;
  let finaleArmed = true;

  function progress() {
    const r = section.getBoundingClientRect();
    const total = r.height - window.innerHeight;
    return total > 0 ? clamp(-r.top / total) : 0;
  }

  function story(p: number) {
    const { doorX, doorY, bh } = L.mailbox;
    const doorK = smooth(0.08, 0.15, p);
    const flagK = smooth(0.06, 0.12, p);

    // envelope out of the mailbox, carried to the middle on the wind
    const travel = easeInOut(span(0.13, 0.36, p));
    const sEnd = Math.min((w * (L.mobile ? 0.82 : 0.5)) / EW, (h * 0.4) / EH, 1.05);
    const sStart = (bh * 0.55) / EH;
    const x0 = doorX - 10;
    const y0 = doorY - bh * 0.5;
    const x1 = w / 2;
    const y1 = h * (L.mobile ? 0.6 : 0.58);
    const qx = lerp(x0, x1, 0.5);
    const qy = Math.min(y0, y1) - h * 0.28;
    const u = travel;
    const ex = (1 - u) * (1 - u) * x0 + 2 * (1 - u) * u * qx + u * u * x1;
    const ey = (1 - u) * (1 - u) * y0 + 2 * (1 - u) * u * qy + u * u * y1;
    const wobble = (Math.sin(u * Math.PI * 3) * 0.22 + wind.v * 0.06) * (1 - u);

    const sealK = span(0.37, 0.43, p);
    const flapK = easeInOut(span(0.41, 0.49, p));
    const away = easeInOut(span(0.62, 0.74, p));
    const env: EnvPose = {
      cx: ex,
      cy: ey + away * h * 0.7,
      s: lerp(sStart, sEnd, u),
      rot: wobble,
      alpha: 1 - away,
      flap: Math.cos(flapK * Math.PI),
      seal: sealK,
    };
    const envVisible = p > 0.125 && env.alpha > 0.01;

    // the letter rises out, then comes forward to be read
    let letter: LetterPose | null = null;
    if (p > 0.47) {
      const sIn = (env.s * EW * 0.9) / LW;
      const envTop = y1 - (EH / 2) * env.s;
      const rise = easeOutCubic(span(0.48, 0.62, p));
      const inY = envTop + (LH / 2) * sIn + 6; // hidden: top just under the edge
      const outY = envTop - (LH / 2) * sIn - 12; // fully out above it
      const sOut = Math.min((w * 0.9) / LW, (h * (L.mobile ? 0.74 : 0.8)) / LH, 1.2);
      const come = easeInOut(span(0.6, 0.74, p));
      letter = {
        cx: x1,
        cy: lerp(lerp(inY, outY, rise), h * 0.53, come),
        s: lerp(sIn, sOut, come),
        rot: wind.v * 0.012 * come,
        alpha: 1,
        clipY: rise < 1 ? envTop + 1 : null,
      };
    }

    if (!opened && p > 0.58) {
      opened = true;
      o.onLetterOpen();
    }
    if (finaleArmed && p > 0.86) {
      finaleArmed = false;
      wind.finale = 2.4;
      wind.dir = 1;
      for (let i = 0; i < 3; i++) {
        const c = clusters[Math.floor(rand() * clusters.length)];
        if (c) release(c.x, c.y, 10);
      }
    }
    if (p < 0.8) finaleArmed = true;

    return { doorK, flagK, env, envVisible, letter };
  }

  // --- frame ---------------------------------------------------------------
  let raf = 0;
  let onScreen = true;
  let tabVisible = !document.hidden;
  let running = true;
  const setRunning = () => {
    running = onScreen && tabVisible;
    last = performance.now();
  };
  const cssScroll =
    typeof CSS !== "undefined" && CSS.supports("(animation-timeline: scroll()) and (animation-range: 0% 100%)");
  let last = performance.now();
  let time = 0;

  function frame(now: number) {
    raf = requestAnimationFrame(frame);
    if (!running || !staticLayer) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const live = o.reduced ? 0 : dt;
    time += live;
    if (!o.reduced) {
      stepWind(live, time);
      stepPetals(live, time);
      stepClusters(live, time);
    }

    const p = progress();
    const S = story(p);

    // DOM copy and cue fade as the envelope comes. Where CSS scroll-driven
    // animations exist they do this on the compositor (globals.css,
    // `.ll-hero-copy`); this is the fallback.
    const copy = cssScroll ? null : o.copy();
    if (copy) {
      const k = smooth(0.02, 0.12, p);
      copy.style.opacity = String(1 - k);
      if (!o.reduced) copy.style.transform = `translate3d(0, ${-60 * k}px, 0)`;
      copy.style.visibility = k > 0.99 ? "hidden" : "visible";
    }
    const cue = cssScroll ? null : o.cue();
    if (cue) cue.style.opacity = String(1 - smooth(0, 0.04, p));

    // ---- paint, back to front ----
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.drawImage(staticLayer, 0, 0);

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    for (const c of clouds) ctx.drawImage(c.sprite, c.x, c.y, c.w, c.w * 0.42);

    if (backdrop) drawBackdrop(backdrop, false, clamp((now - bgShownAt) / 600));

    // blossom on the branches
    for (const c of clusters) {
      const cs = Math.cos(c.angle);
      const sn = Math.sin(c.angle);
      ctx.setTransform(dpr * cs, dpr * sn, -dpr * sn, dpr * cs, dpr * c.x, dpr * c.y);
      const S2 = c.size * 2.4;
      ctx.drawImage(c.sprite, c.ox - S2 / 2, c.oy - S2 / 2, S2, S2);
    }

    if (backdrop) drawPaintedMailbox(backdrop, S.doorK, S.flagK);
    else drawMailboxParts(S.doorK, S.flagK);
    drawCharacter(boy, L.boy, -pointer.nx * 8, time, 0);
    drawCharacter(girl, L.girl, -pointer.nx * 8, time, 1.7);
    // the meadow's front edge grows in front of their feet
    if (backdrop) drawBackdrop(backdrop, true, clamp((now - bgShownAt) / 600));

    // far petals and the floating hearts, behind the letter
    for (const p2 of petals) if (p2.depth < 0.9) drawPetal(p2);
    for (const hr of hearts) {
      ctx.setTransform(dpr * hr.size, 0, 0, dpr * hr.size, dpr * hr.x, dpr * hr.y);
      ctx.globalAlpha = hr.alpha;
      ctx.drawImage(heartImg, -12, -12, 24, 24);
    }
    ctx.globalAlpha = 1;

    // envelope and letter
    const el = o.letter();
    if (S.envVisible) drawEnvelopeBack(S.env);
    if (el) {
      if (drawable && !drawableFailed) {
        if (S.letter && snapshotReady) drawLetterCanvas(S.letter, el);
        else if (S.letter && performance.now() - started > 2500) {
          // HTML-in-Canvas never sent a snapshot: hand over to the DOM letter
          drawableFailed = true;
          o.onDrawableFailed();
        }
      } else {
        placeLetterDom(S.letter, el);
      }
    }
    if (S.envVisible) drawEnvelopeFront(S.env);

    // near petals blow in front of everything
    for (const p2 of petals) if (p2.depth >= 0.9) drawPetal(p2);
    ctx.globalAlpha = 1;
    if (!backdrop) drawGrass(time);
  }

  // --- the painted backdrop, bent by the wind on the GPU ----------------------
  /**
   * The back layer (`front` false) or the meadow's front band (`front` true).
   * Without WebGL the art is drawn as it is, unbent, in the back layer only.
   */
  function drawBackdrop(b: Backdrop, front: boolean, alpha: number) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (!windGl) {
      if (front) return;
      ctx.globalAlpha = alpha;
      ctx.drawImage(b.art, 0, 0);
      ctx.globalAlpha = 1;
      return;
    }
    const k = b.scale;
    const near = pointer.x > -9000;
    windGl.render(
      {
        time,
        tree: wind.v * 13 * k + shake.x * 0.06,
        grass: wind.v * 11 * k,
        pointer: [pointer.x, pointer.y, near ? clamp(pointer.vx * 0.015, -14, 14) : 0, near ? 150 : 1],
        alpha,
      },
      front,
    );
    ctx.globalAlpha = 1;
    ctx.drawImage(windGl.canvas, 0, 0);
  }

  /** Move the story's anchor points onto the painted mailbox and tree. */
  function fitToBackdrop(b: Backdrop) {
    const d = SPOTS.door;
    const c = b.toScreen((d.x0 + d.x1) / 2, (d.y0 + d.y1) / 2);
    const bh = (d.y1 - d.y0) * b.scale;
    L.mailbox.doorX = c.x + 10; // story() starts the envelope at doorX - 10
    L.mailbox.doorY = c.y + bh * 0.5; // ...and at doorY - bh / 2
    L.mailbox.bh = bh;
    L.canopy = { right: b.canopy.right, bottom: b.canopy.bottom };
  }

  /** The painted mailbox: its door swings down on the hinge, and a flag pops up. */
  function drawPaintedMailbox(b: Backdrop, doorK: number, flagK: number) {
    const d = SPOTS.door;
    const tl = b.toScreen(d.x0, d.y0);
    const dw = (d.x1 - d.x0) * b.scale;
    const dh = (d.y1 - d.y0) * b.scale;
    const hinge = tl.y + dh;
    if (doorK > 0.01) {
      // the dark inside, over the closed door baked into the backdrop
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalAlpha = 1;
      ctx.fillStyle = "#4a3238";
      ctx.beginPath();
      ctx.roundRect(tl.x, tl.y, dw, dh, [d.r * b.scale, d.r * b.scale, 2, 2]);
      ctx.fill();
      const sy = lerp(1, -0.42, easeOutCubic(doorK));
      ctx.setTransform(dpr, 0, 0, dpr * sy, dpr * tl.x, dpr * hinge);
      ctx.drawImage(sy >= 0 ? b.door : b.doorBack, 0, -dh, dw, dh);
    }

    // the flag lies along the side, and stands up when there is post
    const f = b.toScreen(SPOTS.flag.x, SPOTS.flag.y);
    const s = b.scale;
    const arm = SPOTS.flag.arm * s;
    const a = lerp(0, Math.PI / 2, easeOutCubic(flagK));
    const cs = Math.cos(a);
    const sn = Math.sin(a);
    ctx.setTransform(dpr * cs, dpr * sn, -dpr * sn, dpr * cs, dpr * f.x, dpr * f.y);
    ctx.globalAlpha = 1;
    ctx.lineJoin = "round";
    ctx.fillStyle = "#8a6870";
    ctx.strokeStyle = "rgba(74,50,56,0.85)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(-arm, -2.2 * s, arm, 4.4 * s, 2 * s);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#e0577f";
    ctx.beginPath();
    ctx.roundRect(-arm - 1 * s, -2.2 * s, arm * 0.34, 15 * s, 2.5 * s);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,0.35)";
    ctx.fillRect(-arm + 1.5 * s, 0, arm * 0.1, 10 * s);
    ctx.fillStyle = "#6f5058";
    ctx.beginPath();
    ctx.arc(0, 0, 3.4 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }

  // --- sizing --------------------------------------------------------------
  function resize() {
    const r = canvas.getBoundingClientRect();
    w = Math.max(1, r.width);
    h = Math.max(1, r.height);
    dpr = Math.min(window.devicePixelRatio || 1, w < 768 ? 1.5 : 2);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    L = layout();
    backdrop = bgReady ? makeBackdrop(bgImg, w, h, dpr, L.mobile) : null;
    if (backdrop) {
      fitToBackdrop(backdrop);
      if (!windGl) windGl = createWindGl();
      windGl?.setArt(backdrop.art, backdrop.weights, dpr);
    }
    paintStatic();
    makeLiving();
  }

  resize();
  const ro = new ResizeObserver(() => resize());
  ro.observe(canvas);
  // Pause while the browser skips rendering the section (it has
  // `content-visibility: auto`), which also wakes us just before it's seen.
  // Older browsers get an IntersectionObserver with the same head start.
  const onCv = (e: Event) => {
    onScreen = !(e as Event & { skipped: boolean }).skipped;
    setRunning();
  };
  let io: IntersectionObserver | null = null;
  if ("contentVisibility" in document.documentElement.style) {
    section.addEventListener("contentvisibilityautostatechange", onCv);
  } else {
    io = new IntersectionObserver(
      ([e]) => {
        onScreen = e.isIntersecting;
        setRunning();
      },
      { rootMargin: "200px" },
    );
    io.observe(section);
  }
  const onVis = () => {
    tabVisible = !document.hidden;
    setRunning();
  };
  document.addEventListener("visibilitychange", onVis);
  stage.addEventListener("pointermove", onMove, { passive: true });
  stage.addEventListener("pointerleave", onLeave);
  stage.addEventListener("pointerdown", onDown);
  raf = requestAnimationFrame(frame);

  return {
    destroy() {
      destroyed = true;
      cancelAnimationFrame(raf);
      windGl?.destroy();
      ro.disconnect();
      io?.disconnect();
      section.removeEventListener("contentvisibilityautostatechange", onCv);
      document.removeEventListener("visibilitychange", onVis);
      stage.removeEventListener("pointermove", onMove);
      stage.removeEventListener("pointerleave", onLeave);
      stage.removeEventListener("pointerdown", onDown);
      if (drawable) drawable.onpaint = null;
    },
  };
}
