// Birthday scene — Dandelion.
//
// A violet dusk meadow, fireflies coming on. A hand rises holding a dandelion
// clock against the sky. They make a wish and blow (into the mic, or press and
// hold): the seeds lift off as hard as they blow, ride the evening air up into
// the sky, and gather there into their name, tufts glowing. One last seed
// floats back down carrying a tiny folded note.

import {
  clamp,
  easeInOut,
  ensureFont,
  glow,
  hashString,
  lerp,
  mulberry32,
  offscreen,
  stamp,
  type SceneFactory,
} from "./engine";
import { createBreath } from "./blow";
import { painting } from "./paintedOpening";

/** Each plate: where the clock's head sits, its size against the plate, and the bottom of the clear sky. */
const PLATES = {
  wide: { name: "dandelion/meadow-wide", iw: 2400, ih: 1350, sky: 810, head: [1640, 600], k: 0.62 },
  tall: { name: "dandelion/meadow-tall", iw: 1350, ih: 2400, sky: 1440, head: [720, 1300], k: 0.8 },
} as const;

/**
 * hand-stem.png (1400 × 2400). Measured: the bare head is an oblate dome
 * x 775–905, y 145–232, so its centre is (840, 189), not the reported
 * (834, 208). Seeds root just inside the dome. The pivot is the stem in the fist.
 */
const HAND = { w: 1400, h: 2400, cx: 840, cy: 189, rx: 54, ry: 36, px: 815, py: 1350 };
/** Outer radius of the full clock in hand pixels (tip offset + seed length). */
const CLOCK_R = 300;
/** seeds.png: 6 cells of 256 × 384, bottom tip at (128, 360) in each (verified). */
const CELL = { w: 256, h: 384, tipX: 128, tipY: 360, count: 6 };
/** Each cell's parachute centroid (measured): the seeds lean a little in the art. */
const PAPPUS: readonly (readonly [number, number])[] = [
  [86, 172],
  [130, 169],
  [175, 168],
  [83, 171],
  [78, 172],
  [173, 170],
];
const AXES = PAPPUS.map(([x, y]) => {
  const ax = x - CELL.tipX;
  const ay = y - CELL.tipY;
  return { ax, ay, tau: Math.atan2(ax, -ay) };
});
/** A parachute's painted width, roughly, in cell pixels. */
const PAPPUS_W = 150;
/** envelope.png: 1200 × 860, string point at the top centre. */
const ENVELOPE = { w: 1200, h: 860, topX: 600, topY: 70 };

const FONT = (px: number) => `${px}px lucy, 'Segoe Script', cursive`;
const SEED_LIGHT = "#fff6ec";
const MAX_SEEDS = 236;
const MAX_NAME_POINTS = 205;
const GOLDEN = Math.PI * (3 - Math.sqrt(5));

type Phase = "rise" | "ready" | "blow" | "fly" | "gather" | "named" | "note" | "done";

/** States a seed passes through. */
const ON_CLOCK = 0;
const FLYING = 1;
const NAMED = 2;
const AWAY = 3;
const GONE = 4;

interface Seed {
  state: number;
  cell: number;
  /** Direction on the clock (unit sphere; y down, z toward the viewer). */
  dx: number;
  dy: number;
  dz: number;
  size: number;
  shade: number;
  ph: number;
  /** Free flight: the parachute's centre, in screen pixels. */
  x: number;
  y: number;
  vx: number;
  vy: number;
  phi: number;
  sc: number;
  scFrom: number;
  fore: number;
  alpha: number;
  /** Gathering into the name. */
  tx: number;
  ty: number;
  /** Index of its point in the name. */
  pi: number;
  delay: number;
  dur: number;
  gliding: boolean;
  gk: number;
  fx: number;
  fy: number;
  qx: number;
  qy: number;
}

interface Firefly {
  hx: number;
  hy: number;
  ph: number;
  rate: number;
  size: number;
  wob: number;
}

interface NameLayout {
  key: string;
  pts: { x: number; y: number }[];
  gap: number;
  cx: number;
  cy: number;
  bottom: number;
  sprite: HTMLCanvasElement;
  sw: number;
  sh: number;
}

