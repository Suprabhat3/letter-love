// Confession scene 3 — Jar of Butterflies.
//
// Golden hour in a meadow: the sun going down behind lavender hills,
// fireflies starting up. On a tree stump, a glass jar with a pink ribbon and a
// tag — "for {name}" — full of butterflies: every one the recipient ever gave
// the sender. Tap to twist the lid: once, twice, three times, and it pops.
// The butterflies pour out, far more than the jar should hold, wheel round the
// meadow, and settle into the sky in the shape of their name.

import {
  clamp,
  drawParticles,
  easeOutCubic,
  ensureFont,
  glow,
  hashString,
  mulberry32,
  offscreen,
  stamp,
  stepParticles,
  type Particle,
  type Pt,
  type SceneFactory,
} from "./engine";
import { PENTA, drawSprite, namePoints, scriptFont, textSprite, type Sprite } from "./loveKit";
import { painting } from "./paintedOpening";

// Painted art (see OPENING-ART-BRIEFS.md), in each image's pixels.
const PLATES = {
  wide: { name: "butterflies/meadow-wide", stump: [1195, 931, 197, 39], sun: [1713, 691] },
  tall: { name: "butterflies/meadow-tall", stump: [665, 1529, 302, 73], sun: [941, 1074] },
} as const;
/** The three jar layers share one 900 × 1300 space. */
const JAR = {
  w: 900,
  h: 1300,
  neck: [424, 112, 442],
  /** The top of the rim, for keeping the name sky clear. */
  rimTop: 60,
  body: [149, 520, 686, 1047],
  base: [421, 1245],
  tag: [733, 486, 122, 150],
  tagTurn: (-16 * Math.PI) / 180,
} as const;
/** jar-lid: 600 × 300, painted about 527px wide, turning about its centre. */
const LID = { w: 600, h: 300, painted: 527, pivot: [300, 150] } as const;
/** butterflies: 3 × 6 cells, one kind per row in WINGS order; open → closed. */
const CELL = 256;

const TWISTS = 3;
const IN_JAR = 14;
const WINGS: [string, string][] = [
  ["#ffc2da", "#ff5d93"],
  ["#ffe08a", "#ff9a3d"],
  ["#dcc6ff", "#8b5cf6"],
  ["#bfeeff", "#3f9be0"],
  ["#ffc4b8", "#ff6f61"],
  ["#fff3c4", "#ffc23d"],
];

const spriteCache = new Map<string, Sprite>();

