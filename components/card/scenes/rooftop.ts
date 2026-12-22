// From Where I Stood: the last seconds of the year on a rooftop.
//
// The recipient counts down. At zero the mirror ball bursts and time stops, and
// what hangs in the air looks like junk: mirror tiles, a cat, somebody's juice.
// Dragging moves their viewpoint. Every tile sits at its own distance, so the
// tiles slide past each other, and from exactly one spot they line up into a
// photo the sender chose. Three photos, three spots. Then midnight happens.
//
// All of it is flat layers. A thing at depth `p` is drawn at
//   x = home - (camera - spot) * p * reach
// which is what perspective does to a sideways step, so no 3D is needed.

import { roofMoments } from "@/lib/rooftop";
import {
  burst, clamp, drawParticles, easeInOut, easeOutCubic, ensureFont, FIREWORK_COLORS, fonts, glow,
  hashString, lerp, mulberry32, offscreen, stamp, stepParticles, type Particle, type SceneFactory,
} from "./engine";

const TAU = Math.PI * 2;
const ART = ["skyline", "terrace", "friends-left", "friends-right", "sleeper", "cat", "glass", "cake", "popper"] as const;
type ArtName = (typeof ART)[number];

/** Where the camera has to be for each picture, and how far it may roam. */
const SPOTS = [{ x: -0.78, y: 0.1 }, { x: 0.76, y: -0.2 }, { x: -0.06, y: 0.52 }] as const;
const ROAM = { x: 1, y: 0.62 };
const COUNT_FROM = 5;
const MIRROR = ["#fff0c4", "#ffce7a", "#f2a860", "#c98fd8", "#8c7be8", "#6f8df0", "#dfe6ff", "#4b3a9c"];
/** Bulbs on the painted string, as fractions of the terrace picture. */
const BULBS = {
  wide: [[0.064, 0.092], [0.132, 0.122], [0.218, 0.151], [0.295, 0.157], [0.37, 0.151], [0.438, 0.127], [0.506, 0.084],
    [0.57, 0.118], [0.641, 0.143], [0.718, 0.16], [0.8, 0.149], [0.879, 0.124], [0.945, 0.093]],
  tall: [[0.088, 0.042], [0.181, 0.057], [0.287, 0.067], [0.391, 0.072], [0.488, 0.073], [0.587, 0.072], [0.687, 0.067],
    [0.787, 0.059], [0.882, 0.046]],
} as const;
const PAPER = ["#ffcf5c", "#ff6f91", "#7fd8ff", "#b79bff", "#fff1cf", "#ff9a4d"];

interface Tile {
  /** Its square of the picture: centre on screen when lined up, and source. */
  hx: number;
  hy: number;
  sx: number;
  sy: number;
  /** Depth. */
  p: number;
  spin: number;
  turn: number;
  phase: number;
  tint: string;
  late: number;
}

interface Picture {
  line: string;
  canvas: HTMLCanvasElement;
  /** On screen, when lined up. */
  x: number;
  y: number;
  w: number;
  h: number;
  /** Tile size, in screen pixels and in picture pixels. */
  cw: number;
  ch: number;
  px: number;
  tiles: Tile[];
  found: boolean;
  /** 0 hanging in the air, 1 back on the ball. */
  home: number;
}

interface Thing {
  art: ArtName;
  /** Fractions of the screen when frozen. */
  x: number;
  y: number;
  size: number;
  p: number;
  turn: number;
  vx: number;
  vy: number;
  spin: number;
}

interface Scrap {
  x: number;
  y: number;
  p: number;
  r: number;
  turn: number;
  color: string;
  fall: number;
}

type Phase = "party" | "count" | "burst" | "frozen" | "found" | "words" | "midnight";