export const createDandelion: SceneFactory = (stage, io) => {
  const { ctx } = stage;
  const plates = { wide: painting(PLATES.wide.name), tall: painting(PLATES.tall.name) };
  const hand = painting("dandelion/hand-stem");
  const sheet = painting("dandelion/seeds");
  const envelope = painting("birthday-card/envelope");
  const random = mulberry32(hashString(io.seed + "|dandelion"));
  const text = io.to.trim() || (io.words ? "For you" : "Happy Birthday");
  const reduce =
    typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const breath = createBreath();

  io.sound.loadMusic(["dandelion-bed", "dandelion-reveal"]);
  io.sound.playMusic("dandelion-bed", { fadeIn: 2 });
  io.hint("");

  let fontReady = false;
  void ensureFont(FONT(80)).then(() => {
    fontReady = true;
  });

  // ---------------------------------------------------------------------------
  // The clock: seeds on a sphere, minus the cone where the stem joins.
  // ---------------------------------------------------------------------------
  const seeds: Seed[] = [];
  const blank = (): Seed => ({
    state: ON_CLOCK,
    cell: 0,
    dx: 0,
    dy: -1,
    dz: 0,
    size: 1,
    shade: 1,
    ph: random(),
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    phi: 0,
    sc: 0,
    scFrom: 0,
    fore: 1,
    alpha: 1,
    tx: 0,
    ty: 0,
    pi: 0,
    delay: 0,
    dur: 1,
    gliding: false,
    gk: 0,
    fx: 0,
    fy: 0,
    qx: 0,
    qy: 0,
  });
  {
    const N = 152;
    for (let i = 0; i < N; i++) {
      const u = 1 - (2 * (i + 0.5)) / N;
      const r = Math.sqrt(Math.max(0, 1 - u * u));
      const th = i * GOLDEN;
      let dx = r * Math.cos(th) + (random() - 0.5) * 0.08;
      let dy = -u + (random() - 0.5) * 0.08;
      let dz = r * Math.sin(th) + (random() - 0.5) * 0.08;
      const l = Math.hypot(dx, dy, dz) || 1;
      dx /= l;
      dy /= l;
      dz /= l;
      if (dy > 0.78) continue; // where the stem and sepals are
      const s = blank();
      s.dx = dx;
      s.dy = dy;
      s.dz = dz;
      s.cell = Math.floor(random() * CELL.count);
      s.size = (1 + dz * 0.07) * (0.93 + random() * 0.1);
      s.shade = dz < 0 ? 0.4 + 0.38 * (1 + dz) : 0.82 + 0.18 * dz;
      seeds.push(s);
    }
  }
  /** Back to front; the hand (and its bare head) is drawn between the halves. */
  const order = seeds.map((_, i) => i).sort((a, b) => seeds[a].dz - seeds[b].dz);
  const split = order.findIndex((i) => seeds[i].dz >= 0);
  const clockCount = seeds.length;
  const onClock: number[] = seeds.map((_, i) => i);

  const flies: Firefly[] = Array.from({ length: 26 }, () => {
    const low = random() < 0.78;
    return {
      hx: 0.04 + random() * 0.92,
      hy: low ? 0.6 + random() * 0.34 : 0.3 + random() * 0.3,
      ph: random() * Math.PI * 2,
      rate: 0.8 + random() * 1.4,
      size: 0.7 + random() * 0.6,
      wob: 0.6 + random() * 0.8,
    };
  });

  let phase: Phase = "rise";
  let phaseAge = 0;
  let time = 0;
  let lastHint = "";
  let tapped = false;
  let gust = -1;
  let finalGust = false;
  let strong = 0;
  let detachDebt = 0;
  let lastPuff = -9;
  let ducked = false;
  let quietFor = 0;
  let namedAt = -1;
  let pull = 0;
  let finaleCalled = false;
  let name: NameLayout | null = null;
  const note = { x: 0, y: 0, sx: 0, sy: 0, lx: 0, ly: 0, k: 0, landedAt: -1, sc: 0, sc0: 0, cell: 1 };

  // ---------------------------------------------------------------------------
  // Layout: the plate's cover-fit, and the clock placed in plate pixels.
  // ---------------------------------------------------------------------------
  const V = {
    wide: true,
    left: 0,
    top: 0,
    scale: 1,
    iw: 2400,
    ih: 1350,
    /** Screen pixels per image pixel (the WebP may differ in size from the PNG). */
    raw: 1,
    sky: 0,
    s: 0.3,
    R: 90,
    hx: 0,
    hy: 0,
    U: 400,
  };

  function layout(pan: number) {
    const { w, h } = stage;
    const shape = w / h >= 0.9 ? "wide" : "tall";
    const plate = PLATES[shape];
    const image = plates[shape];
    const iw = image.naturalWidth ? image.naturalWidth : plate.iw;
    const ih = image.naturalWidth ? image.naturalHeight : plate.ih;
    // Anchors are in delivered-PNG pixels; a resized WebP maps proportionally.
    const unit = iw / plate.iw;
    const scale = Math.max(w / iw, h / ih) * 1.04;
    V.wide = shape === "wide";
    V.iw = iw;
    V.ih = ih;
    V.raw = scale;
    V.scale = scale * unit;
    V.left = (w - iw * scale) * pan;
    V.top = (h - ih * scale) * 0.5;
    V.sky = V.top + plate.sky * V.scale;
    V.U = Math.min(w, h);
    let s = V.scale * plate.k;
    // Never let the clock swallow a small screen.
    s = Math.min(s, (V.U * 0.3) / CLOCK_R);
    const R = CLOCK_R * s;
    let hy = V.top + plate.head[1] * V.scale;
    // Keep the fingers in frame where possible, and the clock below the sky band.
    hy = Math.min(hy, h - (1240 - HAND.cy) * s);
    hy = Math.max(hy, h * 0.24 + R);
    const hx = clamp(V.left + plate.head[0] * V.scale, R * 1.15, w - R * 1.15);
    V.s = s;
    V.R = R;
    V.hx = hx;
    V.hy = hy;
  }

  // ---------------------------------------------------------------------------
  // Cached art: the seed atlas at the size it's drawn, a front-on parachute,
  // the dusk-tinted envelope.
  // ---------------------------------------------------------------------------
  const atlases = new Map<string, { canvas: HTMLCanvasElement; cw: number; ch: number }>();
  function atlas(q: number) {
    const bucket = Math.max(0.04, Math.round(q * 25) / 25);
    const loaded = !!sheet.naturalWidth;
    const key = `${bucket}|${loaded}`;
    const hit = atlases.get(key);
    if (hit) return hit;
    const cw = Math.max(6, Math.round(CELL.w * bucket));
    const ch = Math.max(9, Math.round(CELL.h * bucket));
    const { canvas, ctx: c } = offscreen(cw * CELL.count, ch);
    c.imageSmoothingEnabled = true;
    c.imageSmoothingQuality = "high";
    if (loaded) {
      // Halve in steps: one big downscale aliases the fine filaments to glitter.
      let src: CanvasImageSource = sheet;
      let sw = sheet.naturalWidth;
      let sh = sheet.naturalHeight;
      while (sw * 0.5 > cw * CELL.count) {
        const t = offscreen(Math.round(sw * 0.5), Math.round(sh * 0.5));
        t.ctx.imageSmoothingQuality = "high";
        t.ctx.drawImage(src, 0, 0, sw, sh, 0, 0, Math.round(sw * 0.5), Math.round(sh * 0.5));
        src = t.canvas;
        sw = Math.round(sw * 0.5);
        sh = Math.round(sh * 0.5);
      }
      c.drawImage(src, 0, 0, sw, sh, 0, 0, cw * CELL.count, ch);
    } else {
      // Until the sheet arrives: a stalk and a fan of filaments, in code.
      c.scale(cw / CELL.w, ch / CELL.h);
      for (let i = 0; i < CELL.count; i++) {
        const ox = i * CELL.w;
        const { ax, ay } = AXES[i];
        const px = ox + CELL.tipX + ax;
        const py = CELL.tipY + ay + 30;
        c.strokeStyle = "rgba(214,190,160,0.9)";
        c.lineWidth = 3;
        c.beginPath();
        c.moveTo(ox + CELL.tipX, CELL.tipY);
        c.lineTo(px, py);
        c.stroke();
        c.strokeStyle = "rgba(255,246,236,0.75)";
        c.lineWidth = 2.4;
        for (let f = 0; f < 15; f++) {
          const a = -Math.PI * 0.92 + (f / 14) * Math.PI * 0.84;
          c.beginPath();
          c.moveTo(px, py);
          c.lineTo(px + Math.cos(a) * 95, py + Math.sin(a) * 70);
          c.stroke();
        }
      }
    }
    if (atlases.size > 4) atlases.clear();
    const out = { canvas, cw, ch };
    atlases.set(key, out);
    return out;
  }

  /** A parachute seen end-on: the fine starburst you see on the front of a clock. */
  const burst = (() => {
    const size = 128;
    const { canvas, ctx: c } = offscreen(size, size);
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 60);
    g.addColorStop(0, "rgba(255,246,236,0.5)");
    g.addColorStop(0.5, "rgba(255,246,236,0.12)");
    g.addColorStop(1, "rgba(255,246,236,0)");
    c.fillStyle = g;
    c.fillRect(0, 0, size, size);
    const r = mulberry32(7);
    c.lineCap = "round";
    for (let i = 0; i < 30; i++) {
      const a = (i / 30) * Math.PI * 2 + r() * 0.15;
      const len = 44 + r() * 16;
      c.strokeStyle = `rgba(255,248,240,${0.45 + r() * 0.35})`;
      c.lineWidth = 1.4 + r() * 0.8;
      c.beginPath();
      c.moveTo(64 + Math.cos(a) * 5, 64 + Math.sin(a) * 5);
      c.lineTo(64 + Math.cos(a) * len, 64 + Math.sin(a) * len);
      c.stroke();
    }
    c.fillStyle = "rgba(196,150,108,0.9)";
    c.beginPath();
    c.arc(64, 64, 3.2, 0, Math.PI * 2);
    c.fill();
    return canvas;
  })();

  let tintedEnvelope: { canvas: HTMLCanvasElement; width: number } | null = null;
  function envelopeArt(width: number) {
    if (!envelope.naturalWidth) return null;
    const px = Math.round(width * stage.dpr);
    if (tintedEnvelope && Math.abs(tintedEnvelope.width - px) < px * 0.2) return tintedEnvelope.canvas;
    const height = Math.round((px * ENVELOPE.h) / ENVELOPE.w);
    const { canvas, ctx: c } = offscreen(px, height);
    c.imageSmoothingQuality = "high";
    c.drawImage(envelope, 0, 0, px, height);
    // Dusk light: a little mauve in the shadows, a warm edge from the horizon.
    c.globalCompositeOperation = "source-atop";
    c.fillStyle = "rgba(112,84,150,0.16)";
    c.fillRect(0, 0, px, height);
    const rim = c.createLinearGradient(0, height, 0, 0);
    rim.addColorStop(0, "rgba(255,190,150,0.22)");
    rim.addColorStop(0.5, "rgba(255,190,150,0)");
    c.fillStyle = rim;
    c.fillRect(0, 0, px, height);
    tintedEnvelope = { canvas, width: px };
    return canvas;
  }

  // ---------------------------------------------------------------------------
  // Their name, in the sky.
  // ---------------------------------------------------------------------------
  function nameBand() {
    const { w, h } = stage;
    layout(0.5);
    const probe = offscreen(4, 4).ctx;
    probe.font = FONT(100);
    const per100 = Math.max(1, probe.measureText(text).width);
    const top = h * 0.08;
    const skyBottom = Math.min(V.sky, h * 0.62);
    const fit = (x0: number, x1: number, y0: number, y1: number) => {
      const bw = x1 - x0;
      const bh = y1 - y0;
      if (bw < 40 || bh < 24) return { px: 0, cx: 0, cy: 0 };
      const px = Math.min((100 * bw) / per100, bh * 0.66, 190);
      return { px, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 };
    };
    // Above the clock, the full width of the sky…
    const above = fit(w * 0.07, w * 0.93, top, Math.min(skyBottom, V.hy - V.R - h * 0.03));
    // …or beside it, on a wide screen with the clock off to one side.
    let beside = { px: 0, cx: 0, cy: 0 };
    if (V.wide) {
      beside =
        V.hx > w / 2
          ? fit(w * 0.06, V.hx - V.R * 1.3, top, skyBottom)
          : fit(V.hx + V.R * 1.3, w * 0.94, top, skyBottom);
    }
    const pick = beside.px > above.px * 1.15 ? beside : above;
    if (pick.px < 22) return { px: Math.max(22, Math.min(80, (100 * w * 0.86) / per100)), cx: w / 2, cy: h * 0.2 };
    return pick;
  }

  function buildName(): NameLayout {
    const { w, h } = stage;
    const key = `${w}|${h}|${fontReady}`;
    if (name && name.key === key) return name;
    const band = nameBand();
    const px = Math.round(band.px);
    const probe = offscreen(4, 4).ctx;
    probe.font = FONT(px);
    const tw = Math.ceil(probe.measureText(text).width);
    const bw = tw + px;
    const bh = Math.ceil(px * 1.9);
    const c = offscreen(bw, bh).ctx;
    c.font = FONT(px);
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillStyle = "#fff";
    c.fillText(text, bw / 2, bh / 2);
    const data = c.getImageData(0, 0, bw, bh).data;
    // Finest grid that stays under the budget: dense enough to read.
    let step = Math.max(2, Math.round(px / 30));
    let raw: number[] = [];
    for (;;) {
      raw = [];
      for (let y = Math.floor(step / 2); y < bh; y += step) {
        for (let x = Math.floor(step / 2); x < bw; x += step) {
          if (data[(y * bw + x) * 4 + 3] > 140) raw.push(x, y);
        }
      }
      if (raw.length / 2 <= MAX_NAME_POINTS || step > 40) break;
      step++;
    }
    const jr = mulberry32(hashString(text));
    const ox = band.cx - bw / 2;
    const oy = band.cy - bh / 2;
    const pts: { x: number; y: number }[] = [];
    let bottom = band.cy;
    for (let i = 0; i < raw.length; i += 2) {
      const p = {
        x: ox + raw[i] + (jr() - 0.5) * step * 0.45,
        y: oy + raw[i + 1] + (jr() - 0.5) * step * 0.45,
      };
      bottom = Math.max(bottom, p.y);
      pts.push(p);
    }
    pts.sort((a, b) => a.x - b.x);
    // The soft glow they settle into, rendered once.
    const pad = Math.ceil(px * 0.4);
    const glowCanvas = offscreen(bw + pad * 2, bh + pad * 2, 1).canvas;
    const g = glowCanvas.getContext("2d")!;
    g.font = FONT(px);
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.shadowColor = "rgba(255,214,170,0.95)";
    g.shadowBlur = Math.max(6, px * 0.22);
    g.fillStyle = "rgba(255,246,236,0.55)";
    g.fillText(text, glowCanvas.width / 2, glowCanvas.height / 2);
    g.shadowBlur = Math.max(3, px * 0.08);
    g.fillText(text, glowCanvas.width / 2, glowCanvas.height / 2);
    name = {
      key,
      pts,
      gap: step,
      cx: band.cx,
      cy: band.cy,
      bottom,
      sprite: glowCanvas,
      sw: glowCanvas.width,
      sh: glowCanvas.height,
    };
    return name;
  }

  /** The size a seed sits at in the name: parachutes just overlapping. */
  const nameScale = () => (name ? clamp((name.gap * 2.1) / PAPPUS_W, 0.035, V.s * 0.85) : V.s * 0.5);

  // ---------------------------------------------------------------------------
  // Beats
  // ---------------------------------------------------------------------------
  function change(next: Phase) {
    phase = next;
    phaseAge = 0;
  }

  function say(hint: string) {
    if (hint === lastHint) return;
    lastHint = hint;
    io.hint(hint);
  }

  function blowHint() {
    if (!tapped) return "Make a wish, then blow — tap first to use your mic 🎤";
    switch (breath.mic) {
      case "asking":
        return "Allow the mic, then blow — or press and hold";
      case "listening":
        return "Blow into your mic 🎤 — or press and hold";
      default:
        return "Press and hold to blow";
    }
  }

  /** Where seed `s` is on the clock right now: its tip, direction and scales. */
  const pose = { tx: 0, ty: 0, phi: 0, sc: 0, fore: 1 };
  function clockPose(s: Seed, sway: number, level: number) {
    const c = Math.cos(sway);
    const sn = Math.sin(sway);
    const ox = s.dx * HAND.rx * V.s;
    const oy = s.dy * HAND.ry * V.s;
    pose.tx = headX + ox * c - oy * sn;
    pose.ty = headY + ox * sn + oy * c;
    const tremble =
      level > 0.02
        ? Math.sin(time * (15 + s.ph * 9) + s.ph * 40) * level * 0.07 + Math.sin(time * 3.1 + s.ph * 7) * level * 0.05
        : Math.sin(time * 0.9 + s.ph * 20) * 0.012;
    pose.phi = Math.atan2(s.dx, -s.dy) + sway + tremble;
    pose.sc = V.s * s.size * (1 + level * 0.025);
    pose.fore = Math.max(0.2, Math.hypot(s.dx, s.dy));
  }

  function detach(i: number, level: number, sway: number) {
    const s = seeds[i];
    clockPose(s, sway, level);
    const { ax, ay, tau } = AXES[s.cell];
    const r = pose.phi - tau;
    const c = Math.cos(r);
    const sn = Math.sin(r);
    s.x = pose.tx + c * pose.sc * ax - sn * pose.sc * pose.fore * ay;
    s.y = pose.ty + sn * pose.sc * ax + c * pose.sc * pose.fore * ay;
    s.phi = pose.phi;
    s.sc = pose.sc;
    s.scFrom = pose.sc;
    s.fore = pose.fore;
    const d = Math.hypot(s.dx, s.dy) || 1;
    const speed = V.U * (0.22 + 0.6 * level) * (0.6 + random() * 0.8);
    s.vx = (s.dx / d) * speed + windX() * 0.6;
    s.vy = (s.dy / d) * speed * 0.8 - V.U * (0.12 + 0.2 * level);
    s.state = FLYING;
    s.alpha = 1;
  }

  /** The front and top of the clock go first, as they do. */
  function pickSeed() {
    let best = -1;
    let bestScore = -9;
    for (let n = 0; n < 3; n++) {
      const j = Math.floor(random() * onClock.length);
      const s = seeds[onClock[j]];
      const score = s.dz * 0.7 - s.dy * 0.4 + random() * 0.5;
      if (score > bestScore) {
        bestScore = score;
        best = j;
      }
    }
    const i = onClock[best];
    onClock[best] = onClock[onClock.length - 1];
    onClock.pop();
    return i;
  }

  function windX() {
    return Math.sign(stage.w / 2 - V.hx || -1) * V.U * 0.07;
  }

  function startGather() {
    const n = buildName();
    change("gather");
    io.sound.playMusic("dandelion-reveal", { crossfade: 1 });
    const free: number[] = [];
    for (let i = 0; i < seeds.length; i++) if (seeds[i].state === FLYING) free.push(i);
    let pts = n.pts;
    // More points than seeds: other clocks in the meadow lend theirs.
    while (free.length < pts.length && seeds.length < MAX_SEEDS) {
      const from = free.length ? seeds[free[Math.floor(random() * free.length)]] : null;
      const s = blank();
      s.state = FLYING;
      s.cell = Math.floor(random() * CELL.count);
      s.x = from ? from.x + (random() - 0.5) * V.R : random() * stage.w;
      s.y = from ? from.y + (random() - 0.5) * V.R : -stage.h * 0.1;
      s.vx = from ? from.vx : 0;
      s.vy = from ? from.vy : 0;
      s.sc = V.s * 0.7;
      s.scFrom = s.sc;
      s.alpha = 0;
      s.phi = (random() - 0.5) * 0.4;
      free.push(seeds.length);
      seeds.push(s);
    }
    if (pts.length > free.length) {
      const k = free.length / pts.length;
      pts = pts.filter((_, i) => Math.floor(i * k) !== Math.floor((i - 1) * k));
    }
    free.sort((a, b) => seeds[a].x - seeds[b].x);
    // Even picks across the flock, so the name draws from all of it.
    const chosen = new Set<number>();
    for (let j = 0; j < pts.length; j++) chosen.add(free[Math.floor((j * free.length) / pts.length)]);
    const stagger = reduce ? 0.2 : 1.0;
    const glide = reduce ? 1.1 : 2.3;
    let j = 0;
    for (const i of free) {
      const s = seeds[i];
      if (!chosen.has(i)) {
        s.state = AWAY;
        continue;
      }
      s.pi = n.pts.indexOf(pts[j]);
      const p = pts[j++];
      s.state = NAMED;
      s.tx = p.x;
      s.ty = p.y;
      s.gliding = false;
      s.gk = 0;
      s.delay = (j / pts.length) * stagger + random() * 0.3;
      s.dur = glide * (0.85 + random() * 0.3);
    }
  }

  /** On resize: same seeds, new places in the name. */
  function retarget() {
    if (!name) return;
    const n = buildName();
    if (!n.pts.length) return;
    for (const s of seeds) {
      if (s.state !== NAMED) continue;
      const p = n.pts[s.pi % n.pts.length];
      s.tx = p.x;
      s.ty = p.y;
    }
    if (phase === "note" || phase === "done") placeNoteLanding();
  }

  /** The note comes to rest beside the bare clock, the envelope fully in frame. */
  function placeNoteLanding() {
    const { h } = stage;
    const side = V.hx > stage.w / 2 ? -1 : 1;
    const env = noteWidth(1);
    note.lx = clamp(V.hx + side * V.R * 1.5, env * 0.7, stage.w - env * 0.7);
    // Parachute → tip → thread → envelope, all below the landing point.
    const hang = 200 * V.s * 0.95 + env * 0.3 + (env * ENVELOPE.h) / ENVELOPE.w + h * 0.02;
    note.ly = Math.max(h * 0.3, Math.min(clamp(V.hy + V.R * 0.9, h * 0.5, h * 0.8), h - hang));
  }

  const noteWidth = (k: number) => Math.min(V.U * 0.17, V.R * 1.15) * lerp(0.5, 1, easeInOut(k));

  function startNote() {
    const n = name!;
    // The seed nearest the bottom middle of the name lets go.
    let bx = n.cx;
    let by = n.bottom;
    let best = Infinity;
    for (const p of n.pts) {
      const d = Math.abs(p.x - n.cx) * 0.6 + (n.bottom - p.y);
      if (d < best) {
        best = d;
        bx = p.x;
        by = p.y;
      }
    }
    note.sx = bx;
    note.sy = by;
    note.x = bx;
    note.y = by;
    note.k = 0;
    note.landedAt = -1;
    note.sc0 = nameScale();
    note.sc = note.sc0;
    placeNoteLanding();
    io.sound.flutter(0.05);
    change("note");
  }

  // ---------------------------------------------------------------------------
  // Drawing helpers
  // ---------------------------------------------------------------------------
  /** One seed, tip at (x, y), pointing `phi` clockwise from up. No save/restore. */
  function drawSeed(
    art: { canvas: HTMLCanvasElement; cw: number; ch: number },
    cell: number,
    x: number,
    y: number,
    phi: number,
    sx: number,
    sy: number,
    alpha: number,
  ) {
    if (alpha <= 0.01) return;
    const r = phi - AXES[cell].tau;
    const c = Math.cos(r);
    const s = Math.sin(r);
    const d = stage.dpr;
    ctx.globalAlpha = Math.min(1, alpha);
    ctx.setTransform(d * c * sx, d * s * sx, -d * s * sy, d * c * sy, d * x, d * y);
    ctx.drawImage(art.canvas, cell * art.cw, 0, art.cw, art.ch, -CELL.tipX, -CELL.tipY, CELL.w, CELL.h);
  }

  /** A free seed whose parachute is at (s.x, s.y). */
  function drawFree(
    art: { canvas: HTMLCanvasElement; cw: number; ch: number },
    cell: number,
    px: number,
    py: number,
    phi: number,
    sc: number,
    fore: number,
    spin: number,
    alpha: number,
  ) {
    const { ax, ay, tau } = AXES[cell];
    const r = phi - tau;
    const c = Math.cos(r);
    const s = Math.sin(r);
    const sx = sc * spin;
    const sy = sc * fore;
    const tx = px - (c * sx * ax - s * sy * ay);
    const ty = py - (s * sx * ax + c * sy * ay);
    drawSeed(art, cell, tx, ty, phi, sx, sy, alpha);
    return { tx, ty };
  }

  function resetTransform() {
    ctx.setTransform(stage.dpr, 0, 0, stage.dpr, 0, 0);
    ctx.globalAlpha = 1;
  }

  // Head position this frame (after rise and sway).
  let headX = 0;
  let headY = 0;

  function drawClockHalf(from: number, to: number, art: ReturnType<typeof atlas>, sway: number, level: number) {
    for (let n = from; n < to; n++) {
      const s = seeds[order[n]];
      if (s.state !== ON_CLOCK) continue;
      clockPose(s, sway, level);
      drawSeed(art, s.cell, pose.tx, pose.ty, pose.phi, pose.sc, pose.sc * pose.fore, s.shade);
    }
    // Parachutes facing us read as little stars, not squashed fans.
    if (to > split) {
      for (let n = Math.max(from, split); n < to; n++) {
        const s = seeds[order[n]];
        if (s.state !== ON_CLOCK) continue;
        const fore = Math.max(0.2, Math.hypot(s.dx, s.dy));
        if (fore > 0.6) continue;
        clockPose(s, sway, level);
        const { ax, ay, tau } = AXES[s.cell];
        const r = pose.phi - tau;
        const c = Math.cos(r);
        const sn = Math.sin(r);
        const px = pose.tx + c * pose.sc * ax - sn * pose.sc * fore * ay;
        const py = pose.ty + sn * pose.sc * ax + c * pose.sc * fore * ay;
        const d = PAPPUS_W * pose.sc * 1.05;
        ctx.globalAlpha = ((0.6 - fore) / 0.4) * 0.85 * s.shade;
        ctx.setTransform(stage.dpr, 0, 0, stage.dpr, 0, 0);
        ctx.drawImage(burst, px - d / 2, py - d / 2, d, d);
      }
    }
    resetTransform();
  }

  /** Where the hand and its head are this frame. */
  function placeHand(sway: number, lift: number) {
    const s = V.s;
    // The pivot is the stem in the fist; the head swings about it.
    const pivX = V.hx + (HAND.px - HAND.cx) * s;
    const pivY = V.hy + (HAND.py - HAND.cy) * s + lift;
    const vx = (HAND.cx - HAND.px) * s;
    const vy = (HAND.cy - HAND.py) * s;
    headX = pivX + vx * Math.cos(sway) - vy * Math.sin(sway);
    headY = pivY + vx * Math.sin(sway) + vy * Math.cos(sway);
    return { pivX, pivY };
  }

  function paintHand(pivX: number, pivY: number, sway: number) {
    const s = V.s;
    ctx.save();
    ctx.translate(pivX, pivY);
    ctx.rotate(sway);
    if (hand.naturalWidth) {
      const k = hand.naturalWidth / HAND.w;
      ctx.drawImage(hand, -HAND.px * s, -HAND.py * s, (hand.naturalWidth / k) * s, (hand.naturalHeight / k) * s);
    } else {
      // A plain stem and head until the painting arrives.
      ctx.strokeStyle = "#6f8a4e";
      ctx.lineWidth = Math.max(2, 14 * s);
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(0, stage.h);
      ctx.quadraticCurveTo(-60 * s, -500 * s, (HAND.cx - HAND.px) * s, (HAND.cy - HAND.py) * s);
      ctx.stroke();
      ctx.fillStyle = "#c9d6a4";
      ctx.beginPath();
      ctx.ellipse((HAND.cx - HAND.px) * s, (HAND.cy - HAND.py) * s, 62 * s, 42 * s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawBackdrop() {
    const { w, h } = stage;
    const image = plates[V.wide ? "wide" : "tall"];
    if (image.naturalWidth) {
      ctx.drawImage(image, V.left, V.top, V.iw * V.raw, V.ih * V.raw);
    } else {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, "#5B4A8B");
      g.addColorStop(0.45, "#A07AA8");
      g.addColorStop(0.72, "#F2B69A");
      g.addColorStop(0.76, "#56705E");
      g.addColorStop(1, "#2F3A3A");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }
  }

  function drawFireflies(fade: number) {
    const { w, h } = stage;
    const big = glow("#cdf57a", 0.22);
    const core = glow("#f6ffd0", 0.55);
    const d = V.U * 0.007;
    const towards = name && pull > 0 ? pull : 0;
    const speed = reduce ? 0.4 : 1;
    ctx.globalCompositeOperation = "lighter";
    for (const f of flies) {
      let hx = f.hx * w;
      let hy = f.hy * h;
      if (towards > 0 && name) {
        hx = lerp(hx, name.cx + (f.hx - 0.5) * w * 0.7, towards * 0.25);
        hy = lerp(hy, name.bottom + h * 0.08 + (f.hy - 0.5) * h * 0.3, towards * 0.4);
      }
      const t = time * speed;
      const x = hx + Math.sin(t * 0.23 * f.wob + f.ph) * w * 0.05 + Math.sin(t * 0.71 + f.ph * 2) * w * 0.012;
      const y = hy + Math.cos(t * 0.19 * f.wob + f.ph) * h * 0.035 + Math.sin(t * 0.9 + f.ph * 3) * h * 0.008;
      const b = Math.sin(time * f.rate + f.ph);
      const a = (0.1 + (b > 0 ? b * b * b : 0) * 0.9) * fade;
      stamp(ctx, big, x, y, d * 9 * f.size, a * 0.5);
      stamp(ctx, core, x, y, d * 2.2 * f.size, a);
    }
    ctx.globalCompositeOperation = "source-over";
  }

  function stepFree(s: Seed, dt: number) {
    const { h } = stage;
    const U = V.U;
    const n1 = Math.sin(s.x * 0.009 + time * 0.45 + s.ph * 6);
    const n2 = Math.cos(s.y * 0.008 - time * 0.37 + s.ph * 4);
    const ang = (n1 + n2) * 1.6;
    const A = U * 0.09;
    const tvx = windX() + Math.cos(ang) * A;
    let tvy = -U * (0.1 + 0.08 * s.ph) + Math.sin(ang) * A * 0.7;
    if (s.state === AWAY) tvy -= U * 0.2;
    // High above the frame they idle, ready to come back.
    if (s.y < -h * 0.3 && s.state !== AWAY) tvy = Math.max(tvy, 0);
    const k = 1 - Math.exp(-dt * 0.8);
    s.vx += (tvx - s.vx) * k;
    s.vy += (tvy - s.vy) * k;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    const target = Math.sin(time * (0.7 + s.ph) + s.ph * 9) * 0.22 + clamp(s.vx / U, -1, 1) * 0.3;
    s.phi += (target - s.phi) * (1 - Math.exp(-dt * 1.6));
    s.fore += (1 - s.fore) * (1 - Math.exp(-dt * 1.2));
    s.sc += (s.scFrom * 0.62 - s.sc) * (1 - Math.exp(-dt * 0.35));
    if (s.alpha < 1 && s.state === FLYING) s.alpha = Math.min(1, s.alpha + dt * 1.5);
    if (s.state === AWAY) {
      s.alpha -= dt / 2.6;
      if (s.alpha <= 0 || s.y < -h * 0.6) s.state = GONE;
    }
  }

  // ---------------------------------------------------------------------------
  // Input
  // ---------------------------------------------------------------------------
  function beginBlow() {
    if (phase === "rise" || phase === "ready") change("blow");
  }

  function startGust() {
    if (gust >= 0 || !(phase === "rise" || phase === "ready" || phase === "blow")) return;
    beginBlow();
    gust = 0;
    io.sound.breath(1);
  }

  return {
    resize() {
      layout(0.5);
      if (name) retarget();
    },
    down() {
      if (phase === "rise" || phase === "ready" || phase === "blow") {
        beginBlow();
        if (!tapped) {
          tapped = true;
          void breath.listen();
        }
        breath.press(true);
      }
    },
    up() {
      breath.press(false);
    },
    key() {
      startGust();
    },
    destroy() {
      breath.stop();
    },
    frame(dt) {
      time += dt;
      phaseAge += dt;
      const { w, h } = stage;
      breath.update(dt);
      const pan = reduce ? 0.5 : lerp(0.47, 0.53, Math.sin(time * 0.06) * 0.5 + 0.5);
      layout(pan);

      // --- The blow -----------------------------------------------------------
      let level = 0;
      const blowing = phase === "rise" || phase === "ready" || phase === "blow";
      if (blowing) {
        let gustLevel = 0;
        if (gust >= 0) {
          gust += dt;
          gustLevel = Math.min(1, gust / 0.25);
          if (gust > 1.3) finalGust = true;
        }
        level = Math.max(breath.level, gustLevel);
      }
      if (phase === "rise" && phaseAge > (reduce ? 0.6 : 2.0)) change("ready");
      if (phase === "ready" || phase === "blow") say(blowHint());

      if (phase === "blow") {
        if (level > 0.12 && !ducked) {
          io.sound.duckMusic(0.35);
          ducked = true;
        }
        quietFor = level < 0.05 ? quietFor + dt : 0;
        if (ducked && quietFor > 1.2) {
          io.sound.duckMusic(1);
          ducked = false;
        }
        if (level > 0.18 && time - lastPuff > 0.7 && gust < 0) {
          io.sound.breath(clamp(level * 1.1, 0.25, 1));
          lastPuff = time;
        }
        if (level > 0.45) strong += dt;
        const gone = 1 - onClock.length / clockCount;
        if (!finalGust && (gone >= 0.85 || strong >= 2.5)) {
          finalGust = true;
          io.sound.breath(1);
        }
      }

      // Sway: a slow hand, leaning a little under the breath.
      const sway = (reduce ? 0 : Math.sin(time * 0.55) * 0.012 + Math.sin(time * 1.3 + 1) * 0.004) - level * 0.035;
      const riseK = phase === "rise" ? clamp(phaseAge / (reduce ? 0.6 : 2.0)) : 1;
      const lift = reduce ? 0 : (1 - easeInOut(riseK)) * h * 0.75;
      const { pivX, pivY } = placeHand(sway, lift);

      if (blowing && onClock.length) {
        if (finalGust) {
          const n = Math.max(1, Math.ceil((onClock.length * dt) / 0.25));
          for (let i = 0; i < n && onClock.length; i++) detach(pickSeed(), Math.max(level, 0.9), sway);
        } else if (level > 0.1) {
          detachDebt += 140 * Math.pow((level - 0.1) / 0.9, 1.7) * dt;
          while (detachDebt >= 1 && onClock.length) {
            detachDebt -= 1;
            detach(pickSeed(), level, sway);
          }
        }
        if (!onClock.length) {
          breath.stop();
          breath.press(false);
          if (ducked) io.sound.duckMusic(1);
          ducked = false;
          say("");
          change("fly");
        }
      }
      if (phase === "fly" && phaseAge > (reduce ? 0.5 : 1.6) && (fontReady || phaseAge > 3)) startGather();

      // --- Seeds in the air ----------------------------------------------------
      let settled = 0;
      let bound = 0;
      const nsc = nameScale();
      for (const s of seeds) {
        if (s.state === FLYING || s.state === AWAY) stepFree(s, dt);
        else if (s.state === NAMED) {
          bound++;
          if (!s.gliding) {
            stepFree(s, dt);
            if (phaseAge >= s.delay || phase !== "gather") {
              s.gliding = true;
              s.fx = s.x;
              s.fy = s.y;
              s.qx = s.x + s.vx * 0.7;
              s.qy = s.y + s.vy * 0.7 - V.U * 0.05;
              s.scFrom = s.sc;
            }
          } else if (s.gk < 1) {
            s.gk = Math.min(1, s.gk + dt / s.dur);
            const k = easeInOut(s.gk);
            const a = (1 - k) * (1 - k);
            const b = 2 * (1 - k) * k;
            const c = k * k;
            const wob = Math.sin(s.gk * Math.PI) * V.U * 0.025;
            s.x = a * s.fx + b * s.qx + c * s.tx + Math.sin(time * 1.7 + s.ph * 9) * wob;
            s.y = a * s.fy + b * s.qy + c * s.ty + Math.cos(time * 1.3 + s.ph * 7) * wob * 0.6;
            s.sc = lerp(s.scFrom, nsc, k);
            s.phi = lerp(s.phi, Math.sin(time * 0.8 + s.ph * 6) * 0.1, Math.min(1, dt * 3));
            s.fore += (1 - s.fore) * Math.min(1, dt * 2);
            s.alpha = Math.min(1, s.alpha + dt * 2);
          } else {
            settled++;
            // Home in the name: a gentle bob on the evening air.
            const bob = (name?.gap ?? 4) * 0.35;
            const hx = s.tx + Math.sin(time * 0.7 + s.ph * 11) * bob * 0.6;
            const hy = s.ty + Math.sin(time * 1.1 + s.ph * 13) * bob;
            const k = Math.min(1, dt * 4);
            s.x += (hx - s.x) * k;
            s.y += (hy - s.y) * k;
            s.sc += (nsc - s.sc) * k;
            s.phi = Math.sin(time * 0.8 + s.ph * 6) * 0.1;
          }
        }
      }
      // No points at all (a font that never drew): still give them the moment.
      if (phase === "gather" && ((bound > 0 && settled === bound) || (bound === 0 && phaseAge > 1.5))) {
        change("named");
        namedAt = time;
        io.sound.twinkle(1318.51);
      }
      if (namedAt >= 0) pull = Math.min(1, (time - namedAt) / 3);
      if (phase === "named" && phaseAge > (reduce ? 0.5 : 0.9)) startNote();
      if (phase === "note") {
        const D = reduce ? 1.6 : 3.6;
        note.k = Math.min(1, note.k + dt / D);
        const k = easeInOut(note.k);
        const swayX = reduce ? 0 : Math.sin(note.k * Math.PI * 2.2) * V.U * 0.07 * (1 - note.k);
        note.x = lerp(note.sx, note.lx, k) + swayX;
        note.y = lerp(note.sy, note.ly, k);
        note.sc = lerp(note.sc0, V.s * 0.95, easeInOut(Math.min(1, note.k * 1.3)));
        if (note.k >= 1 && note.landedAt < 0) {
          note.landedAt = time;
          io.sound.chime();
        }
        if (note.landedAt >= 0 && time - note.landedAt > 1.2 && !finaleCalled) {
          finaleCalled = true;
          change("done");
          io.finale();
        }
      }
      if (phase === "done") {
        note.x = note.lx + Math.sin(time * 0.6) * V.U * 0.006;
        note.y = note.ly + Math.sin(time * 0.9) * V.U * 0.008;
      }

      // --- Paint -----------------------------------------------------------------
      drawBackdrop();
      // Evening draws in over the sky while their name forms, so it reads.
      const dusk = name && phase !== "fly" ? clamp((phase === "gather" ? phaseAge : 3) / 3) : 0;
      if (dusk > 0) {
        const g = ctx.createLinearGradient(0, 0, 0, Math.max(1, V.sky));
        g.addColorStop(0, `rgba(28,18,58,${0.26 * dusk})`);
        g.addColorStop(1, "rgba(28,18,58,0)");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, Math.max(1, V.sky));
      }
      drawFireflies(clamp(time / 3));

      const art = atlas(V.s * stage.dpr);
      const remaining = onClock.length / clockCount;
      // The clock: a soft glow behind it, back seeds, the bare head, front seeds.
      if (remaining > 0) {
        ctx.globalCompositeOperation = "lighter";
        stamp(ctx, glow("#fff1de", 0.3), headX, headY - V.R * 0.05, V.R * 2.9, 0.2 * remaining);
        stamp(ctx, glow(SEED_LIGHT, 0.45), headX, headY, V.R * 1.5, 0.16 * remaining);
        ctx.globalCompositeOperation = "source-over";
        drawClockHalf(0, split < 0 ? order.length : split, art, sway, level);
      }
      paintHand(pivX, pivY, sway);
      if (remaining > 0 && split >= 0) drawClockHalf(split, order.length, art, sway, level);

      // Their name's glow, under the seeds that make it.
      if (name && namedAt >= 0) {
        const k = clamp((time - namedAt) / 1.6);
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = 0.34 * k;
        ctx.drawImage(name.sprite, name.cx - name.sw / 2, name.cy - name.sh / 2);
        ctx.globalAlpha = 1;
        stamp(ctx, glow("#ffd9b8", 0.2), name.cx, name.cy, Math.min(w, name.sw * 1.3), 0.12 * k);
        ctx.globalCompositeOperation = "source-over";
      }

      // Seeds in flight and in the name.
      const nameArt = atlas(Math.max(nsc, V.s * 0.35) * stage.dpr);
      const tuft = glow(SEED_LIGHT, 0.3);
      for (const s of seeds) {
        if (s.state === ON_CLOCK || s.state === GONE) continue;
        if (s.x < -V.R || s.x > w + V.R || s.y < -V.R || s.y > h + V.R) continue;
        const spin = s.state === NAMED && s.gk >= 1 ? 1 : 0.78 + 0.22 * Math.cos(time * (1.2 + s.ph) + s.ph * 17);
        const small = s.sc < V.s * 0.5;
        drawFree(small ? nameArt : art, s.cell, s.x, s.y, s.phi, s.sc, s.fore, spin, s.alpha);
      }
      resetTransform();
      // Their tufts glow, brighter once home.
      ctx.globalCompositeOperation = "lighter";
      for (const s of seeds) {
        if (s.state === ON_CLOCK || s.state === GONE) continue;
        const home = s.state === NAMED ? s.gk : 0;
        const d = PAPPUS_W * s.sc * (1.3 + home * 0.5);
        stamp(ctx, tuft, s.x, s.y, d, s.alpha * (0.12 + home * 0.22));
      }
      ctx.globalCompositeOperation = "source-over";

      // The last seed, carrying the note down.
      if (phase === "note" || phase === "done") {
        const fade = clamp(phaseAge / 0.6);
        const swing = reduce ? 0 : Math.sin(time * 1.6) * 0.14 * (phase === "done" ? 0.4 : 1);
        const env = noteWidth(note.k);
        const lean = swing * 0.6;
        const tip = drawFree(art, note.cell, note.x, note.y, lean, note.sc, 1, 1, 1);
        resetTransform();
        ctx.globalCompositeOperation = "lighter";
        stamp(ctx, tuft, note.x, note.y, PAPPUS_W * note.sc * 1.6, 0.3);
        ctx.globalCompositeOperation = "source-over";
        const thread = env * 0.3;
        const ex = tip.tx + Math.sin(swing) * thread;
        const ey = tip.ty + Math.cos(swing) * thread;
        ctx.globalAlpha = fade;
        ctx.strokeStyle = "rgba(240,214,180,0.8)";
        ctx.lineWidth = Math.max(0.8, env * 0.012);
        ctx.beginPath();
        ctx.moveTo(tip.tx, tip.ty);
        ctx.lineTo(ex, ey);
        ctx.stroke();
        const artEnv = envelopeArt(env);
        ctx.save();
        ctx.translate(ex, ey);
        ctx.rotate(swing * 1.25);
        const eh = (env * ENVELOPE.h) / ENVELOPE.w;
        const top = (ENVELOPE.topY / ENVELOPE.h) * eh;
        if (artEnv) ctx.drawImage(artEnv, -env / 2, -top, env, eh);
        else {
          ctx.fillStyle = "#f3e6d0";
          ctx.fillRect(-env / 2, 0, env, eh * 0.9);
          ctx.fillStyle = "#b8434a";
          ctx.beginPath();
          ctx.arc(0, eh * 0.45, env * 0.06, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
        ctx.globalAlpha = 1;
      }
    },
  };
};