/** A butterfly seen from above, wings open, head up. */
function butterflySprite(c1: string, c2: string): Sprite {
  const key = `${c1}|${c2}`;
  const hit = spriteCache.get(key);
  if (hit) return hit;
  const S = 64;
  const { canvas, ctx: c } = offscreen(S, S, 2);
  const cx = 32;
  const cy = 33;
  for (const side of [-1, 1]) {
    // Forewing.
    c.beginPath();
    c.moveTo(cx, cy - 2);
    c.bezierCurveTo(cx + side * 9, cy - 27, cx + side * 30, cy - 27, cx + side * 29, cy - 8);
    c.bezierCurveTo(cx + side * 28, cy + 1, cx + side * 12, cy + 3, cx, cy + 1);
    c.closePath();
    const fg = c.createRadialGradient(cx + side * 8, cy - 4, 2, cx + side * 18, cy - 12, 22);
    fg.addColorStop(0, c1);
    fg.addColorStop(1, c2);
    c.fillStyle = fg;
    c.fill();
    c.strokeStyle = "rgba(60,20,40,0.55)";
    c.lineWidth = 1.3;
    c.stroke();
    // Hindwing.
    c.beginPath();
    c.moveTo(cx, cy + 1);
    c.bezierCurveTo(cx + side * 17, cy + 2, cx + side * 23, cy + 15, cx + side * 14, cy + 23);
    c.bezierCurveTo(cx + side * 8, cy + 27, cx + side * 2, cy + 16, cx, cy + 6);
    c.closePath();
    const hg = c.createRadialGradient(cx + side * 6, cy + 6, 1, cx + side * 12, cy + 14, 16);
    hg.addColorStop(0, c1);
    hg.addColorStop(1, c2);
    c.fillStyle = hg;
    c.fill();
    c.stroke();
    // Spots.
    c.fillStyle = "rgba(255,255,255,0.75)";
    c.beginPath();
    c.arc(cx + side * 22, cy - 13, 2.6, 0, Math.PI * 2);
    c.arc(cx + side * 13, cy + 15, 1.8, 0, Math.PI * 2);
    c.fill();
  }
  // Body and antennae.
  c.fillStyle = "#3a2030";
  c.beginPath();
  c.ellipse(cx, cy + 4, 1.9, 11, 0, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = "#3a2030";
  c.lineWidth = 1;
  c.beginPath();
  c.moveTo(cx - 0.5, cy - 6);
  c.quadraticCurveTo(cx - 3, cy - 14, cx - 7, cy - 18);
  c.moveTo(cx + 0.5, cy - 6);
  c.quadraticCurveTo(cx + 3, cy - 14, cx + 7, cy - 18);
  c.stroke();
  c.beginPath();
  c.arc(cx - 7, cy - 18, 1.3, 0, Math.PI * 2);
  c.arc(cx + 7, cy - 18, 1.3, 0, Math.PI * 2);
  c.fill();
  const sprite = { canvas, w: S, h: S };
  spriteCache.set(key, sprite);
  return sprite;
}

interface Fly {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  phase: number;
  flap: number;
  scale: number;
  wander: number;
  /** Row in the sprite sheet, and the WINGS colours of the fallback. */
  kind: number;
  sprite: Sprite;
  state: "jar" | "queued" | "free" | "form" | "home";
  at: number;
  /** Index into the name points, or -1. */
  slot: number;
  /** Returning home after being scattered. */
  backAt: number;
}

interface Firefly {
  x: number;
  y: number;
  vx: number;
  vy: number;
  ph: number;
  sp: number;
}

export const createButterflies: SceneFactory = (stage, io) => {
  const { ctx } = stage;
  const rand = mulberry32(hashString(`${io.seed}:butterflies`));
  const name = io.to.trim() || "You";

  let w = 0;
  let h = 0;
  let back: HTMLCanvasElement;
  let front: HTMLCanvasElement;
  let dusk: HTMLCanvasElement | null = null;
  let tagSprite: Sprite | null = null;
  let tagCard: HTMLCanvasElement | null = null;
  let nameSprite: Sprite | null = null;

  const plates = { wide: painting(PLATES.wide.name), tall: painting(PLATES.tall.name) };
  const jarBack = painting("butterflies/jar-back");
  const jarFront = painting("butterflies/jar-front");
  const lidImage = painting("butterflies/jar-lid");
  const sheet = painting("butterflies/butterflies");
  const shape = () => (w / h < 0.9 ? "tall" : "wide");
  /** The meadow painting the layout was made from, or null for the drawn one. */
  let painted: HTMLImageElement | null = null;
  let plateRect = { x: 0, y: 0, w: 0, h: 0 };

  // The jar.
  let jx = 0;
  let jb = 0;
  /** Body width; and base to neck centre, where the lid sits. */
  let JW = 0;
  let JH = 0;
  let neckW = 0;
  let sunX = 0;
  let sunY = 0;
  /** Screen px per jar-image px, and where that image's corner sits. */
  let J = 0;
  let jarX = 0;
  let jarY = 0;
  let stumpRx = 0;
  let stumpRy = 0;
  let lidFloor = 0;
  /** The jar size of the drawn scene; butterflies keep that scale. */
  let sizeRef = 160;

  let pts: Pt[] = [];
  let flyScale = 0.5;
  let nameY = 0;

  const flies: Fly[] = [];
  const fireflies: Firefly[] = [];
  const sparks: Particle[] = [];

  let phase: "jar" | "open" | "form" | "named" | "done" = "jar";
  let twists = 0;
  let twistT = -10;
  let lidAngle = 0;
  const lid = { x: 0, y: 0, vx: 0, vy: 0, rot: 0, vr: 0, off: false, rest: false };
  let releaseEnd = Infinity;
  let formT = Infinity;
  let namedT = Infinity;
  let tipped = false;
  let time = 0;

  /** Sprite scale that makes a butterfly with `scale` 1 about 40px across. */
  const sizeBase = () => clamp(sizeRef / 160, 0.75, 1.2) * 0.62;

  const interior = () => {
    if (painted) {
      const [x0, y0, x1, y1] = JAR.body;
      const inset = (x1 - x0) * 0.08;
      return {
        x0: jarX + (x0 + inset) * J,
        x1: jarX + (x1 - inset) * J,
        y0: jarY + (y0 + inset * 0.5) * J,
        y1: jarY + (y1 - inset * 0.6) * J,
      };
    }
    return {
      x0: jx - JW / 2 + JW * 0.1,
      x1: jx + JW / 2 - JW * 0.1,
      y0: jb - JH + JH * 0.24,
      y1: jb - JH * 0.08,
    };
  };

  /**
   * Cover the screen with the meadow, then lean in from the top until the
   * stump sits low enough for the jar to stand under the name sky. The jar
   * is sized from the stump, but never reaches up into where the name forms.
   */
  function layoutPainted(img: HTMLImageElement) {
    const plate = PLATES[shape()];
    let s = Math.max(w / img.width, h / img.height);
    let ox = (w - img.width * s) / 2;
    let oy = (h - img.height * s) / 2;
    const z = clamp((h * 0.745) / (oy + plate.stump[1] * s), 1, 1.2);
    s *= z;
    ox = w / 2 + (ox - w / 2) * z;
    oy *= z;
    plateRect = { x: ox, y: oy, w: img.width * s, h: img.height * s };
    const scx = ox + plate.stump[0] * s;
    const scy = oy + plate.stump[1] * s;
    stumpRx = plate.stump[2] * s;
    stumpRy = plate.stump[3] * s;
    sunX = ox + plate.sun[0] * s;
    sunY = oy + plate.sun[1] * s;

    // Seated a hair behind the stump top's centre.
    jb = scy - stumpRy * 0.05;
    const body = JAR.body[2] - JAR.body[0];
    const tall = JAR.base[1] - JAR.rimTop;
    J = Math.min((stumpRx * 2) / body, (h * 0.42) / tall, (jb - h * 0.39) / tall);
    J = Math.max(J, (h * 0.16) / tall);
    jarX = scx - JAR.base[0] * J;
    jarY = jb - JAR.base[1] * J;
    jx = jarX + JAR.neck[0] * J;
    JW = body * J;
    JH = (JAR.base[1] - JAR.neck[1]) * J;
    neckW = JAR.neck[2] * J;
    // The lid lands in the grass beside the stump.
    lidFloor = jb + stumpRx;
  }

  // -------------------------------------------------------------------------
  // The meadow at golden hour
  // -------------------------------------------------------------------------

  function buildScene() {
    // Evening drawing in over the sky while their name forms, so it reads.
    const d = offscreen(w, h, 1);
    const dg = d.ctx.createLinearGradient(0, 0, 0, h * 0.62);
    dg.addColorStop(0, "rgba(28,14,60,0.42)");
    dg.addColorStop(0.55, "rgba(40,18,70,0.24)");
    dg.addColorStop(1, "rgba(40,18,70,0)");
    d.ctx.fillStyle = dg;
    d.ctx.fillRect(0, 0, w, h);
    dusk = d.canvas;
    if (painted) buildPainted(painted);
    else buildMeadow();
  }

  function buildPainted(img: HTMLImageElement) {
    const { dpr } = stage;
    const b = offscreen(w, h, dpr);
    const c = b.ctx;
    c.imageSmoothingQuality = "high";
    c.drawImage(img, plateRect.x, plateRect.y, plateRect.w, plateRect.h);
    // The jar's soft shadow on the stump, away from the sun.
    const rx = JW * 0.62;
    c.save();
    c.translate(jx - JW * 0.08, jb + stumpRy * 0.08);
    c.scale(1, stumpRy / stumpRx);
    const sg = c.createRadialGradient(0, 0, 0, 0, 0, rx);
    sg.addColorStop(0, "rgba(60,28,12,0.42)");
    sg.addColorStop(0.6, "rgba(60,28,12,0.2)");
    sg.addColorStop(1, "rgba(60,28,12,0)");
    c.fillStyle = sg;
    c.beginPath();
    c.arc(0, 0, rx, 0, Math.PI * 2);
    c.fill();
    c.restore();
    back = b.canvas;

    const f = offscreen(w, h, 1);
    const fc = f.ctx;
    const v = fc.createRadialGradient(w / 2, h * 0.5, Math.min(w, h) * 0.4, w / 2, h * 0.5, Math.max(w, h) * 0.8);
    v.addColorStop(0, "rgba(0,0,0,0)");
    v.addColorStop(1, "rgba(30,10,40,0.32)");
    fc.fillStyle = v;
    fc.fillRect(0, 0, w, h);
    front = f.canvas;
  }

  /** The drawn meadow, until the painting arrives. */
  function buildMeadow() {
    const { dpr } = stage;
    const r = mulberry32(hashString(`${io.seed}:meadow-dusk`));
    const horizon = h * 0.64;

    // --- Back: sky, sun, clouds, hills, meadow --------------------------
    const b = offscreen(w, h, dpr);
    const c = b.ctx;
    const sky = c.createLinearGradient(0, 0, 0, horizon);
    sky.addColorStop(0, "#2e2f78");
    sky.addColorStop(0.32, "#7b4f9e");
    sky.addColorStop(0.6, "#e07a9a");
    sky.addColorStop(0.85, "#ffb27a");
    sky.addColorStop(1, "#ffd98f");
    c.fillStyle = sky;
    c.fillRect(0, 0, w, horizon + 4);

    // A few early stars up high.
    for (let i = 0; i < 30; i++) {
      c.globalAlpha = 0.2 + r() * 0.5;
      c.fillStyle = "#fff";
      c.fillRect(r() * w, r() * horizon * 0.25, 1.2, 1.2);
    }
    c.globalAlpha = 1;

    // The sun, sinking.
    sunX = w * (w > h ? 0.72 : 0.7);
    sunY = horizon - h * 0.03;
    c.globalCompositeOperation = "lighter";
    c.drawImage(glow("#ffb35c", 0.12), sunX - h * 0.6, sunY - h * 0.6, h * 1.2, h * 1.2);
    c.drawImage(glow("#fff0c2", 0.3), sunX - h * 0.12, sunY - h * 0.12, h * 0.24, h * 0.24);
    c.globalCompositeOperation = "source-over";
    c.fillStyle = "#fff4d6";
    c.beginPath();
    c.arc(sunX, sunY, clamp(h * 0.045, 18, 44), 0, Math.PI * 2);
    c.fill();

    // Long thin clouds, lit from below.
    for (let i = 0; i < 6; i++) {
      const cx = r() * w;
      const cy = horizon * (0.25 + r() * 0.5);
      const cw = w * (0.18 + r() * 0.3);
      const ch = 4 + r() * 8;
      const cg = c.createLinearGradient(0, cy - ch, 0, cy + ch);
      cg.addColorStop(0, "rgba(150,90,160,0.35)");
      cg.addColorStop(1, "rgba(255,190,150,0.55)");
      c.fillStyle = cg;
      c.beginPath();
      c.ellipse(cx, cy, cw / 2, ch, 0, 0, Math.PI * 2);
      c.fill();
    }

    // Hills, far to near, hazier the further they are.
    const hills: [string, number, number][] = [
      ["#b4789f", 0.06, 0.55],
      ["#8a5a8f", 0.04, 0.6],
      ["#5f3f70", 0.035, 0.64],
    ];
    for (const [color, amp, base] of hills) {
      const y0 = h * base;
      c.fillStyle = color;
      c.beginPath();
      c.moveTo(0, h);
      // More rolls across a wide screen, so the hills don't flatten out.
      const wide = Math.max(1, w / h);
      const f1 = (1.5 + r() * 2) * wide;
      const f2 = (4 + r() * 3) * wide;
      const o1 = r() * 6;
      const o2 = r() * 6;
      for (let x = 0; x <= w; x += 6) {
        const u = x / w;
        c.lineTo(x, y0 - h * amp * (0.6 * Math.sin(u * f1 + o1) + 0.4 * Math.sin(u * f2 + o2)));
      }
      c.lineTo(w, h);
      c.closePath();
      c.fill();
      // Sun haze over each layer.
      const haze = c.createRadialGradient(sunX, sunY, 0, sunX, sunY, w * 0.7);
      haze.addColorStop(0, "rgba(255,190,130,0.35)");
      haze.addColorStop(1, "rgba(255,190,130,0)");
      c.fillStyle = haze;
      c.fill();
    }

    // The meadow, backlit: gold at the top where the light catches it.
    const mY = h * 0.66;
    const meadow = c.createLinearGradient(0, mY, 0, h);
    meadow.addColorStop(0, "#c98a55");
    meadow.addColorStop(0.25, "#8a6a3f");
    meadow.addColorStop(1, "#3b3322");
    c.fillStyle = meadow;
    c.beginPath();
    c.moveTo(0, mY + 6);
    for (let x = 0; x <= w; x += 10) c.lineTo(x, mY + Math.sin(x * 0.01) * 4);
    c.lineTo(w, h);
    c.lineTo(0, h);
    c.closePath();
    c.fill();
    // Far grass texture.
    for (let i = 0; i < w * 0.9; i++) {
      const x = r() * w;
      const y = mY + r() * (h - mY);
      const k = (y - mY) / (h - mY);
      const len = 3 + k * 12;
      c.strokeStyle = r() < 0.4 ? `rgba(255,200,120,${0.35 * (1 - k)})` : `rgba(40,35,20,${0.25 + k * 0.3})`;
      c.lineWidth = 0.8 + k;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + (r() - 0.5) * 4, y - len);
      c.stroke();
    }
    // Wildflowers.
    for (let i = 0; i < 40; i++) {
      const y = mY + 10 + r() * (h - mY - 10);
      const k = (y - mY) / (h - mY);
      c.fillStyle = ["#ffd1e1", "#fff2c2", "#d8c2ff", "#ffb08a"][Math.floor(r() * 4)];
      c.globalAlpha = 0.8;
      c.beginPath();
      c.arc(r() * w, y, 1.2 + k * 2.6, 0, Math.PI * 2);
      c.fill();
    }
    c.globalAlpha = 1;

    // The stump the jar sits on.
    const sw = JW * 1.5;
    const sTop = jb;
    const sBot = jb + clamp(h * 0.1, 50, 110);
    const bark = c.createLinearGradient(jx - sw / 2, 0, jx + sw / 2, 0);
    bark.addColorStop(0, "#2e1d13");
    bark.addColorStop(0.55, "#4d3220");
    bark.addColorStop(0.85, "#8a5a36");
    bark.addColorStop(1, "#5a3a24");
    c.fillStyle = bark;
    c.beginPath();
    c.moveTo(jx - sw / 2, sTop);
    c.lineTo(jx - sw / 2 - 8, sBot);
    c.quadraticCurveTo(jx - sw / 2 - 26, sBot + 10, jx - sw / 2 - 30, sBot + 14);
    c.lineTo(jx + sw / 2 + 30, sBot + 14);
    c.quadraticCurveTo(jx + sw / 2 + 24, sBot + 8, jx + sw / 2 + 8, sBot);
    c.lineTo(jx + sw / 2, sTop);
    c.closePath();
    c.fill();
    c.strokeStyle = "rgba(20,10,5,0.35)";
    c.lineWidth = 1.5;
    for (let i = 0; i < 7; i++) {
      const x = jx - sw / 2 + (sw * (i + 0.5)) / 7;
      c.beginPath();
      c.moveTo(x, sTop + 6);
      c.lineTo(x + (r() - 0.5) * 6, sBot);
      c.stroke();
    }
    // Its top, with rings.
    const ry = sw * 0.12;
    c.fillStyle = "#c79a6b";
    c.beginPath();
    c.ellipse(jx, sTop, sw / 2, ry, 0, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = "rgba(110,70,40,0.5)";
    c.lineWidth = 1;
    for (let k = 0.25; k < 1; k += 0.22) {
      c.beginPath();
      c.ellipse(jx, sTop, (sw / 2) * k, ry * k, 0, 0, Math.PI * 2);
      c.stroke();
    }
    // The jar's shadow on the stump, away from the sun.
    c.fillStyle = "rgba(60,30,15,0.35)";
    c.beginPath();
    c.ellipse(jx - JW * 0.12, sTop + 1, JW * 0.55, ry * 0.6, 0, 0, Math.PI * 2);
    c.fill();
    back = b.canvas;

    // --- Front: near grass silhouettes, warm grade, vignette -------------
    const f = offscreen(w, h, dpr);
    const fc = f.ctx;
    for (let i = 0; i < w / 3; i++) {
      const x = r() * w;
      const base = h + 4;
      const len = h * (0.04 + r() * 0.09);
      const lean = (r() - 0.5) * 30;
      fc.strokeStyle = r() < 0.3 ? "rgba(90,70,35,0.95)" : "rgba(35,30,18,0.95)";
      fc.lineWidth = 1.5 + r() * 1.5;
      fc.beginPath();
      fc.moveTo(x, base);
      fc.quadraticCurveTo(x + lean * 0.3, base - len * 0.6, x + lean, base - len);
      fc.stroke();
      // Backlit tips.
      if (r() < 0.35) {
        fc.strokeStyle = "rgba(255,200,120,0.55)";
        fc.lineWidth = 1;
        fc.beginPath();
        fc.moveTo(x + lean * 0.8, base - len * 0.85);
        fc.lineTo(x + lean, base - len);
        fc.stroke();
      }
    }
    const grade = fc.createRadialGradient(sunX, sunY, 0, sunX, sunY, Math.max(w, h));
    grade.addColorStop(0, "rgba(255,170,90,0.12)");
    grade.addColorStop(1, "rgba(80,40,90,0.12)");
    fc.fillStyle = grade;
    fc.fillRect(0, 0, w, h);
    const v = fc.createRadialGradient(w / 2, h * 0.5, Math.min(w, h) * 0.35, w / 2, h * 0.5, Math.max(w, h) * 0.8);
    v.addColorStop(0, "rgba(0,0,0,0)");
    v.addColorStop(1, "rgba(30,10,40,0.45)");
    fc.fillStyle = v;
    fc.fillRect(0, 0, w, h);
    front = f.canvas;
  }

  // -------------------------------------------------------------------------
  // The jar
  // -------------------------------------------------------------------------

  /** The jar's outline: a rounded body, shoulders, a neck. */
  function jarPath(c: CanvasRenderingContext2D) {
    const x0 = jx - JW / 2;
    const x1 = jx + JW / 2;
    const top = jb - JH;
    const neckY = top + JH * 0.1;
    const shoulder = top + JH * 0.22;
    const R = JW * 0.16;
    c.beginPath();
    c.moveTo(jx - neckW / 2, top);
    c.lineTo(jx - neckW / 2, neckY);
    c.quadraticCurveTo(x0, neckY + JH * 0.02, x0, shoulder);
    c.lineTo(x0, jb - R);
    c.quadraticCurveTo(x0, jb, x0 + R, jb);
    c.lineTo(x1 - R, jb);
    c.quadraticCurveTo(x1, jb, x1, jb - R);
    c.lineTo(x1, shoulder);
    c.quadraticCurveTo(x1, neckY + JH * 0.02, jx + neckW / 2, neckY);
    c.lineTo(jx + neckW / 2, top);
    c.closePath();
  }

  /** Draws one of the jar layers in place; false if it isn't loaded yet. */
  function jarLayer(img: HTMLImageElement) {
    if (!painted || !img.naturalWidth) return false;
    ctx.drawImage(img, jarX, jarY, JAR.w * J, JAR.h * J);
    return true;
  }

  function drawJarBack() {
    if (jarLayer(jarBack)) return;
    jarPath(ctx);
    const g = ctx.createLinearGradient(jx - JW / 2, 0, jx + JW / 2, 0);
    g.addColorStop(0, "rgba(255,230,210,0.14)");
    g.addColorStop(0.5, "rgba(255,240,230,0.05)");
    g.addColorStop(1, "rgba(255,200,160,0.2)");
    ctx.fillStyle = g;
    ctx.fill();
  }

  function drawJarFront() {
    if (jarLayer(jarFront)) {
      // Their name, written on the painted tag.
      if (tagCard) {
        const [tx, ty, tw, th] = JAR.tag;
        ctx.save();
        ctx.translate(jarX + tx * J, jarY + ty * J);
        ctx.rotate(JAR.tagTurn);
        ctx.globalAlpha = 0.92;
        ctx.drawImage(tagCard, (-tw / 2) * J, (-th / 2) * J, tw * J, th * J);
        ctx.restore();
      }
      return;
    }
    jarPath(ctx);
    ctx.strokeStyle = "rgba(255,245,235,0.55)";
    ctx.lineWidth = 2;
    ctx.stroke();
    const top = jb - JH;
    // Glass highlights: a long one on the left, a thin one on the right,
    // warm because the sun is on that side.
    ctx.fillStyle = "rgba(255,255,255,0.28)";
    ctx.beginPath();
    ctx.ellipse(jx - JW * 0.33, jb - JH * 0.46, JW * 0.045, JH * 0.28, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(255,210,150,0.35)";
    ctx.beginPath();
    ctx.ellipse(jx + JW * 0.38, jb - JH * 0.42, JW * 0.02, JH * 0.24, 0, 0, Math.PI * 2);
    ctx.fill();
    // The thick base.
    ctx.strokeStyle = "rgba(255,240,225,0.35)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(jx, jb - 4, JW * 0.42, 5, 0, 0, Math.PI);
    ctx.stroke();

    // Ribbon and bow round the neck.
    const neckY = top + JH * 0.1;
    ctx.fillStyle = "#ff6f9c";
    ctx.fillRect(jx - neckW / 2 - 1, neckY - JH * 0.035, neckW + 2, JH * 0.05);
    const bx = jx + neckW * 0.18;
    const by = neckY - JH * 0.01;
    const bs = JW * 0.11;
    ctx.fillStyle = "#ff5d93";
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.bezierCurveTo(bx + side * bs * 1.4, by - bs * 1.1, bx + side * bs * 1.6, by + bs * 0.6, bx, by);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(bx + side * bs * 0.7, by + bs * 1.4);
      ctx.lineTo(bx + side * bs * 0.35, by + bs * 1.3);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = "#e0467a";
    ctx.beginPath();
    ctx.arc(bx, by, bs * 0.28, 0, Math.PI * 2);
    ctx.fill();

    // The tag: "for {name}", swinging slightly on its string.
    if (tagSprite) {
      const sway = Math.sin(time * 1.3) * 0.08;
      const ax = jx + JW * 0.32;
      const ay = neckY + JH * 0.04;
      const len = JH * 0.18;
      const tx = ax + Math.sin(sway + 0.5) * len;
      const ty = ay + Math.cos(sway + 0.5) * len;
      ctx.strokeStyle = "rgba(255,240,230,0.8)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.quadraticCurveTo(ax, ay, tx, ty);
      ctx.stroke();
      const tw = Math.max(JW * 0.5, tagSprite.w * 0.62 + 18);
      const th = JH * 0.16;
      ctx.save();
      ctx.translate(tx, ty);
      ctx.rotate(-0.25 + sway);
      ctx.fillStyle = "rgba(60,30,20,0.25)";
      ctx.fillRect(-tw * 0.15 + 2, 2, tw, th);
      ctx.fillStyle = "#fbf1df";
      ctx.beginPath();
      ctx.moveTo(-tw * 0.15, th * 0.25);
      ctx.lineTo(-tw * 0.15 + th * 0.25, 0);
      ctx.lineTo(tw * 0.85, 0);
      ctx.lineTo(tw * 0.85, th);
      ctx.lineTo(-tw * 0.15 + th * 0.25, th);
      ctx.lineTo(-tw * 0.15, th * 0.75);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#c9a57a";
      ctx.beginPath();
      ctx.arc(-tw * 0.15 + th * 0.3, th / 2, 2, 0, Math.PI * 2);
      ctx.fill();
      const s = Math.min(0.62, (tw * 0.95) / tagSprite.w);
      ctx.drawImage(tagSprite.canvas, -tw * 0.15 + th * 0.5, th / 2 - (tagSprite.h * s) / 2, tagSprite.w * s, tagSprite.h * s);
      ctx.restore();
    }
  }

  function drawLid() {
    if (painted && lidImage.naturalWidth) {
      const ls = (neckW * 1.06) / LID.painted;
      let x = jx;
      let y = jb - JH;
      let rot = 0;
      if (lid.off) {
        x = lid.x;
        y = lid.y;
        rot = lid.rot;
      } else {
        // A twist: a shudder, and each turn it sits a little looser.
        const k = Math.max(0, 1 - (time - twistT) / 0.35);
        rot = Math.sin((time - twistT) * 40) * 0.05 * k + lidAngle * 0.025;
        y -= k * 2 + lidAngle * JH * 0.006;
      }
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.drawImage(lidImage, -LID.pivot[0] * ls, -LID.pivot[1] * ls, LID.w * ls, LID.h * ls);
      ctx.restore();
      return;
    }
    const lw = neckW * 1.12;
    const lh = JH * 0.1;
    let x = jx;
    let y = jb - JH - lh / 2 + 2;
    let rot = 0;
    if (lid.off) {
      x = lid.x;
      y = lid.y;
      rot = lid.rot;
    } else {
      // A twist: a little shudder.
      const k = Math.max(0, 1 - (time - twistT) / 0.35);
      rot = Math.sin((time - twistT) * 40) * 0.05 * k;
      y -= k * 2;
    }
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    const g = ctx.createLinearGradient(-lw / 2, 0, lw / 2, 0);
    g.addColorStop(0, "#8a6a2a");
    g.addColorStop(0.3, "#f2d48a");
    g.addColorStop(0.55, "#c9a04a");
    g.addColorStop(1, "#6e5220");
    ctx.fillStyle = g;
    ctx.fillRect(-lw / 2, -lh / 2, lw, lh);
    // Ridges: these slide sideways as it turns.
    ctx.strokeStyle = "rgba(70,50,15,0.45)";
    ctx.lineWidth = 1;
    const n = 14;
    for (let i = 0; i < n; i++) {
      const u = ((i / n + lidAngle * 0.25) % 1 + 1) % 1;
      const xx = -lw / 2 + lw * (0.5 - 0.5 * Math.cos(u * Math.PI));
      ctx.beginPath();
      ctx.moveTo(xx, -lh / 2 + 2);
      ctx.lineTo(xx, lh / 2 - 2);
      ctx.stroke();
    }
    // Top face.
    ctx.fillStyle = "#e9c87a";
    ctx.beginPath();
    ctx.ellipse(0, -lh / 2, lw / 2, lh * 0.28, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // -------------------------------------------------------------------------

  function spawnFly(state: Fly["state"]): Fly {
    const kind = Math.floor(rand() * WINGS.length);
    const [c1, c2] = WINGS[kind];
    const box = interior();
    const f: Fly = {
      x: box.x0 + rand() * (box.x1 - box.x0),
      y: box.y0 + rand() * (box.y1 - box.y0),
      vx: (rand() - 0.5) * 60,
      vy: (rand() - 0.5) * 60,
      rot: 0,
      phase: rand() * 6,
      flap: 16 + rand() * 8,
      scale: 1,
      wander: rand() * 6,
      kind,
      sprite: butterflySprite(c1, c2),
      state,
      at: 0,
      slot: -1,
      backAt: 0,
    };
    flies.push(f);
    return f;
  }

  async function buildName() {
    await ensureFont(scriptFont(60));
    nameY = h * 0.27;
    const res = await namePoints(name, w, h, w / 2, nameY, w * 0.86, h * 0.2, 60);
    pts = res.pts;
    // Small enough at home that the letters stay letters.
    flyScale = clamp(res.px * 0.17, 12, 22) / 64 / sizeBase();
    nameSprite = textSprite(name, scriptFont(res.px), "rgba(255,246,236,0.9)", "rgba(255,120,170,0.9)", 18);
    // Anyone already home moves with the new layout.
    for (const f of flies) if (f.slot >= pts.length) f.slot = -1;
  }

  /** "for {name}" in ink, sized to the painted tag's blank area. */
  function writeTag() {
    const [, , tw, th] = JAR.tag;
    const { canvas, ctx: c } = offscreen(tw, th, 3);
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillStyle = "#5e2a2c";
    c.font = scriptFont(30);
    c.fillText("for", tw / 2, th * 0.3);
    let px = 46;
    c.font = scriptFont(px);
    const fit = tw * 0.9;
    const m = c.measureText(name).width;
    if (m > fit) px = Math.max(14, (px * fit) / m);
    c.font = scriptFont(px);
    c.fillText(name, tw / 2, th * 0.62, fit);
    return canvas;
  }

  function layout() {
    w = stage.w;
    h = stage.h;
    sizeRef = clamp(Math.min(w * 0.36, h * 0.23), 100, 220);
    const plate = plates[shape()];
    painted = plate.naturalWidth ? plate : null;
    if (painted) layoutPainted(painted);
    else {
      JW = sizeRef;
      JH = JW * 1.25;
      neckW = JW * 0.64;
      jx = w / 2;
      jb = h * 0.74;
      lidFloor = jb + clamp(h * 0.12, 60, 120);
    }
    buildScene();
    void (async () => {
      await ensureFont(scriptFont(30));
      tagSprite = textSprite(`for ${name}`, scriptFont(clamp(JW * 0.16, 15, 26)), "#7a2a3e", "rgba(0,0,0,0)", 0);
      tagCard = writeTag();
    })();
    void buildName();
    fireflies.length = 0;
    const n = Math.round(clamp((w * h) / 30000, 12, 36));
    for (let i = 0; i < n; i++) {
      fireflies.push({ x: rand() * w, y: h * (0.45 + rand() * 0.5), vx: (rand() - 0.5) * 10, vy: (rand() - 0.5) * 8, ph: rand() * 6, sp: 1 + rand() * 2 });
    }
  }

  layout();
  for (let i = 0; i < IN_JAR; i++) spawnFly("jar");
  io.hint("Someone's been keeping these in a jar for you…");

  function sparkle(x: number, y: number, n: number, spread = 100) {
    for (let i = 0; i < n; i++) {
      const a = rand() * Math.PI * 2;
      const s = spread * (0.3 + rand() * 0.7);
      sparks.push({
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s - 20,
        life: 0.6 + rand() * 0.7,
        max: 1.3,
        color: rand() < 0.5 ? "#ffd27a" : rand() < 0.5 ? "#ff9ec4" : "#ffffff",
        size: 1.4 + rand() * 1.3,
        drag: 0.93,
        gravity: 20,
        twinkle: true,
      });
    }
  }

  function twist() {
    if (phase !== "jar" || time - twistT < 0.3) return;
    twists++;
    twistT = time;
    io.sound.creak();
    // The butterflies feel it.
    for (const f of flies) {
      f.vx += (rand() - 0.5) * 160;
      f.vy += (rand() - 0.5) * 160;
    }
    if (twists < TWISTS) {
      io.hint(twists === 1 ? "It's loosening… again!" : "One more twist!");
      return;
    }
    // Pop.
    phase = "open";
    io.sound.pop();
    io.sound.flutter(0.08);
    io.hint("So many butterflies…");
    lid.off = true;
    lid.x = jx;
    lid.y = jb - JH - JH * 0.05;
    // Off to the side, landing in the grass by the stump.
    lid.vy = -340;
    if (painted) {
      // Clear of the stump: time the arc to land beside it.
      const fall = Math.max(0, lidFloor - lid.y);
      const flight = (340 + Math.sqrt(340 * 340 + 1800 * fall)) / 900;
      lid.vx = (stumpRx * (1.35 + rand() * 0.3)) / flight;
    } else lid.vx = JW * (0.22 + rand() * 0.1);
    lid.vr = 3.2;
    lid.rot = 0;
    sparkle(jx, jb - JH, 30, 140);
    // Everything in the jar leaves, then far more than it could hold.
    const total = Math.max(pts.length, 34);
    while (flies.length < total) spawnFly("jar");
    let k = 0;
    for (const f of flies) {
      f.state = "queued";
      f.at = time + 0.15 + k * 0.035 + rand() * 0.05;
      k++;
    }
    releaseEnd = time + 0.15 + k * 0.035 + 0.6;
  }

  function startForm() {
    phase = "form";
    formT = time;
    io.hint("");
    io.sound.twinkle(659.25);
    // Nearest-ish assignment: sort both by x so they don't cross the whole sky.
    const order = flies.map((f, i) => ({ f, i })).sort((a, b) => a.f.x - b.f.x);
    const slots = pts.map((p, i) => ({ p, i })).sort((a, b) => a.p.x - b.p.x);
    order.forEach(({ f }, i) => {
      if (i < slots.length) {
        f.slot = slots[Math.floor((i / order.length) * slots.length)].i;
        f.state = "form";
      } else {
        f.slot = -1;
        f.state = "free";
      }
    });
    // Make sure every slot is taken once, in order.
    const used = new Set<number>();
    for (const { f } of order) {
      if (f.slot < 0) continue;
      while (used.has(f.slot)) f.slot = (f.slot + 1) % pts.length;
      used.add(f.slot);
    }
  }

  // -------------------------------------------------------------------------

  function frame(dt: number, t: number) {
    time = t;
    const { dpr } = stage;
    // A painting just arrived for this screen shape: lay out round it.
    const plate = plates[shape()];
    if (plate.naturalWidth && plate !== painted) relayout();
    if (phase === "jar" && !tipped && t > 3) {
      tipped = true;
      io.hint("Twist the lid open — tap the jar");
    }
    if (phase === "open" && time > releaseEnd + 1.2 && pts.length) startForm();
    // No name points (a font that never loaded): still give them the moment.
    if (phase === "open" && time > releaseEnd + 5 && !pts.length) {
      phase = "done";
      io.finale();
    }
    if (phase === "form" && time - formT > 3.4) {
      phase = "named";
      namedT = time;
      io.sound.swell();
      sparkle(w / 2, nameY, 70, w * 0.3);
    }
    if (phase === "named" && time - namedT > 1.4) {
      phase = "done";
      io.finale();
      io.hint("Tap the butterflies — they'll always come back");
    }

    ctx.drawImage(back, 0, 0, w, h);
    if (painted && dusk && (phase === "form" || phase === "named" || phase === "done")) {
      ctx.globalAlpha = easeOutCubic(clamp((time - formT) / 2.5));
      ctx.drawImage(dusk, 0, 0, w, h);
      ctx.globalAlpha = 1;
    }

    // Fireflies coming out.
    ctx.globalCompositeOperation = "lighter";
    for (const f of fireflies) {
      f.x += (f.vx + Math.sin(t * 0.7 + f.ph) * 8) * dt;
      f.y += (f.vy + Math.cos(t * 0.6 + f.ph) * 6) * dt;
      if (f.x < -10) f.x = w + 10;
      if (f.x > w + 10) f.x = -10;
      if (f.y < h * 0.4) f.vy = Math.abs(f.vy);
      if (f.y > h) f.vy = -Math.abs(f.vy);
      const a = Math.max(0, Math.sin(t * f.sp + f.ph));
      stamp(ctx, glow("#ffe08a", 0.3), f.x, f.y, 16, a * 0.8);
    }
    // The sun breathing a little.
    stamp(ctx, glow("#ffc27a", 0.15), sunX, sunY, h * 0.5, 0.12 + 0.03 * Math.sin(t * 0.8));
    // A glow inside the jar: they're glowing a bit, the way feelings do.
    if (phase === "jar") stamp(ctx, glow("#ffb0cc", 0.2), jx, jb - JH * 0.45, JW * 2.2, 0.28 + 0.06 * Math.sin(t * 2));
    if (nameSprite && (phase === "named" || phase === "done")) {
      stamp(ctx, glow("#ff8fb8", 0.2), w / 2, nameY, nameSprite.w * 1.4, 0.22 * easeOutCubic(clamp((time - namedT) / 1.4)));
    }
    ctx.globalCompositeOperation = "source-over";

    drawJarBack();

    // Their name, glowing softly behind the butterflies that make it.
    if (nameSprite && (phase === "form" || phase === "named" || phase === "done")) {
      ctx.globalAlpha = 0.9 * easeOutCubic(clamp((time - formT - 1.6) / 1.8));
      ctx.drawImage(nameSprite.canvas, w / 2 - nameSprite.w / 2, nameY - nameSprite.h / 2, nameSprite.w, nameSprite.h);
      ctx.globalAlpha = 1;
    }

    // --- Butterflies ---------------------------------------------------------
    const box = interior();
    const neckX0 = jx - neckW / 2 + 6;
    const neckX1 = jx + neckW / 2 - 6;
    const jarTop = jb - JH;
    let flutters = 0;
    for (const f of flies) {
      let flapK = 1;
      let face = Math.atan2(f.vy, f.vx) + Math.PI / 2;
      if (f.state === "jar" || (f.state === "queued" && time < f.at)) {
        // Trapped: bumping about inside the glass.
        f.wander += (rand() - 0.5) * 3 * dt * 4;
        f.vx += Math.cos(f.wander) * 120 * dt;
        f.vy += Math.sin(f.wander) * 120 * dt;
        const sp = Math.hypot(f.vx, f.vy);
        const max = phase === "jar" ? 70 : 110;
        if (sp > max) {
          f.vx *= max / sp;
          f.vy *= max / sp;
        }
        f.x += f.vx * dt;
        f.y += f.vy * dt;
        // Bump off the glass: always back towards the middle.
        if (f.x < box.x0 || f.x > box.x1) {
          f.vx = Math.abs(f.vx) * Math.sign(jx - f.x);
          f.x = clamp(f.x, box.x0, box.x1);
        }
        if (f.y < box.y0 || f.y > box.y1) {
          f.vy = Math.abs(f.vy) * Math.sign((box.y0 + box.y1) / 2 - f.y);
          f.y = clamp(f.y, box.y0, box.y1);
        }
        f.scale = 0.5;
      } else if (f.state === "queued") {
        // Out through the neck, then up and away.
        const tx = clamp(f.x, neckX0, neckX1);
        f.vx += (tx - f.x) * 6 * dt;
        f.vy -= 520 * dt;
        f.vx *= Math.pow(0.2, dt);
        f.vy = Math.max(f.vy, -260);
        f.x += f.vx * dt;
        f.y += f.vy * dt;
        f.scale = Math.min(1, f.scale + dt * 1.2);
        if (f.y < jarTop - 10) {
          f.state = "free";
          f.vx = (rand() - 0.5) * 260;
          f.vy = -80 - rand() * 160;
          f.wander = Math.atan2(f.vy, f.vx);
          flutters++;
        }
      } else if (f.state === "free" || (f.state === "home" && time < f.backAt)) {
        // Wheeling round the meadow, kept loosely on screen.
        f.wander += (rand() - 0.5) * 6 * dt;
        const cx = w / 2 + Math.cos(t * 0.3 + f.phase) * w * 0.3;
        const cy = h * 0.4 + Math.sin(t * 0.4 + f.phase) * h * 0.18;
        f.vx += (Math.cos(f.wander) * 140 + (cx - f.x) * 0.6) * dt;
        f.vy += (Math.sin(f.wander) * 140 + (cy - f.y) * 0.6) * dt;
        const sp = Math.hypot(f.vx, f.vy);
        const max = 170;
        if (sp > max) {
          f.vx *= max / sp;
          f.vy *= max / sp;
        }
        f.x += f.vx * dt;
        f.y += f.vy * dt;
        f.scale = Math.min(1, f.scale + dt);
      } else {
        // Forming the name, or home in it.
        const p = pts[f.slot];
        if (!p) {
          f.state = "free";
          continue;
        }
        const dx = p.x - f.x;
        const dy = p.y - f.y;
        const d = Math.hypot(dx, dy);
        const want = Math.min(260, d * 2.4);
        const ux = d ? dx / d : 0;
        const uy = d ? dy / d : 0;
        // A little curl on the way in, so it doesn't look like a magnet.
        const curl = d > 30 ? 0.5 : 0;
        const ax = (ux * want - f.vx) * 3 + -uy * want * curl;
        const ay = (uy * want - f.vy) * 3 + ux * want * curl;
        f.vx += ax * dt;
        f.vy += ay * dt;
        f.x += f.vx * dt;
        f.y += f.vy * dt;
        if (d < 3 && f.state === "form") f.state = "home";
        if (f.state === "home") {
          // Settled: wings slow, facing up, the faintest hover.
          f.x += (p.x + Math.sin(t * 1.3 + f.phase) * 1.2 - f.x) * Math.min(1, dt * 6);
          f.y += (p.y + Math.cos(t * 1.1 + f.phase) * 1.2 - f.y) * Math.min(1, dt * 6);
          face = Math.sin(t * 0.9 + f.phase) * 0.15;
          flapK = 0.35;
        }
        const target = f.state === "home" ? flyScale : (flyScale + 1) / 2;
        f.scale += (target - f.scale) * Math.min(1, dt * 2);
      }
      const turn = face - f.rot;
      f.rot += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 8);
      f.phase += dt * f.flap * flapK;
      const open = flapK < 1 ? 0.55 + 0.45 * Math.abs(Math.sin(f.phase)) : 0.15 + 0.85 * Math.abs(Math.sin(f.phase));
      const s = f.scale * sizeBase();
      if (sheet.naturalWidth) {
        // Painted wings: open, half, almost closed, half…
        const col = open > 0.72 ? 0 : open > 0.38 ? 1 : 2;
        const c = Math.cos(f.rot) * s * dpr;
        const n = Math.sin(f.rot) * s * dpr;
        ctx.setTransform(c, n, -n, c, dpr * f.x, dpr * f.y);
        ctx.drawImage(sheet, col * CELL, f.kind * CELL, CELL, CELL, -33, -33, 66, 66);
      } else drawSprite(ctx, dpr, f.sprite, f.x, f.y, f.rot, s, open, 1);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (flutters && rand() < 0.5) io.sound.flutter(0.03);

    drawJarFront();
    if (!lid.rest || lid.off) {
      if (lid.off && !lid.rest) {
        lid.vy += 900 * dt;
        lid.x += lid.vx * dt;
        lid.y += lid.vy * dt;
        lid.rot += lid.vr * dt;
        if (lid.y > lidFloor) {
          lid.y = lidFloor;
          if (Math.abs(lid.vy) < 120) {
            lid.rest = true;
            lid.rot = 0.2;
          } else {
            lid.vy *= -0.35;
            lid.vx *= 0.6;
            lid.vr *= 0.5;
          }
        }
      }
    }
    drawLid();

    // A ring on the lid to say "here", before the first twist.
    if (phase === "jar" && twists === 0 && t > 3) {
      const ph = (t * 0.9) % 1;
      ctx.strokeStyle = `rgba(255,240,220,${0.75 * (1 - ph)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(jx, jb - JH, neckW * 0.6 + ph * 26, JH * 0.08 + ph * 12, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.drawImage(front, 0, 0, w, h);
    lidAngle += (twists - lidAngle) * Math.min(1, dt * 8);

    stepParticles(sparks, dt);
    drawParticles(ctx, sparks, 5);
  }

  function scatter(x: number, y: number) {
    let hit = 0;
    for (const f of flies) {
      const d = Math.hypot(f.x - x, f.y - y);
      if (d > 90) continue;
      const a = Math.atan2(f.y - y, f.x - x);
      f.vx += Math.cos(a) * 320;
      f.vy += Math.sin(a) * 320;
      f.backAt = time + 0.9 + rand() * 0.5;
      if (f.state === "home") f.state = "form";
      hit++;
    }
    if (hit) {
      io.sound.flutter(0.06);
      io.sound.note(PENTA[4 + Math.floor(rand() * 5)], 0.05);
    }
    sparkle(x, y, 8, 60);
  }

  function relayout() {
    const homes = phase === "form" || phase === "named" || phase === "done";
    layout();
    if (homes) for (const f of flies) if (f.state === "home") f.state = "form";
  }

  return {
    frame,
    resize: relayout,
    down(x, y) {
      if (phase === "jar") twist();
      else if (phase === "done" || phase === "named") scatter(x, y);
    },
    key() {
      if (phase === "jar") twist();
      else if (phase === "done") scatter(w / 2, nameY);
    },
  };
};