export const createRooftop: SceneFactory = (stage, io) => {
  const { ctx } = stage;
  const { script, serif } = fonts();
  const sound = io.sound;
  const moments = io.moments?.length ? io.moments : roofMoments({});
  const typed = Number.parseInt(io.year ?? "", 10);
  const now = new Date();
  // Opened in January, the year being remembered is still the one before.
  const next = typed > 1900 && typed < 3000 ? typed : now.getFullYear() + (now.getMonth() >= 6 ? 1 : 0);
  const to = [...io.to.trim()].slice(0, 28).join("");

  let phase: Phase = "party";
  let since = 0;
  let clock = 0;
  /** 1 while time runs, 0 while it stands still. */
  let flow = 1;
  let count = COUNT_FROM + 1;
  let cam = { x: 0, y: 0 };
  let push = { x: 0, y: 0 };
  let current = 0;
  let searching = 0;
  /** The picture the hints lead to. */
  let guide = -1;
  /** Keyboard: the picture they are being walked to. */
  let walk = -1;
  let pointed = "";
  let tone = 0;
  let spinning = 0;
  let speed = 0.7;
  let flash = 0;
  let nextShell = 0;
  let done = false;
  let alive = true;
  let drag: { x: number; y: number; moved: number } | null = null;
  const sparks: Particle[] = [];
  const blooms: { x: number; y: number; color: string; life: number }[] = [];
  const rockets: { x: number; y: number; top: number; color: string }[] = [];

  // --- Art -----------------------------------------------------------------

  const tall = () => stage.h > stage.w;
  const art = new Map<string, HTMLImageElement>();
  const load = (file: string) => {
    if (art.has(file)) return;
    const img = new Image();
    img.src = `/openings/rooftop/${file}.webp`;
    art.set(file, img);
  };
  const fileOf = (name: ArtName) => (name === "skyline" || name === "terrace" ? `${name}-${tall() ? "tall" : "wide"}` : name);
  const pic = (name: ArtName) => {
    const img = art.get(fileOf(name));
    return img?.complete && img.naturalWidth ? img : null;
  };

  // The sender's photos. Any that fail to load fall back to their words.
  const photos = moments.map(({ src }, i) => {
    if (!src) return null;
    const img = new Image();
    img.onload = () => {
      if (alive && !pictures[i]?.found) buildPicture(i);
    };
    img.src = src;
    return img;
  });

  // --- Layout --------------------------------------------------------------

  /** Screen pixels a thing at depth 1 moves for one unit of camera. */
  let reach = 1;
  let back = { x: 0, y: 0, w: 1, h: 1 };
  let ball = { x: 0, y: 0, r: 1 };
  let vignette: HTMLCanvasElement;
  const pictures: Picture[] = [];
  let scraps: Scrap[] = [];
  const DEPTH = { skyline: 0.05, terrace: 0.24, sleeper: 0.3, friends: 0.42 };

  let things: Thing[] = [];
  let beam: HTMLCanvasElement;
  const zs = Array.from({ length: 3 }, (_, i) => i);

  function layout() {
    const { w, h } = stage;
    const portrait = tall();
    for (const name of ART) load(fileOf(name));
    reach = Math.min(w, h) * 0.56;
    const [iw, ih] = portrait ? [1620, 2880] : [2880, 1620];
    const slackX = DEPTH.terrace * reach + 4;
    const slackY = slackX * 0.3 * ROAM.y + 8;
    const scale = Math.max((w + slackX * 2) / iw, (h + slackY * 2) / ih);
    back = { w: iw * scale, h: ih * scale, x: (w - iw * scale) / 2, y: h + slackY - ih * scale };
    ball = { x: w / 2, y: Math.max(h * 0.155, 74), r: clamp(Math.min(w, h) * 0.115, 34, 84) };

    things = portrait
      ? [
          { art: "cat", x: 0.52, y: 0.665, size: 0.36, p: 0.62, turn: -0.1, vx: 150, vy: -260, spin: 0.3 },
          { art: "popper", x: 0.06, y: 0.6, size: 0.27, p: 0.95, turn: 0.1, vx: -30, vy: -200, spin: -1.6 },
          { art: "cake", x: 0.9, y: 0.585, size: 0.25, p: 0.8, turn: 0.2, vx: 40, vy: -230, spin: 1.4 },
          { art: "glass", x: 0.85, y: 0.9, size: 0.44, p: 1.35, turn: 0, vx: 60, vy: -120, spin: 1 },
        ]
      : [
          { art: "cat", x: 0.47, y: 0.67, size: 0.26, p: 0.62, turn: -0.1, vx: 190, vy: -280, spin: 0.3 },
          { art: "popper", x: 0.09, y: 0.4, size: 0.2, p: 0.95, turn: 0.1, vx: -30, vy: -200, spin: -1.6 },
          { art: "cake", x: 0.9, y: 0.36, size: 0.18, p: 0.8, turn: 0.2, vx: 40, vy: -230, spin: 1.4 },
          { art: "glass", x: 0.7, y: 0.9, size: 0.34, p: 1.35, turn: 0, vx: 60, vy: -120, spin: 1 },
        ];

    const rand = mulberry32(hashString(io.seed + "scraps"));
    scraps = Array.from({ length: 70 }, () => ({
      x: rand() * 1.8 - 0.4, y: rand() * 1.05 - 0.1, p: 0.3 + rand() * 1.1, r: 2 + rand() * 3.4,
      turn: rand() * TAU, color: PAPER[Math.floor(rand() * PAPER.length)], fall: 45 + rand() * 60,
    }));

    const v = offscreen(64, 64);
    const g = v.ctx.createRadialGradient(32, 28, 14, 32, 32, 46);
    g.addColorStop(0, "rgba(8,6,40,0)");
    g.addColorStop(1, "rgba(8,6,40,0.45)");
    v.ctx.fillStyle = g;
    v.ctx.fillRect(0, 0, 64, 64);
    vignette = v.canvas;

    // One shaft of light, stretched and turned for each beam off the ball.
    const b = offscreen(256, 64);
    const along = b.ctx.createLinearGradient(0, 0, 256, 0);
    along.addColorStop(0, "rgba(255,226,170,0.55)");
    along.addColorStop(0.5, "rgba(255,226,170,0.16)");
    along.addColorStop(1, "rgba(255,226,170,0)");
    b.ctx.fillStyle = along;
    for (let n = 0; n < 5; n++) {
      b.ctx.globalAlpha = 0.3;
      b.ctx.beginPath();
      b.ctx.moveTo(0, 32);
      b.ctx.lineTo(256, 32 - 6 * (n + 1));
      b.ctx.lineTo(256, 32 + 6 * (n + 1));
      b.ctx.fill();
    }
    beam = b.canvas;

    labels.clear();
    moments.forEach((_, i) => buildPicture(i));
  }

  // --- Pictures ------------------------------------------------------------

  function buildPicture(i: number) {
    const { w, h, dpr } = stage;
    const old = pictures[i];
    const portrait = tall();
    const img = photos[i];
    const photo = img?.complete && img.naturalWidth ? img : null;
    const room = { w: portrait ? w * 0.86 : w * 0.52, h: h * (portrait ? 0.4 : 0.56) };
    const aspect = photo ? clamp(photo.naturalWidth / photo.naturalHeight, 0.72, 1.7) : portrait ? 1.12 : 1.6;
    const pw = Math.min(room.w, room.h * aspect);
    const ph = pw / aspect;
    // About sixty tiles: fewer reads as big shards, more as noise.
    const cols = Math.max(5, Math.round(Math.sqrt(60 * aspect)));
    const rows = Math.max(5, Math.round(cols / aspect));
    const cw = pw / cols;
    const ch = ph / rows;
    const { canvas, ctx: c } = offscreen(pw, ph, dpr);
    c.imageSmoothingQuality = "high";
    if (photo) {
      const s = Math.max(pw / photo.naturalWidth, ph / photo.naturalHeight);
      const [dw, dh] = [photo.naturalWidth * s, photo.naturalHeight * s];
      // Heads are near the top of a portrait; crop more off the bottom.
      c.drawImage(photo, (pw - dw) / 2, (ph - dh) * 0.35, dw, dh);
    } else {
      paintWords(c, moments[i].line || roofMoments({})[i].line, pw, ph, i);
    }
    // Each tile is a little bevelled mirror, even once the picture is whole.
    c.lineWidth = 1;
    for (let r = 0; r < rows; r++) {
      for (let k = 0; k < cols; k++) {
        c.strokeStyle = "rgba(255,246,220,0.2)";
        c.beginPath();
        c.moveTo(k * cw + 0.7, (r + 1) * ch - 0.7);
        c.lineTo(k * cw + 0.7, r * ch + 0.7);
        c.lineTo((k + 1) * cw - 0.7, r * ch + 0.7);
        c.stroke();
        c.strokeStyle = "rgba(20,8,50,0.24)";
        c.beginPath();
        c.moveTo((k + 1) * cw - 0.4, r * ch);
        c.lineTo((k + 1) * cw - 0.4, (r + 1) * ch - 0.4);
        c.lineTo(k * cw, (r + 1) * ch - 0.4);
        c.stroke();
      }
    }

    const rand = mulberry32(hashString(`${io.seed}tiles${i}`));
    const [x, y] = [(w - pw) / 2, Math.max(h * (portrait ? 0.32 : 0.365) - ph / 2, 62)];
    const tiles: Tile[] = [];
    for (let r = 0; r < rows; r++) {
      for (let k = 0; k < cols; k++) {
        tiles.push({
          hx: x + (k + 0.5) * cw, hy: y + (r + 0.5) * ch, sx: k * cw * dpr, sy: r * ch * dpr,
          p: 0.16 + Math.pow(rand(), 0.85) * 1.5, spin: (rand() - 0.5) * 3.4, turn: rand() * TAU, phase: rand() * TAU,
          tint: MIRROR[Math.floor(rand() * MIRROR.length)], late: rand(),
        });
      }
    }
    // Far tiles first, so near ones pass in front.
    tiles.sort((a, b) => a.p - b.p);
    pictures[i] = {
      line: photo ? moments[i].line : "", canvas, x, y, w: pw, h: ph, cw, ch, px: dpr, tiles,
      found: old?.found ?? false, home: old?.home ?? 0,
    };
  }

  /** No photo: the words themselves, lit from behind like a cinema sign. */
  function paintWords(c: CanvasRenderingContext2D, text: string, w: number, h: number, i: number) {
    const [a, b] = [["#ffd98a", "#e0803c"], ["#ffc3b0", "#c4487a"], ["#d6d2ff", "#6a5ad8"]][i % 3];
    const g = c.createLinearGradient(0, 0, w * 0.5, h);
    g.addColorStop(0, a);
    g.addColorStop(1, b);
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    const rand = mulberry32(hashString(text) + i);
    for (let k = 0; k < 16; k++) stamp(c, glow("#fff6dc", 0.6), rand() * w, rand() * h, w * (0.1 + rand() * 0.24), 0.28);
    let size = h * 0.3;
    let lines: string[] = [];
    for (; size > 14; size -= 2) {
      c.font = `700 ${size}px ${script}`;
      lines = wrap(c, text, w * 0.86);
      if (lines.length * size * 1.15 < h * 0.84 && lines.every((l) => c.measureText(l).width <= w * 0.88)) break;
    }
    c.fillStyle = "#2b1150";
    c.textAlign = "center";
    c.textBaseline = "middle";
    lines.forEach((l, k) => c.fillText(l, w / 2, h / 2 + (k - (lines.length - 1) / 2) * size * 1.15));
  }

  function wrap(c: CanvasRenderingContext2D, text: string, max: number) {
    const out: string[] = [];
    for (const word of text.split(" ")) {
      const longer = out.length ? `${out[out.length - 1]} ${word}` : word;
      if (out.length && c.measureText(longer).width <= max) out[out.length - 1] = longer;
      else out.push(word);
    }
    return out;
  }

  // --- Text on the sky, drawn once and stamped -----------------------------

  const labels = new Map<string, { canvas: HTMLCanvasElement; w: number; h: number }>();
  function label(text: string, face: "script" | "serif", max: number, wide: number, color = "#fff3d0") {
    const key = `${face}|${max}|${wide}|${color}|${text}`;
    let hit = labels.get(key);
    if (!hit) {
      const font = (px: number) => (face === "script" ? `700 ${px}px ${script}` : `italic 500 ${px}px ${serif}`);
      let size = max;
      let lines = [text];
      for (; size > 15; size -= 1) {
        ctx.font = font(size);
        lines = wrap(ctx, text, wide);
        if (lines.length <= 2 && lines.every((l) => ctx.measureText(l).width <= wide)) break;
      }
      ctx.font = font(size);
      const pad = size * 0.7;
      const w = Math.max(...lines.map((l) => ctx.measureText(l).width)) + pad * 2;
      const h = lines.length * size * 1.22 + pad * 2;
      const { canvas, ctx: c } = offscreen(w, h, stage.dpr);
      c.font = font(size);
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillStyle = color;
      c.shadowColor = "rgba(18,8,60,0.95)";
      c.shadowBlur = size * 0.42 * stage.dpr;
      // Twice: the first pass is mostly shadow, the second is crisp.
      for (let n = 0; n < 2; n++) {
        lines.forEach((l, k) => c.fillText(l, w / 2, h / 2 + (k - (lines.length - 1) / 2) * size * 1.22));
      }
      hit = { canvas, w, h };
      labels.set(key, hit);
    }
    return hit;
  }
  function say(text: string, face: "script" | "serif", max: number, y: number, alpha: number, zoom = 1, wide = stage.w * 0.9, color?: string) {
    if (alpha <= 0.01 || !text) return;
    const l = label(text, face, max, Math.min(wide, 1100), color);
    ctx.globalAlpha = clamp(alpha);
    ctx.drawImage(l.canvas, stage.w / 2 - (l.w * zoom) / 2, y - (l.h * zoom) / 2, l.w * zoom, l.h * zoom);
    ctx.globalAlpha = 1;
  }

  // --- Phases --------------------------------------------------------------

  function go(p: Phase) {
    phase = p;
    since = 0;
  }

  function startCount() {
    if (phase !== "party") return;
    go("count");
    count = COUNT_FROM + 1;
    io.hint("");
  }

  function shatter() {
    go("burst");
    flash = 0.8;
    sound.stopMusic(0.02);
    sound.boom(0.35);
    sound.crackle(34, 0.4, 0.22);
    sound.bell(1568, 0.08);
    sound.bell(2093, 0.06, 0.05);
  }

  function find(i: number) {
    current = i;
    guide = -1;
    walk = -1;
    pointed = "";
    pictures[i].found = true;
    push = { x: 0, y: 0 };
    drag = null;
    go("found");
    io.hint("");
    sound.duckMusic(0.55, 0.3);
    [523.25, 659.25, 783.99, 1046.5].forEach((f, k) => sound.bell(f * (i === 1 ? 1.125 : i === 2 ? 1.25 : 1), 0.1, k * 0.09));
  }

  function release() {
    if (phase !== "found" || since < 2) return;
    sound.duckMusic(1, 0.6);
    sound.whoosh();
    if (pictures.every((p) => p.found)) {
      go("words");
    } else {
      go("frozen");
      searching = 0;
      io.hint("Keep looking around");
    }
  }

  function midnight() {
    if (phase !== "words" || since < 3.4) return;
    go("midnight");
    io.hint("");
    flash = 0.75;
    nextShell = 0.15;
    sound.playMusic("roof-midnight", { fadeIn: 0.01, crossfade: 0.12 });
    sound.boom(0.7);
    sound.popper();
  }

  function shell(x: number, y: number) {
    if (rockets.length > 5) return;
    rockets.push({ x, y: stage.h * 0.72, top: y, color: FIREWORK_COLORS[Math.floor(Math.random() * FIREWORK_COLORS.length)] });
    sound.launch();
  }

  // --- Update --------------------------------------------------------------

  const apart = (i: number) => Math.hypot(cam.x - SPOTS[i].x, cam.y - SPOTS[i].y);
  /** 0 far from a picture's spot, 1 standing on it. */
  /** The unfound picture closest to where they stand, or -1. */
  const closest = () => {
    let best = -1;
    pictures.forEach((p, i) => {
      if (!p.found && (best < 0 || apart(i) < apart(best))) best = i;
    });
    return best;
  };
  const near = (i: number) => (phase === "burst" ? 0 : clamp(1 - apart(i) / 0.5));

  function look(dt: number) {
    const ease = (tx: number, ty: number, rate: number) => {
      const k = 1 - Math.exp(-dt * rate);
      cam.x += (tx - cam.x) * k;
      cam.y += (ty - cam.y) * k;
    };
    if (phase === "found") return ease(SPOTS[current].x, SPOTS[current].y, 9);
    if (phase === "words" || phase === "midnight") return ease(0, 0, 1.6);
    if (phase !== "frozen") return;

    const best = closest();
    if (best < 0) return;
    // Glide on after the finger lifts, but not straight past a picture.
    if (!drag) {
      cam.x += push.x * dt;
      cam.y += push.y * dt;
      const d = Math.exp(-dt * (apart(best) < 0.3 ? 14 : 4));
      push.x *= d;
      push.y *= d;
    }
    cam.x = clamp(cam.x, -ROAM.x, ROAM.x);
    cam.y = clamp(cam.y, -ROAM.y, ROAM.y);

    const gap = apart(best);
    const spot = SPOTS[best];
    searching += dt;
    // A hand on the shoulder: close enough, the view leans in by itself, and
    // more willingly the longer they have been looking.
    if (searching > 0.6 && gap < 0.2 + Math.min(0.12, searching * 0.006)) ease(spot.x, spot.y, drag ? 1.5 : 3.4);
    if (walk >= 0) ease(SPOTS[walk].x, SPOTS[walk].y, 2.2);
    if (gap < 0.045 && searching > 0.6) return find(best);

    tone -= dt;
    if (gap < 0.5 && tone <= 0) {
      tone = 0.16 + gap * 0.7;
      sound.note(lerp(1320, 520, gap / 0.5), 0.05);
    }
    if (searching > 7) {
      if (guide < 0 || pictures[guide].found) guide = best;
      // Fingers move the party, so the finger goes the opposite way.
      const [dx, dy] = [SPOTS[guide].x - cam.x, SPOTS[guide].y - cam.y];
      point(
        Math.abs(dx) > Math.abs(dy)
          ? dx > 0 ? "Something's there. Drag left" : "Something's there. Drag right"
          : dy > 0 ? "Something's there. Drag up" : "Something's there. Drag down",
      );
    }
  }

  /** The view hint, only when it changes. */
  function point(text: string) {
    if (text !== pointed) io.hint((pointed = text));
  }

  function update(dt: number) {
    since += dt;
    const stopped = phase === "frozen" || phase === "found" || phase === "words" || (phase === "burst" && since > 0.5);
    flow += ((stopped ? 0.012 : 1) - flow) * (1 - Math.exp(-dt * (stopped ? 12 : 7)));
    clock += dt * flow;
    flash = Math.max(0, flash - dt * 1.7);
    speed = phase === "count" ? 1.2 + (COUNT_FROM + 1 - count) * 0.9 : phase === "midnight" ? 1.5 : 0.7;
    spinning += dt * flow * speed;

    if (phase === "count" && since > (COUNT_FROM + 1 - count) * 1) {
      count -= 1;
      if (count > 0) {
        sound.beep(count === 1 ? 1175 : 880, 0.05);
        sound.thump(0.5 + (COUNT_FROM - count) * 0.12);
      } else shatter();
    }
    if (phase === "burst" && since > 2.9) {
      go("frozen");
      searching = 0;
      io.hint("Drag to look around");
      sound.playMusic("roof-frozen-bed", { fadeIn: 2.5, volume: 0.9 });
    }
    if (phase === "found" && since > 6) release();
    if (phase === "words" && since > 3.6 && since - dt <= 3.6) io.hint("Tap to let midnight happen");
    if (phase !== "burst") {
      pictures.forEach((p, i) => {
        if (p.found && !(phase === "found" && i === current)) p.home = Math.min(1, p.home + dt / 1.5);
      });
    }
    look(dt);

    if (phase === "midnight") {
      nextShell -= dt;
      if (nextShell <= 0) {
        nextShell = since < 12 ? 0.22 + Math.random() * 0.38 : 1 + Math.random() * 1.2;
        shell(stage.w * (0.06 + Math.random() * 0.88), stage.h * (0.08 + Math.random() * 0.44));
      }
      if (since > 4.2 && !done) {
        done = true;
        io.finale();
        io.hint("Tap the sky for more fireworks");
      }
      for (let i = rockets.length - 1; i >= 0; i--) {
        const r = rockets[i];
        r.y -= stage.h * 1.05 * dt;
        sparks.push({ x: r.x, y: r.y, vx: 0, vy: 40, life: 0.35, max: 0.35, color: "#ffe3a3", size: 2, drag: 0.95, gravity: 30 });
        if (r.y > r.top) continue;
        rockets.splice(i, 1);
        blooms.push({ x: r.x, y: r.y, color: r.color, life: 1 });
        if (sparks.length < 1100) {
          const from = sparks.length;
          const kinds = ["peony", "willow", "peony", "chrysanthemum", "ring"] as const;
          const size = clamp(Math.min(stage.w, stage.h) / 280, 1.35, 2.4);
          burst(sparks, r.x, r.y, kinds[Math.floor(Math.random() * kinds.length)], r.color, size);
          // A second, tighter shell fills the middle, so it reads as a ball of light.
          burst(sparks, r.x, r.y, "chrysanthemum", r.color, size * 0.55);
          for (let n = from; n < sparks.length; n++) sparks[n].size *= 1.5;
        }
        sound.boom(0.28);
      }
      stepParticles(sparks, dt);
      for (let i = blooms.length - 1; i >= 0; i--) if ((blooms[i].life -= dt * 1.3) <= 0) blooms.splice(i, 1);
    }
  }

  // --- Draw ----------------------------------------------------------------

  /** How far layer `p` has slid, in pixels. Scenery barely moves up and down. */
  const slide = (p: number) => -cam.x * p * reach;
  const lift = (p: number) => -cam.y * p * reach * 0.3;

  function drawBack(name: "skyline" | "terrace") {
    const img = pic(name);
    if (img) ctx.drawImage(img, back.x + slide(DEPTH[name]), back.y + lift(DEPTH[name]), back.w, back.h);
  }

  function drawBulbs(alpha: number) {
    const spots = BULBS[tall() ? "tall" : "wide"];
    const size = Math.max(46, back.h * 0.062);
    ctx.globalCompositeOperation = "lighter";
    spots.forEach(([u, v], i) => {
      const x = back.x + u * back.w + slide(DEPTH.terrace);
      const y = back.y + v * back.h + lift(DEPTH.terrace);
      const beat = 0.85 + 0.15 * Math.sin(clock * Math.PI * 2 + i * 1.9);
      stamp(ctx, glow("#ffb84f", 0.12), x, y, size * 2.3, alpha * 0.5 * beat);
      stamp(ctx, glow("#ffd98c", 0.4), x, y, size * 0.8, alpha * 0.75 * beat);
    });
    ctx.globalCompositeOperation = "source-over";
  }

  function drawBeams(alpha: number) {
    if (alpha <= 0.01) return;
    const long = Math.hypot(stage.w, stage.h) * 0.85;
    ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < 9; i++) {
      const a = i * 0.698 + spinning * 0.22 + Math.sin(i * 5) * 0.2;
      ctx.save();
      ctx.translate(ball.x + slide(0.3), ball.y + lift(0.3));
      ctx.rotate(a);
      ctx.globalAlpha = alpha * (0.34 + 0.2 * Math.sin(spinning * 1.7 + i * 2.1));
      ctx.drawImage(beam, 0, -long * 0.11, long, long * 0.22);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
  }

  function drawSpots(alpha: number) {
    if (alpha <= 0.01) return;
    ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < 34; i++) {
      // Rows of spots wheeling sideways, the way a real ball throws them.
      const x = (((i * 0.618 + spinning * (0.035 + (i % 3) * 0.012)) % 1) * 1.16 - 0.08) * stage.w;
      const y = ((i * 0.7549) % 1) * stage.h;
      stamp(ctx, glow(MIRROR[i % 6], 0.45), x, y, 20 + (i % 5) * 9, alpha * (0.42 + 0.2 * Math.sin(i * 7 + spinning * 3)));
    }
    ctx.globalCompositeOperation = "source-over";
  }

  function drawBall(whole: number) {
    const { x, y, r } = ball;
    const dx = slide(0.3);
    const cx = x + dx;
    const cy = y + lift(0.3);
    ctx.strokeStyle = "#3a2350";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx, -4);
    ctx.lineTo(cx, cy - r);
    ctx.stroke();
    ctx.fillStyle = "#8a6a3a";
    ctx.fillRect(cx - r * 0.14, cy - r * 1.1, r * 0.28, r * 0.14);
    if (whole <= 0.001) return;
    ctx.globalCompositeOperation = "lighter";
    stamp(ctx, glow("#ffd693", 0.3), cx, cy, r * (4.4 + 0.4 * flow), whole * (0.28 + 0.32 * flow));
    ctx.globalCompositeOperation = "source-over";
    if (whole > 0.99) {
      ctx.fillStyle = "#241650";
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, TAU);
      ctx.fill();
    }
    const rows = 11;
    for (let j = 0; j < rows; j++) {
      const a0 = (j / rows - 0.5) * Math.PI;
      const a1 = ((j + 0.9) / rows - 0.5) * Math.PI;
      const n = Math.max(4, Math.round(22 * Math.cos((a0 + a1) / 2)));
      for (let k = 0; k < n; k++) {
        const seed = ((j * 37 + k * 101) % 97) / 97;
        if (seed >= whole) continue;
        const b0 = ((k / n) * TAU + spinning) % TAU;
        const b1 = b0 + (TAU / n) * 0.9;
        const mid = (b0 + b1) / 2;
        if (Math.cos(mid) < 0.04) continue;
        const [s0, s1] = [Math.sin(b0), Math.sin(b1)];
        // Each facet catches a light as it passes the front.
        const shine = 0.5 + 0.5 * Math.sin(mid * 5 + seed * 40 + a0 * 6);
        ctx.fillStyle = MIRROR[Math.floor(seed * 7.9)];
        ctx.globalAlpha = (0.3 + 0.7 * shine * Math.max(0.25, Math.cos(mid - 0.4)));
        ctx.beginPath();
        ctx.moveTo(cx + s0 * Math.cos(a0) * r, cy + Math.sin(a0) * r);
        ctx.lineTo(cx + s1 * Math.cos(a0) * r, cy + Math.sin(a0) * r);
        ctx.lineTo(cx + s1 * Math.cos(a1) * r, cy + Math.sin(a1) * r);
        ctx.lineTo(cx + s0 * Math.cos(a1) * r, cy + Math.sin(a1) * r);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  function sprite(name: ArtName, x: number, y: number, w: number, turn = 0, alpha = 1, ax = 0.5, ay = 0.5) {
    const img = pic(name);
    if (!img || alpha <= 0.01) return;
    const h = (w * img.naturalHeight) / img.naturalWidth;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, y);
    if (turn) ctx.rotate(turn);
    ctx.drawImage(img, -w * ax, -h * ay, w, h);
    ctx.restore();
  }

  function drawGuests() {
    const { w } = stage;
    const portrait = tall();
    const floor = back.y + back.h * 0.962;
    // 120 beats a minute, two hops a second. Midnight catches them mid-hop.
    const hop = (off: number) => Math.abs(Math.sin(clock * Math.PI * 2 + off)) * back.h * 0.011;

    const nap = back.h * (portrait ? 0.17 : 0.24);
    const sx = w * (portrait ? 0.5 : 0.31) + slide(DEPTH.sleeper);
    const sy = back.y + back.h * (portrait ? 0.915 : 0.93) + lift(DEPTH.sleeper);
    sprite("sleeper", sx, sy, nap * (1 + 0.006 * Math.sin(clock * 2.4)), 0, 1, 0.5, 0.935);
    ctx.fillStyle = "#e9e4ff";
    for (const i of zs) {
      const k = (clock * 0.32 + i / 3) % 1;
      ctx.globalAlpha = Math.sin(k * Math.PI) * 0.85;
      ctx.font = `italic 700 ${nap * (0.07 + k * 0.09)}px ${serif}`;
      ctx.fillText("z", sx + nap * (0.1 + k * 0.26), sy - nap * (0.84 + k * 0.34));
    }
    ctx.globalAlpha = 1;

    const size = back.h * (portrait ? 0.285 : 0.36);
    const y = floor + lift(DEPTH.friends);
    const dx = slide(DEPTH.friends);
    sprite("friends-left", w * (portrait ? 0.14 : 0.17) + dx, y - hop(0), size, 0, 1, 0.5, 0.959);
    sprite("friends-right", w * (portrait ? 0.87 : 0.84) + dx, y - hop(1.1), size, 0, 1, 0.5, 0.959);
  }

  function drawAir(front: boolean) {
    if (phase === "party" || phase === "count") return;
    const { w, h } = stage;
    const out = phase === "burst" ? easeOutCubic(since / 0.7) : 1;
    const fell = phase === "midnight" ? since : 0;
    const quiet = phase === "found" ? 1 - 0.65 * clamp(since * 2) : 1;

    for (const s of scraps) {
      if (s.p > 0.8 !== front) continue;
      const fall = (phase === "midnight" ? since * s.fall : 0) + clock * 3 * s.p;
      const x = lerp(ball.x, s.x * w, out) + slide(s.p) + Math.sin(clock * 2 + s.turn) * 10 * (fell ? 1 : 0.2);
      const y = lerp(ball.y, s.y * h, out) - cam.y * s.p * reach * 0.6 + fall;
      const wrapY = fell ? ((((y + 20) % (h + 40)) + h + 40) % (h + 40)) - 20 : y;
      ctx.save();
      ctx.globalAlpha = quiet * 0.95;
      ctx.translate(x, wrapY);
      ctx.rotate(s.turn + clock * 1.4);
      ctx.scale(1, 0.3 + 0.7 * Math.abs(Math.cos(s.turn * 3 + clock * 5)));
      ctx.fillStyle = s.color;
      ctx.fillRect(-s.r, -s.r * 0.6, s.r * 2, s.r * 1.2);
      ctx.restore();
    }

    for (const o of things) {
      if (o.p > 0.8 !== front || fell > 4) continue;
      const x = w * o.x + slide(o.p) + o.vx * fell + (out - 1) * o.vx * 0.5;
      const y = h * o.y - cam.y * o.p * reach * 0.6 + (o.vy * fell + 620 * fell * fell) + (1 - out) * h * 0.4;
      const turn = o.turn + o.spin * fell * 0.5 - (1 - out) * o.spin * 0.6 + Math.sin(clock * 9 + o.x * 9) * 0.02;
      sprite(o.art, x, y, Math.min(w, h) * o.size * (tall() ? 1 : 1.15), turn, clamp(out * 2) * quiet);
    }
    ctx.globalAlpha = 1;
  }

  function drawTiles(i: number) {
    const p = pictures[i];
    if (!p || p.home >= 1 || phase === "party" || phase === "count") return;
    const spot = SPOTS[i];
    const locked = phase === "found" && i === current;
    const n = locked ? 1 : near(i);
    // Straighten late: the drag should feel like the parallax is doing it.
    const mess = locked ? (1 - near(i)) * 0.4 : Math.pow(1 - n, 1.3);
    const quiet = phase === "found" && !locked ? 1 - 0.8 * clamp(since * 2.4) : phase === "midnight" ? 1 - clamp(since * 2) : 1;
    if (quiet <= 0.01) return;
    const [ox, oy] = [(cam.x - spot.x) * reach, (cam.y - spot.y) * reach];
    const [sw, sh] = [p.cw * p.px, p.ch * p.px];

    for (const t of p.tiles) {
      let x = t.hx - ox * t.p;
      let y = t.hy - oy * t.p + Math.sin(clock * 5 + t.phase) * 6 * mess;
      let scale = 1;
      let extra = 0;
      if (phase === "burst") {
        const k = 1 - Math.pow(1 - clamp(since / (0.55 + t.late * 0.35)), 4);
        x = lerp(ball.x, x, k);
        y = lerp(ball.y, y, k);
        scale = lerp(0.25, 1, k);
        extra = (1 - k) * 7;
      } else if (p.home > 0) {
        const k = easeInOut(clamp(p.home * 1.7 - t.late * 0.7));
        if (k >= 1) continue;
        x = lerp(x, ball.x + slide(0.3), k);
        y = lerp(y, ball.y + lift(0.3), k) - Math.sin(k * Math.PI) * 30;
        scale = lerp(1, 0.2, k);
        extra = k * 5;
      }
      const half = p.cw * 0.75;
      if (x < -half || y < -half || x > stage.w + half || y > stage.h + half) continue;
      const turning = t.turn + clock * t.spin * 0.6 + extra;
      const tilt = lerp(1, Math.cos(turning), Math.min(1, mess * 0.75 + (extra ? 0.3 : 0)));
      const angle = t.spin * 0.55 * mess + extra * 0.5;
      const face = Math.max(0.12, Math.abs(tilt)) * scale;
      const [c, s] = [Math.cos(angle), Math.sin(angle)];
      ctx.save();
      ctx.transform(c * face, s * face, -s * scale, c * scale, x, y);
      // Half a pixel over, so no sky shows through the seams once it is whole.
      const [tw, th] = [p.cw + 0.6, p.ch + 0.6];
      const mirror = clamp(mess * 1.05 - 0.12) * 0.62;
      ctx.globalAlpha = quiet;
      ctx.drawImage(p.canvas, t.sx, t.sy, sw, sh, -tw / 2, -th / 2, tw, th);
      if (mirror > 0.02) {
        ctx.globalAlpha = quiet * mirror;
        ctx.fillStyle = t.tint;
        ctx.fillRect(-tw / 2, -th / 2, tw, th);
        ctx.globalAlpha = quiet * mirror * 0.9;
        ctx.fillStyle = "#fffdf2";
        ctx.beginPath();
        ctx.moveTo(-tw / 2, -th / 2);
        ctx.lineTo(tw * 0.05, -th / 2);
        ctx.lineTo(-tw / 2, th * 0.22);
        ctx.fill();
      }
      ctx.restore();
      const wink = Math.sin(cam.x * 19 + cam.y * 13 + t.phase * 5);
      if (wink > 0.93 && quiet > 0.5 && mess > 0.15) glint(x, y, p.cw * 0.9, (wink - 0.93) * 12);
    }
    ctx.globalAlpha = 1;

    if (!locked) return;
    // A band of light crosses the finished mirror.
    const k = clamp((since - 0.15) / 0.9);
    if (k > 0 && k < 1) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(p.x, p.y, p.w, p.h);
      ctx.clip();
      ctx.globalCompositeOperation = "lighter";
      const bx = lerp(p.x - p.w * 0.3, p.x + p.w * 1.3, k);
      const g = ctx.createLinearGradient(bx - p.w * 0.22, 0, bx + p.w * 0.22, p.h * 0.3);
      g.addColorStop(0, "rgba(255,240,200,0)");
      g.addColorStop(0.5, "rgba(255,240,200,0.6)");
      g.addColorStop(1, "rgba(255,240,200,0)");
      ctx.fillStyle = g;
      ctx.fillRect(p.x, p.y, p.w, p.h);
      ctx.restore();
    }
    say(p.line, "script", tall() ? 34 : 44, p.y + p.h + (tall() ? 48 : 50), clamp((since - 0.7) * 1.8), 1, Math.max(p.w * 1.05, stage.w * 0.8));
  }

  function glint(x: number, y: number, size: number, alpha: number) {
    ctx.globalCompositeOperation = "lighter";
    stamp(ctx, glow("#fff4d6", 0.2), x, y, size * 2.2, alpha * 0.7);
    ctx.globalAlpha = clamp(alpha);
    ctx.fillStyle = "#fffaf0";
    ctx.fillRect(x - size, y - 0.6, size * 2, 1.2);
    ctx.fillRect(x - 0.6, y - size, 1.2, size * 2);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
  }

  /** After midnight the three pictures hang on a string, where the party can see. */
  function drawString() {
    const k = easeOutCubic((since - 0.5) / 1);
    if (k <= 0) return;
    const { w, h } = stage;
    const portrait = tall();
    const span = Math.min(w * 0.94, 760);
    const y0 = ball.y + ball.r + h * (portrait ? 0.035 : 0.03) - (1 - k) * h * 0.5;
    const at = (u: number) => y0 + Math.sin(u * Math.PI) * h * 0.022;
    ctx.strokeStyle = "#e7c78f";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, y0 - 14);
    ctx.quadraticCurveTo(w / 2, y0 + h * 0.06, w, y0 - 14);
    ctx.stroke();
    const cell = span / 3;
    const maxH = h * (portrait ? 0.17 : 0.2);
    pictures.forEach((p, i) => {
      const s = Math.min((cell * 0.86) / p.w, maxH / p.h);
      const [pw, ph] = [p.w * s, p.h * s];
      ctx.save();
      ctx.translate(w / 2 + (i - 1) * cell, at((i + 0.5) / 3) + 6);
      ctx.rotate(Math.sin(clock * 1.7 + i * 2) * 0.035);
      ctx.fillStyle = "#fff8ea";
      ctx.fillRect(-pw / 2 - 5, 0, pw + 10, ph + 14);
      ctx.drawImage(p.canvas, -pw / 2, 5, pw, ph);
      ctx.fillStyle = "#c9803c";
      ctx.fillRect(-2.5, -7, 5, 14);
      ctx.restore();
    });
  }

  function drawWords() {
    const { h } = stage;
    const portrait = tall();
    const mid = h * (portrait ? 0.42 : 0.4);
    if (phase === "count" && count > 0) {
      const k = since - (COUNT_FROM - count);
      const pop = 1 + 0.5 * Math.pow(1 - clamp(k * 4), 3);
      say(String(count), "serif", Math.min(stage.w, h) * 0.42, mid, clamp(k * 9) * (1 - clamp((k - 0.75) * 4)), pop);
    }
    if (phase === "burst") {
      const a = clamp((since - 1) * 2.4) * (1 - clamp((since - 2.6) * 4));
      say("Midnight stopped halfway.", "script", portrait ? 38 : 56, mid, a);
    }
    if (phase === "words") {
      say(`So that was ${next - 1}.`, "script", portrait ? 44 : 64, mid - (portrait ? 56 : 46), clamp((since - 0.9) * 1.6));
      say("This is how it looked from where I stood.", "script", portrait ? 34 : 46, mid + (portrait ? 46 : 44), clamp((since - 2.2) * 1.4), 1, stage.w * 0.84);
    }
    if (phase === "midnight") {
      const y = h * (portrait ? 0.535 : 0.6);
      const k = clamp((since - 1.2) * 1.6);
      const pop = 1 + 0.12 * (1 - easeOutCubic(k));
      const wide = stage.w * (portrait ? 0.92 : 0.56);
      say(to ? `Happy ${next}, ${to}` : `Happy ${next}`, "script", portrait ? 52 : 68, y, k, pop, wide, "#ffe7a6");
    }
  }

  // --- Run -----------------------------------------------------------------

  layout();
  void Promise.all([ensureFont(`700 40px ${script}`), ensureFont(`italic 500 40px ${serif}`)]).then(() => {
    // Anything drawn before the fonts arrived used the fallback face.
    if (alive) layout();
  });
  sound.loadMusic(["roof-party-bed", "roof-frozen-bed", "roof-midnight"]);
  sound.playMusic("roof-party-bed", { fadeIn: 0.3 });
  io.hint("Tap to start the countdown");

  const press = () => {
    if (phase === "party") startCount();
    else if (phase === "found") release();
    else if (phase === "words") midnight();
  };

  return {
    frame(dt) {
      update(dt);
      const { w, h } = stage;
      ctx.fillStyle = "#1d1250";
      ctx.fillRect(0, 0, w, h);
      drawBack("skyline");
      ctx.globalCompositeOperation = "lighter";
      for (const b of blooms) stamp(ctx, glow(b.color, 0.2), b.x, b.y, Math.max(w, h) * 0.75, b.life * b.life * 0.4);
      ctx.globalCompositeOperation = "source-over";
      if (sparks.length) drawParticles(ctx, sparks, 4.5);
      drawBack("terrace");
      const whole = phase === "party" || phase === "count" ? 1
        : phase === "burst" ? 0
        : phase === "midnight" ? 1
        : pictures.reduce((sum, p) => sum + easeInOut(p.home), 0) / pictures.length;
      drawGuests();
      const lit = phase === "midnight" ? 1 : phase === "party" || phase === "count" ? 0.9 : phase === "burst" ? 1 - clamp(since) : 0;
      drawBeams(lit * (phase === "midnight" ? 1 : 0.6));
      drawSpots(lit);
      // Stopped time is cold and blue; the warmth comes back with the music.
      const cold = clamp(1 - flow) * (phase === "burst" ? clamp(since * 1.5) : 1);
      if (cold > 0.01) {
        ctx.globalAlpha = cold * (phase === "found" ? 0.5 : 0.3);
        ctx.fillStyle = "#141a6e";
        ctx.fillRect(0, 0, w, h);
        ctx.globalAlpha = 1;
      }
      drawBulbs(0.7 + 0.3 * flow);
      drawAir(false);
      if (phase === "midnight") drawString();
      drawBall(whole);
      // The picture being found goes on top of the other two.
      const order = [0, 1, 2].sort((a, b) => near(a) - near(b));
      for (const i of order) if (!(phase === "found" && i === current)) drawTiles(i);
      drawAir(true);
      if (phase === "found") drawTiles(current);
      ctx.drawImage(vignette, 0, 0, w, h);
      drawWords();
      if (flash > 0) {
        // Warm and short of white: a real flash is unkind to some eyes.
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = flash * 0.5;
        ctx.fillStyle = "#d98a3a";
        ctx.fillRect(0, 0, w, h);
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = "source-over";
      }
    },
    resize: layout,
    down(x, y) {
      if (phase === "midnight") {
        if (since > 1 && y < stage.h * 0.7) shell(x, y);
        return;
      }
      if (phase !== "frozen") return press();
      drag = { x, y, moved: 0 };
      walk = -1;
      push = { x: 0, y: 0 };
    },
    move(x, y, _e, pressed) {
      if (!pressed || !drag || phase !== "frozen") return;
      const unit = Math.min(stage.w, 620) * 0.8;
      // The view turns heavier near a picture, like a dial finding its notch.
      const i = closest();
      const weight = i < 0 ? 1 : lerp(0.4, 1, clamp(apart(i) / 0.34));
      const [dx, dy] = [((drag.x - x) / unit) * weight, ((drag.y - y) / unit) * weight];
      cam = { x: cam.x + dx, y: cam.y + dy };
      // Carried on for a moment after the finger lifts.
      push = { x: clamp(lerp(push.x, dx * 60, 0.3), -1.2, 1.2), y: clamp(lerp(push.y, dy * 60, 0.3), -1.2, 1.2) };
      drag = { x, y, moved: drag.moved + Math.hypot(dx, dy) };
    },
    up() {
      // A tap, not a drag: step towards the side they tapped.
      if (drag && drag.moved < 0.02 && phase === "frozen") {
        push = { x: ((drag.x / stage.w) * 2 - 1) * 1.1, y: ((drag.y / stage.h) * 2 - 1) * 0.8 };
      }
      drag = null;
    },
    key() {
      if (phase === "frozen") {
        // No pointer: each press walks to the next picture.
        walk = pictures.findIndex((p) => !p.found);
      } else if (phase === "midnight") shell(stage.w * (0.2 + Math.random() * 0.6), stage.h * 0.25);
      else press();
    },
    destroy() {
      alive = false;
      for (const img of photos) if (img) img.onload = null;
    },
  };
};
