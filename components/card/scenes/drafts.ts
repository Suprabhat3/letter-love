// Confession scene 1 — The Drafts.
//
// 2 a.m. A bedroom lit by fairy lights and one phone. On the phone, a chat
// with the recipient, and a message being typed… and deleted. And typed, and
// deleted. The counter under it says how many times. Every tap the recipient
// gives sends a little heart of courage into the send button; when it is full,
// the last draft goes, and the real line types itself — slowly, no hesitating.
// The recipient presses send for them. Delivered. Seen. Hearts.

import {
  clamp,
  drawParticles,
  easeInOut,
  easeOutCubic,
  glow,
  hashString,
  lerp,
  mulberry32,
  offscreen,
  stamp,
  stepParticles,
  type Particle,
  type SceneFactory,
} from "./engine";
import { PENTA, heartPath, shuffled } from "./loveKit";
import { painting } from "./paintedOpening";

const SANS = `system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif`;
const COURAGE = 4;
const PINK = "#ff5c8f";
const PINK_HI = "#ff8fb1";

/** The phone-shaped hole in the hands paintings, in image pixels. */
const HOLE = { x: 600, y: 420, w: 800, h: 1640 };
/** How long the room takes to warm into its "after send" light. */
const AFTER_FADE = 1.2;

/** Openers that never made it. Shuffled per card. */
const DRAFTS = [
  "hey",
  "hey, you up?",
  "okay random question",
  "so I was thinking about you and",
  "this is going to sound weird but",
  "never mind, it's nothing",
  "can I tell you something?",
  "I don't know how to say this",
  "haha ignore that",
  "sun, ek baat bolni thi",
  "you know how we always",
  "okay don't laugh",
];

/** The conversation from earlier tonight, already on the screen. */
const EARLIER: { text: string; mine: boolean }[] = [
  { text: "okay I'm sleeping now", mine: false },
  { text: "goodnight!", mine: true },
  { text: "gn :)", mine: false },
];

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface Msg {
  text: string;
  mine: boolean;
  lines: string[];
  w: number;
  h: number;
}

interface Heart {
  x: number;
  y: number;
  /** Flight target, for courage hearts; NaN for free-floating ones. */
  tx: number;
  ty: number;
  fx: number;
  fy: number;
  vx: number;
  vy: number;
  t0: number;
  life: number;
  size: number;
  color: string;
  rot: number;
}

interface Bulb {
  x: number;
  y: number;
  color: string;
  phase: number;
  speed: number;
}

function rr(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const k = Math.min(r, w / 2, h / 2);
  c.beginPath();
  c.moveTo(x + k, y);
  c.arcTo(x + w, y, x + w, y + h, k);
  c.arcTo(x + w, y + h, x, y + h, k);
  c.arcTo(x, y + h, x, y, k);
  c.arcTo(x, y, x + w, y, k);
  c.closePath();
}

export const createDrafts: SceneFactory = (stage, io) => {
  const { ctx } = stage;
  const rand = mulberry32(hashString(`${io.seed}:drafts`));
  const to = io.to.trim();
  const drafts = shuffled(DRAFTS, rand);
  const finalText = to ? `Okay. No more drafts. ${to}, I like you.` : "Okay. No more drafts. I like you.";

  let w = 0;
  let h = 0;
  /** The procedural bedroom: only a stand-in until the paintings arrive. */
  let room: HTMLCanvasElement | null = null;
  const plates = {
    wide: painting("drafts/room-wide"),
    tall: painting("drafts/room-tall"),
    afterWide: painting("drafts/room-after-wide"),
    afterTall: painting("drafts/room-after-tall"),
  };
  const hands = painting("drafts/hands");
  const still =
    typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  let phoneImg: HTMLCanvasElement;
  let bulbs: Bulb[] = [];

  // Phone geometry.
  let phone: Box = { x: 0, y: 0, w: 0, h: 0 };
  let scr: Box = { x: 0, y: 0, w: 0, h: 0 };
  let scrR = 0;
  let U = 1;
  let chatTop = 0;
  let kbTop = 0;
  let fs = 14;
  const keys = new Map<string, Box>();
  let send = { x: 0, y: 0, r: 0 };
  let glare: CanvasGradient | null = null;

  let earlier: Msg[] = [];
  let sentMsg: Msg | null = null;

  // Typing.
  let phase: "drafting" | "final" | "ready" | "sending" | "done" = "drafting";
  let mode: "gap" | "typing" | "hold" | "erasing" = "gap";
  let modeT = 1.6;
  let erased = 0;
  let typed = "";
  let target = drafts[0];
  let draftIdx = 0;
  let deleted = 6;
  const flashes = new Map<string, number>();

  let courage = 0;
  let courageShown = 0;
  let lastTap = -1;
  let readyT = Infinity;
  let sendT = Infinity;
  let seenDone = false;
  let wiggleT = -10;
  let sendTipped = false;
  let tapTipped = false;
  let time = 0;
  let heartAcc = 0;

  const hearts: Heart[] = [];
  const sparks: Particle[] = [];

  const font = (px: number, weight = 400) => `${weight} ${px}px ${SANS}`;

  function wrap(text: string, maxW: number, f: string): string[] {
    const probe = offscreen(4, 4).ctx;
    probe.font = f;
    const words = text.split(" ");
    const lines: string[] = [];
    let line = "";
    for (const word of words) {
      const next = line ? `${line} ${word}` : word;
      if (probe.measureText(next).width > maxW && line) {
        lines.push(line);
        line = word;
      } else line = next;
    }
    if (line) lines.push(line);
    return lines;
  }

  function makeMsg(text: string, mine: boolean): Msg {
    const maxW = scr.w * 0.7 - U * 8;
    const lines = wrap(text, maxW, font(fs));
    const probe = offscreen(4, 4).ctx;
    probe.font = font(fs);
    const tw = Math.max(...lines.map((l) => probe.measureText(l).width));
    return { text, mine, lines, w: tw + U * 8, h: lines.length * fs * 1.32 + U * 5 };
  }

  // -------------------------------------------------------------------------
  // The room
  // -------------------------------------------------------------------------

  function buildRoom() {
    const { dpr } = stage;
    const { canvas, ctx: c } = offscreen(w, h, dpr);
    const r = mulberry32(hashString(`${io.seed}:room`));

    // The wall, dark indigo, warmer near the floor.
    const wall = c.createLinearGradient(0, 0, 0, h);
    wall.addColorStop(0, "#0a0c24");
    wall.addColorStop(0.55, "#131540");
    wall.addColorStop(1, "#22163a");
    c.fillStyle = wall;
    c.fillRect(0, 0, w, h);

    // A lamp somewhere off to the left, warming the wall.
    const lamp = c.createRadialGradient(w * 0.06, h * 0.72, 0, w * 0.06, h * 0.72, Math.max(w, h) * 0.55);
    lamp.addColorStop(0, "rgba(255,170,110,0.32)");
    lamp.addColorStop(0.4, "rgba(255,140,120,0.1)");
    lamp.addColorStop(1, "rgba(255,140,120,0)");
    c.fillStyle = lamp;
    c.fillRect(0, 0, w, h);

    // The window: a night sky, a crescent moon, the sheer curtains.
    const ww = clamp(w * 0.3, 130, 330);
    const wh = ww * 1.2;
    const wx = w > h ? w * 0.8 - ww / 2 : w - ww * 0.82;
    const wy = h * 0.1;
    const sky = c.createLinearGradient(0, wy, 0, wy + wh);
    sky.addColorStop(0, "#141c4f");
    sky.addColorStop(1, "#2b2a63");
    c.fillStyle = sky;
    c.fillRect(wx, wy, ww, wh);
    for (let i = 0; i < 40; i++) {
      c.globalAlpha = 0.3 + r() * 0.6;
      c.fillStyle = "#fff";
      const s = r() < 0.15 ? 1.6 : 1;
      c.fillRect(wx + r() * ww, wy + r() * wh * 0.8, s, s);
    }
    c.globalAlpha = 1;
    // Distant city lights low in the window.
    for (let i = 0; i < 26; i++) {
      const bx = wx + r() * ww;
      const bh = wh * (0.06 + r() * 0.16);
      c.fillStyle = "#0d1033";
      c.fillRect(bx, wy + wh - bh, ww * (0.06 + r() * 0.08), bh);
      if (r() < 0.6) {
        c.fillStyle = r() < 0.5 ? "rgba(255,210,140,0.8)" : "rgba(255,180,200,0.7)";
        c.fillRect(bx + 2, wy + wh - bh + 3 + r() * bh * 0.5, 2, 2);
      }
    }
    // Moon.
    const mx = wx + ww * 0.68;
    const my = wy + wh * 0.26;
    const mr = ww * 0.09;
    c.globalCompositeOperation = "lighter";
    c.drawImage(glow("#cfd8ff", 0.2), mx - mr * 6, my - mr * 6, mr * 12, mr * 12);
    c.globalCompositeOperation = "source-over";
    const moon = offscreen(mr * 2 + 4, mr * 2 + 4, dpr);
    moon.ctx.fillStyle = "#fff6dc";
    moon.ctx.beginPath();
    moon.ctx.arc(mr + 2, mr + 2, mr, 0, Math.PI * 2);
    moon.ctx.fill();
    moon.ctx.globalCompositeOperation = "destination-out";
    moon.ctx.beginPath();
    moon.ctx.arc(mr + 2 + mr * 0.5, mr + 2 - mr * 0.25, mr * 0.92, 0, Math.PI * 2);
    moon.ctx.fill();
    c.drawImage(moon.canvas, mx - mr - 2, my - mr - 2, mr * 2 + 4, mr * 2 + 4);
    // Frame and mullions.
    c.strokeStyle = "#0b0b22";
    c.lineWidth = 7;
    c.strokeRect(wx, wy, ww, wh);
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(wx + ww / 2, wy);
    c.lineTo(wx + ww / 2, wy + wh);
    c.moveTo(wx, wy + wh * 0.45);
    c.lineTo(wx + ww, wy + wh * 0.45);
    c.stroke();
    // Sill.
    c.fillStyle = "#1a1838";
    c.fillRect(wx - 10, wy + wh, ww + 20, 9);
    // Sheer curtains, blush in the fairy light.
    for (const side of [-1, 1]) {
      const cx0 = side < 0 ? wx - ww * 0.12 : wx + ww * 0.82;
      const cg = c.createLinearGradient(cx0, 0, cx0 + ww * 0.3, 0);
      cg.addColorStop(0, "rgba(240,170,200,0.05)");
      cg.addColorStop(0.5, "rgba(240,170,200,0.2)");
      cg.addColorStop(1, "rgba(240,170,200,0.05)");
      c.fillStyle = cg;
      c.beginPath();
      c.moveTo(cx0, wy - 14);
      c.lineTo(cx0 + ww * 0.3, wy - 14);
      c.quadraticCurveTo(cx0 + ww * (side < 0 ? 0.2 : 0.1), wy + wh * 0.7, cx0 + ww * (side < 0 ? 0.26 : 0.04), wy + wh + 30);
      c.lineTo(cx0 + ww * (side < 0 ? 0.0 : 0.3), wy + wh + 30);
      c.closePath();
      c.fill();
    }

    // Fairy lights: a sagging wire across the top of the wall, with polaroids
    // pegged to it.
    bulbs = [];
    const y0 = h * 0.055;
    const y1 = h * 0.075;
    const sag = h * 0.09;
    const wireY = (x: number) => {
      const u = x / w;
      return lerp(y0, y1, u) + sag * Math.sin(Math.PI * u);
    };
    c.strokeStyle = "rgba(30,24,40,0.9)";
    c.lineWidth = 1.2;
    c.beginPath();
    for (let x = -10; x <= w + 10; x += 8) {
      if (x === -10) c.moveTo(x, wireY(x));
      else c.lineTo(x, wireY(x));
    }
    c.stroke();
    const step = clamp(w / 22, 26, 44);
    const colors = ["#ffd08a", "#ff9fc0", "#fff1c9", "#ffb38a"];
    for (let x = step / 2; x < w; x += step) {
      bulbs.push({ x, y: wireY(x) + 5, color: colors[Math.floor(r() * colors.length)], phase: r() * 6, speed: 0.8 + r() * 1.6 });
    }
    // Polaroids, off to the sides where the phone won't cover them.
    const pw = clamp(w * 0.07, 34, 70);
    const spots = w > h ? [0.07, 0.18, 0.29] : [0.07, 0.93];
    for (const u of spots) {
      const x = w * u;
      const y = wireY(x) + 4;
      const rot = (r() - 0.5) * 0.3;
      c.save();
      c.translate(x, y);
      c.rotate(rot);
      c.fillStyle = "rgba(0,0,0,0.35)";
      c.fillRect(-pw / 2 + 2, 3, pw, pw * 1.18);
      c.fillStyle = "#efe9df";
      c.fillRect(-pw / 2, 0, pw, pw * 1.18);
      const pg = c.createLinearGradient(0, 0, 0, pw);
      const hue = [
        ["#f6b2c3", "#7d5fa8"],
        ["#ffcf9a", "#d9708f"],
        ["#9fd0ff", "#5a6fc0"],
        ["#c5f0c9", "#5f9e86"],
      ][Math.floor(r() * 4)];
      pg.addColorStop(0, hue[0]);
      pg.addColorStop(1, hue[1]);
      c.fillStyle = pg;
      c.fillRect(-pw / 2 + pw * 0.08, pw * 0.08, pw * 0.84, pw * 0.84);
      // Two little silhouettes, or a sunset: just shapes, tinted.
      c.fillStyle = "rgba(30,20,50,0.45)";
      c.beginPath();
      c.arc(-pw * 0.12, pw * 0.56, pw * 0.1, 0, Math.PI * 2);
      c.arc(pw * 0.14, pw * 0.58, pw * 0.09, 0, Math.PI * 2);
      c.fill();
      c.fillRect(-pw * 0.24, pw * 0.66, pw * 0.5, pw * 0.26);
      c.fillStyle = "#c8a46b";
      c.fillRect(-3, -5, 6, 9);
      c.restore();
    }

    // The bed: a duvet in soft folds along the bottom.
    const bedY = h * 0.82;
    const duvet = c.createLinearGradient(0, bedY, 0, h);
    duvet.addColorStop(0, "#3a2a5e");
    duvet.addColorStop(1, "#1d1533");
    c.fillStyle = duvet;
    c.beginPath();
    c.moveTo(0, bedY + 10);
    for (let x = 0; x <= w; x += w / 6) {
      c.quadraticCurveTo(x + w / 12, bedY - 14 + r() * 18, x + w / 6, bedY + r() * 16);
    }
    c.lineTo(w, h);
    c.lineTo(0, h);
    c.closePath();
    c.fill();
    c.strokeStyle = "rgba(200,170,255,0.12)";
    c.lineWidth = 2;
    for (let i = 0; i < 5; i++) {
      const fx = r() * w;
      c.beginPath();
      c.moveTo(fx, bedY + 20 + r() * 20);
      c.quadraticCurveTo(fx + 40, bedY + 40 + r() * 30, fx + 20 + r() * 60, h);
      c.stroke();
    }
    // A pillow in the corner.
    c.fillStyle = "#e8dcf0";
    c.globalAlpha = 0.18;
    c.beginPath();
    c.ellipse(w * 0.1, bedY + 4, clamp(w * 0.14, 50, 150), 26, -0.08, 0, Math.PI * 2);
    c.fill();
    c.globalAlpha = 1;

    // Vignette.
    const v = c.createRadialGradient(w / 2, h * 0.5, Math.min(w, h) * 0.3, w / 2, h * 0.5, Math.max(w, h) * 0.8);
    v.addColorStop(0, "rgba(0,0,0,0)");
    v.addColorStop(1, "rgba(0,0,10,0.55)");
    c.fillStyle = v;
    c.fillRect(0, 0, w, h);
    room = canvas;
  }

  // -------------------------------------------------------------------------
  // The phone
  // -------------------------------------------------------------------------

  function buildPhone() {
    const { dpr } = stage;
    const { canvas, ctx: c } = offscreen(w, h, dpr);

    // Body, with a thin lit rim.
    // Matches the 88 px corner of the phone-shaped hole in the hands painting.
    const R = phone.w * 0.11;
    rr(c, phone.x, phone.y, phone.w, phone.h, R);
    const body = c.createLinearGradient(phone.x, 0, phone.x + phone.w, 0);
    body.addColorStop(0, "#2a2b38");
    body.addColorStop(0.5, "#16161e");
    body.addColorStop(1, "#2a2b38");
    c.fillStyle = body;
    c.fill();
    c.strokeStyle = "rgba(200,205,255,0.25)";
    c.lineWidth = 1.2;
    c.stroke();

    // Screen.
    rr(c, scr.x, scr.y, scr.w, scr.h, scrR);
    c.fillStyle = "#0b0b12";
    c.fill();
    c.save();
    rr(c, scr.x, scr.y, scr.w, scr.h, scrR);
    c.clip();

    // A faint wallpaper in the chat: hearts and dots, barely there.
    c.globalAlpha = 0.05;
    c.fillStyle = "#ff8fb1";
    for (let yy = scr.y, row = 0; yy < kbTop; yy += U * 14, row++) {
      for (let xx = scr.x + (row % 2) * U * 7; xx < scr.x + scr.w; xx += U * 14) {
        heartPath(c, xx, yy, U * 2.2, 24);
        c.fill();
      }
    }
    c.globalAlpha = 1;

    // Status bar.
    c.fillStyle = "rgba(255,255,255,0.85)";
    c.font = font(U * 3.6, 600);
    c.textBaseline = "middle";
    c.textAlign = "left";
    const sbY = scr.y + U * 4.5;
    c.fillText("2:13", scr.x + U * 7, sbY);
    // Notch.
    rr(c, scr.x + scr.w / 2 - U * 12, scr.y + U * 1.6, U * 24, U * 6, U * 3);
    c.fillStyle = "#000";
    c.fill();
    // Battery, low (of course).
    const bx = scr.x + scr.w - U * 14;
    c.strokeStyle = "rgba(255,255,255,0.7)";
    c.lineWidth = 1;
    c.strokeRect(bx, sbY - U * 1.6, U * 6.5, U * 3.2);
    c.fillStyle = "#ff6b6b";
    c.fillRect(bx + 1, sbY - U * 1.6 + 1, U * 1.6, U * 3.2 - 2);
    c.fillStyle = "rgba(255,255,255,0.7)";
    c.fillRect(bx + U * 6.5, sbY - U * 0.7, U * 0.8, U * 1.4);

    // Header: avatar, name, "online".
    const hy = scr.y + U * 9;
    const hh = U * 14;
    c.fillStyle = "rgba(255,255,255,0.04)";
    c.fillRect(scr.x, hy, scr.w, hh);
    c.fillStyle = "rgba(255,255,255,0.08)";
    c.fillRect(scr.x, hy + hh, scr.w, 1);
    c.strokeStyle = "rgba(255,255,255,0.7)";
    c.lineWidth = 1.6;
    c.beginPath();
    c.moveTo(scr.x + U * 6, hy + hh / 2 - U * 2.2);
    c.lineTo(scr.x + U * 3.8, hy + hh / 2);
    c.lineTo(scr.x + U * 6, hy + hh / 2 + U * 2.2);
    c.stroke();
    const ax = scr.x + U * 14;
    const ay = hy + hh / 2;
    const ar = U * 4.6;
    const ag = c.createLinearGradient(ax - ar, ay - ar, ax + ar, ay + ar);
    ag.addColorStop(0, "#ffb3c8");
    ag.addColorStop(1, "#b56cff");
    c.fillStyle = ag;
    c.beginPath();
    c.arc(ax, ay, ar, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "#fff";
    c.textAlign = "center";
    c.font = font(U * 4.4, 700);
    c.fillText((to[0] ?? "♡").toUpperCase(), ax, ay + 0.5);
    c.textAlign = "left";
    c.font = font(U * 4.4, 600);
    c.fillStyle = "#fff";
    let label = to || "them";
    while (label.length > 3 && c.measureText(label).width > scr.w * 0.5) label = label.slice(0, -2);
    if (label !== (to || "them")) label += "…";
    c.fillText(label, ax + ar + U * 3, ay - U * 1.8);
    c.font = font(U * 3.2);
    c.fillStyle = "#6ee7a8";
    c.fillText("online", ax + ar + U * 3, ay + U * 2.6);

    // Keyboard.
    c.fillStyle = "#1a1a22";
    c.fillRect(scr.x, kbTop, scr.w, scr.y + scr.h - kbTop);
    c.textAlign = "center";
    for (const [k, b] of keys) {
      rr(c, b.x, b.y, b.w, b.h, U * 1.4);
      c.fillStyle = k.length === 1 && k !== " " ? "#3a3a46" : "#2b2b35";
      c.fill();
      c.fillStyle = "rgba(255,255,255,0.88)";
      c.font = font(k.length === 1 ? U * 4.4 : U * 3.4, 400);
      const glyph = k === " " ? "space" : k === "⌫" ? "⌫" : k === "⇧" ? "⇧" : k;
      c.fillText(glyph, b.x + b.w / 2, b.y + b.h / 2 + 0.5);
    }
    // Home indicator.
    rr(c, scr.x + scr.w / 2 - U * 16, scr.y + scr.h - U * 2.8, U * 32, U * 1.2, U);
    c.fillStyle = "rgba(255,255,255,0.6)";
    c.fill();
    c.restore();

    // Side buttons.
    c.fillStyle = "#2a2b38";
    c.fillRect(phone.x - 2.5, phone.y + phone.h * 0.18, 3, phone.h * 0.07);
    c.fillRect(phone.x - 2.5, phone.y + phone.h * 0.28, 3, phone.h * 0.07);
    c.fillRect(phone.x + phone.w - 0.5, phone.y + phone.h * 0.24, 3, phone.h * 0.1);
    phoneImg = canvas;

    glare = ctx.createLinearGradient(scr.x, scr.y, scr.x + scr.w, scr.y + scr.h * 0.6);
    glare.addColorStop(0, "rgba(255,255,255,0.07)");
    glare.addColorStop(0.35, "rgba(255,255,255,0.02)");
    glare.addColorStop(0.36, "rgba(255,255,255,0)");
    glare.addColorStop(1, "rgba(255,255,255,0)");
  }

  function layout() {
    w = stage.w;
    h = stage.h;
    // Everything on the screen is sized from its width (U), and the header,
    // chat, input and keyboard need a screen about 1.9× as tall as it is wide.
    // So the width follows the height available: in a short, wide window
    // (a framed scene, a laptop) the phone gets narrower, never squatter,
    // which is what pushed the messages up under the header.
    const PW = Math.min(w * 0.84, 330, (h * 0.7) / 1.9);
    const PH = Math.min(h * 0.7, PW * 2.05);
    phone = { x: w / 2 - PW / 2, y: h * 0.505 - PH / 2, w: PW, h: PH };
    const bezel = PW * 0.035;
    scr = { x: phone.x + bezel, y: phone.y + bezel, w: PW - bezel * 2, h: PH - bezel * 2 };
    scrR = PW * 0.08;
    U = scr.w / 100;
    fs = clamp(U * 4.4, 11, 15);
    chatTop = scr.y + U * 23;

    // Keyboard: three letter rows and a bottom row.
    const pad = U * 1.2;
    const kg = U * 1.4;
    const kh = U * 10;
    const kgy = U * 2.4;
    const kw = (scr.w - pad * 2 - kg * 9) / 10;
    const bottom = scr.y + scr.h - U * 5;
    kbTop = bottom - kh * 4 - kgy * 4.5;
    keys.clear();
    const rowY = (i: number) => kbTop + kgy * 1.2 + i * (kh + kgy);
    const row = (letters: string, i: number) => {
      const total = letters.length * kw + (letters.length - 1) * kg;
      let x = scr.x + (scr.w - total) / 2;
      for (const k of letters) {
        keys.set(k, { x, y: rowY(i), w: kw, h: kh });
        x += kw + kg;
      }
    };
    row("qwertyuiop", 0);
    row("asdfghjkl", 1);
    row("zxcvbnm", 2);
    const sw = kw * 1.35;
    keys.set("⇧", { x: scr.x + pad, y: rowY(2), w: sw, h: kh });
    keys.set("⌫", { x: scr.x + scr.w - pad - sw, y: rowY(2), w: sw, h: kh });
    const side = kw * 2.3;
    keys.set("123", { x: scr.x + pad, y: rowY(3), w: side, h: kh });
    keys.set(" ", { x: scr.x + pad + side + kg, y: rowY(3), w: scr.w - pad * 2 - side * 2 - kg * 2, h: kh });
    keys.set("return", { x: scr.x + scr.w - pad - side, y: rowY(3), w: side, h: kh });

    earlier = EARLIER.map((m) => makeMsg(m.text, m.mine));
    if (sentMsg) sentMsg = makeMsg(sentMsg.text, true);
    room = null;
    buildPhone();
  }

  layout();
  io.hint("It's 2 a.m. Someone's been trying to text you…");

  // -------------------------------------------------------------------------

  function flash(ch: string) {
    const k = ch === " " ? " " : ch === "⌫" ? "⌫" : ch.toLowerCase();
    if (keys.has(k)) flashes.set(k, time);
    else if (ch !== ch.toLowerCase()) flashes.set("⇧", time);
    else flashes.set("123", time);
  }

  function sparkle(x: number, y: number, n: number, spread = 90) {
    for (let i = 0; i < n; i++) {
      const a = rand() * Math.PI * 2;
      const s = spread * (0.3 + rand() * 0.7);
      sparks.push({
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s - 20,
        life: 0.5 + rand() * 0.6,
        max: 1.1,
        color: rand() < 0.5 ? PINK_HI : rand() < 0.5 ? "#ffd3e0" : "#ffffff",
        size: 1.4 + rand() * 1.2,
        drag: 0.93,
        gravity: 20,
        twinkle: true,
      });
    }
  }

  function floatHeart(x: number, y: number, big = false) {
    hearts.push({
      x,
      y,
      tx: NaN,
      ty: NaN,
      fx: x,
      fy: y,
      vx: (rand() - 0.5) * 60,
      vy: -(60 + rand() * 80),
      t0: time,
      life: 2.2 + rand() * 1.4,
      size: (big ? 14 : 8) + rand() * 8,
      color: [PINK, PINK_HI, "#ffc2d4", "#ff3f7a"][Math.floor(rand() * 4)],
      rot: (rand() - 0.5) * 0.6,
    });
  }

  function giveCourage(x: number, y: number) {
    if (time - lastTap < 0.22) return;
    lastTap = time;
    courage++;
    io.sound.note(PENTA[Math.min(PENTA.length - 1, 2 + courage)], 0.08);
    sparkle(x, y, 10, 60);
    hearts.push({
      x,
      y,
      tx: send.x,
      ty: send.y,
      fx: x,
      fy: y,
      vx: 0,
      vy: 0,
      t0: time,
      life: 0.8,
      size: 16,
      color: PINK,
      rot: 0,
    });
    if (courage < COURAGE) {
      io.hint(courage === 1 ? `That helped. Keep going — ${courage} of ${COURAGE} 💗` : `${courage} of ${COURAGE}… almost brave enough`);
    } else {
      phase = "final";
      io.hint("That's it. No more drafts…");
      // Whatever is in the box goes, fast; then the real thing.
      if (mode === "gap") {
        target = finalText;
        modeT = 0.6;
      } else {
        mode = "erasing";
        modeT = 0.2;
      }
    }
  }

  function press() {
    if (phase !== "ready") return;
    phase = "sending";
    sendT = time;
    sentMsg = makeMsg(finalText, true);
    typed = "";
    io.sound.sent();
    io.hint("");
    sparkle(send.x, send.y, 22, 110);
  }

  function step(dt: number) {
    modeT -= dt;
    let guard = 0;
    while (modeT <= 0 && guard++ < 6) {
      if (mode === "gap") {
        mode = "typing";
        modeT += 0.05;
      } else if (mode === "typing") {
        if (typed.length >= target.length) break;
        const ch = target[typed.length];
        typed += ch;
        flash(ch);
        io.sound.key(phase === "final" ? 0.06 : 0.045);
        if (typed.length >= target.length) {
          if (target === finalText) {
            phase = "ready";
            readyT = time;
            io.sound.twinkle(784);
            io.hint("It's written. Press send for them ✨");
            break;
          }
          mode = "hold";
          modeT += 0.8 + rand() * 0.9;
        } else if (target === finalText) {
          // The real one types steadily: no second thoughts.
          modeT += ch === " " ? 0.13 : 0.075;
        } else {
          const hesitate = rand() < 0.07 ? 3.5 : 1;
          modeT += (ch === " " ? 0.12 + rand() * 0.16 : 0.05 + rand() * 0.07) * hesitate;
        }
      } else if (mode === "hold") {
        mode = "erasing";
        erased = 0;
        modeT += 0.05;
      } else {
        typed = typed.slice(0, -1);
        erased++;
        flash("⌫");
        if (erased % 2) io.sound.erase();
        // A held backspace speeds up, the way a real one does.
        modeT += Math.max(0.028, 0.12 - erased * 0.012);
        if (!typed) {
          deleted++;
          draftIdx++;
          mode = "gap";
          modeT += phase === "final" ? 0.7 : 0.55 + rand() * 0.6;
          target = phase === "final" ? finalText : drafts[draftIdx % drafts.length];
        }
      }
    }
  }

  // -------------------------------------------------------------------------

  function drawBubble(m: Msg, x: number, y: number, alpha = 1) {
    ctx.globalAlpha = alpha;
    rr(ctx, x, y, m.w, m.h, U * 4.2);
    if (m.mine) {
      const g = ctx.createLinearGradient(x, y, x, y + m.h);
      g.addColorStop(0, "#ff7aa2");
      g.addColorStop(1, "#ec4f86");
      ctx.fillStyle = g;
    } else {
      ctx.fillStyle = "#26262f";
    }
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.font = font(fs);
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    m.lines.forEach((line, i) => ctx.fillText(line, x + U * 4, y + U * 2.5 + fs * 1.32 * (i + 0.5)));
    ctx.globalAlpha = 1;
  }

  /** A room painting, cover-fitted with a little overscan and a slow drift. */
  function drawPlate(image: HTMLImageElement, t: number, alpha: number) {
    const scale = Math.max(w / image.naturalWidth, h / image.naturalHeight) * 1.04;
    const pw = image.naturalWidth * scale;
    const ph = image.naturalHeight * scale;
    const dx = still ? 0 : Math.sin(t * 0.07) * 0.7;
    const dy = still ? 0 : Math.sin(t * 0.053 + 0.8) * 0.7;
    ctx.globalAlpha = alpha;
    ctx.drawImage(image, ((w - pw) / 2) * (1 + dx), ((h - ph) / 2) * (1 + dy), pw, ph);
    ctx.globalAlpha = 1;
  }

  /**
   * The hands, placed so the painting's phone-shaped hole lands exactly on the
   * phone. When the phone is a little squatter than the hole (short windows),
   * the painting gives up a few percent of height rather than leave a gap.
   *
   * It is one seamless painting drawn twice: behind the phone, then again
   * clipped to the phone, where only the thumb tips over the bezel have any
   * pixels. The same pixels in the same place leave no seam.
   */
  function drawHands(pass: "behind" | "front") {
    if (!hands.naturalWidth) return;
    const sx = phone.w / HOLE.w;
    const sy = phone.h / HOLE.h;
    ctx.save();
    if (pass === "front") {
      ctx.beginPath();
      ctx.roundRect(phone.x, phone.y, phone.w, phone.h, phone.w * 0.11);
      ctx.clip();
    }
    ctx.drawImage(
      hands,
      phone.x - HOLE.x * sx,
      phone.y - HOLE.y * sy,
      hands.naturalWidth * sx,
      hands.naturalHeight * sy,
    );
    ctx.restore();
  }

  function frame(dt: number, t: number) {
    time = t;
    const { dpr } = stage;
    if (phase === "drafting" || phase === "final") step(dt);

    if (phase === "drafting" && !tapTipped && t > 3.4) {
      tapTipped = true;
      io.hint("Tap the phone to give them courage 💗");
    }
    if (phase === "ready" && !sendTipped && time - readyT > 6) {
      sendTipped = true;
      io.hint("Tap the pink send button →");
    }
    if (phase === "sending" && !seenDone && time - sendT > 2.1) {
      seenDone = true;
      io.sound.swell();
      for (let i = 0; i < 26; i++) floatHeart(scr.x + scr.w * (0.25 + rand() * 0.6), chatTop + (kbTop - chatTop) * 0.6, true);
    }
    if (phase === "sending" && time - sendT > 3) {
      phase = "done";
      io.finale();
      io.hint("Tap anywhere to send them hearts");
    }

    // --- Room --------------------------------------------------------------
    const tall = w / h < 0.9;
    const plate = tall ? plates.tall : plates.wide;
    const painted = plate.naturalWidth > 0;
    if (painted) {
      drawPlate(plate, t, 1);
      const afterPlate = tall ? plates.afterTall : plates.afterWide;
      const warm = easeInOut(clamp((time - sendT) / AFTER_FADE));
      if (warm > 0 && afterPlate.naturalWidth) drawPlate(afterPlate, t, warm);
    } else {
      if (!room) buildRoom();
      ctx.drawImage(room!, 0, 0, w, h);
      ctx.globalCompositeOperation = "lighter";
      for (const b of bulbs) {
        const tw = 0.65 + 0.35 * Math.sin(t * b.speed + b.phase);
        stamp(ctx, glow(b.color, 0.25), b.x, b.y, 34, 0.55 * tw);
      }
      ctx.globalCompositeOperation = "source-over";
    }

    // The phone and the hands holding it share one slow, barely-there sway.
    // Taps are tested against the unswayed rects; at ≤1.2 px that is invisible.
    ctx.save();
    drawHands("behind");

    ctx.globalCompositeOperation = "lighter";
    // The phone's light on everything around it, hands included. The painted
    // room already carries a soft screen glow, so the stamp is lighter there.
    const lit = (phase === "sending" || phase === "done" ? 1.25 : 1) * (painted ? 0.75 : 1);
    stamp(ctx, glow("#9fb2ff", 0.15), w / 2, phone.y + phone.h * 0.45, phone.h * 2.1, 0.22 * lit);
    if (phase === "done") stamp(ctx, glow(PINK, 0.15), w / 2, phone.y + phone.h * 0.4, phone.h * 1.8, 0.16 + 0.04 * Math.sin(t * 2));
    ctx.globalCompositeOperation = "source-over";
    if (!painted) {
      for (const b of bulbs) {
        ctx.fillStyle = b.color;
        ctx.beginPath();
        ctx.arc(b.x, b.y, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // --- Phone ---------------------------------------------------------------
    ctx.drawImage(phoneImg, 0, 0, w, h);
    ctx.save();
    rr(ctx, scr.x, scr.y, scr.w, kbTop - scr.y, scrR);
    ctx.clip();

    // Input bar: grows with the text, up to three lines.
    const inFont = font(fs);
    const inMaxW = scr.w - U * 26;
    const inLines = typed ? wrap(typed, inMaxW, inFont).slice(-3) : [""];
    const lineH = fs * 1.3;
    const inH = Math.max(U * 10, inLines.length * lineH + U * 4.6);
    const inY = kbTop - U * 3 - inH;
    const inX = scr.x + U * 4;
    const inW = scr.w - U * 18;
    rr(ctx, inX, inY, inW, inH, U * 5);
    ctx.fillStyle = "#1c1c25";
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.12)";
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.font = inFont;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    if (typed) {
      ctx.fillStyle = "#f4f4f8";
      inLines.forEach((l, i) => ctx.fillText(l, inX + U * 4, inY + U * 2.3 + lineH * (i + 0.5)));
    } else {
      ctx.fillStyle = "rgba(255,255,255,0.35)";
      ctx.fillText("Message", inX + U * 4, inY + inH / 2);
    }
    // Caret.
    if (phase !== "sending" && phase !== "done" && Math.floor(t * 1.9) % 2 === 0) {
      const last = inLines[inLines.length - 1];
      const cx = inX + U * 4 + ctx.measureText(last).width + 1.5;
      const cy = typed ? inY + U * 2.3 + lineH * (inLines.length - 0.5) : inY + inH / 2;
      ctx.fillStyle = PINK_HI;
      ctx.fillRect(cx, cy - fs * 0.6, 1.6, fs * 1.2);
    }

    // Send button, with the courage ring around it.
    send = { x: scr.x + scr.w - U * 7.5, y: inY + inH - U * 5, r: U * 4.6 };
    const ready = phase === "ready";
    const wig = Math.sin((time - wiggleT) * 40) * Math.max(0, 1 - (time - wiggleT) / 0.4) * 3;
    const bump = ready ? 1 + 0.08 * Math.sin(t * 5) : 1;
    courageShown += (Math.min(courage, COURAGE) - courageShown) * (1 - Math.pow(0.002, dt));
    if (ready) {
      ctx.globalCompositeOperation = "lighter";
      stamp(ctx, glow(PINK, 0.2), send.x, send.y, send.r * 7 * bump, 0.5);
      ctx.globalCompositeOperation = "source-over";
    }
    ctx.beginPath();
    ctx.arc(send.x + wig, send.y, send.r * bump, 0, Math.PI * 2);
    ctx.fillStyle = typed && phase !== "drafting" ? PINK : typed ? "#5a3b4a" : "#2c2c36";
    ctx.fill();
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 1.8;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(send.x + wig, send.y + send.r * 0.45);
    ctx.lineTo(send.x + wig, send.y - send.r * 0.45);
    ctx.moveTo(send.x + wig - send.r * 0.38, send.y - send.r * 0.08);
    ctx.lineTo(send.x + wig, send.y - send.r * 0.45);
    ctx.lineTo(send.x + wig + send.r * 0.38, send.y - send.r * 0.08);
    ctx.stroke();
    if (phase === "drafting" || phase === "final") {
      ctx.strokeStyle = "rgba(255,255,255,0.12)";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(send.x, send.y, send.r + 4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = PINK_HI;
      ctx.beginPath();
      ctx.arc(send.x, send.y, send.r + 4, -Math.PI / 2, -Math.PI / 2 + (courageShown / COURAGE) * Math.PI * 2);
      ctx.stroke();
    }
    if (ready) {
      const ph = (t * 1.1) % 1;
      ctx.strokeStyle = `rgba(255,143,177,${0.8 * (1 - ph)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(send.x, send.y, send.r + 4 + ph * 16, 0, Math.PI * 2);
      ctx.stroke();
    }

    // The counter: how many times this has happened tonight.
    const countY = inY - U * 4;
    if (phase !== "sending" && phase !== "done") {
      ctx.font = font(U * 3.1, 500);
      ctx.textAlign = "center";
      ctx.fillStyle = phase === "ready" ? "rgba(255,170,200,0.85)" : "rgba(255,255,255,0.38)";
      ctx.fillText(phase === "ready" ? "no more drafts" : `${deleted} drafts deleted`, scr.x + scr.w / 2, countY);
    }

    // Messages, stacked up from the bottom of the chat.
    const gap = U * 2;
    const sentE = sentMsg ? easeOutCubic(clamp((time - sendT) / 0.45)) : 0;
    let y = countY - U * 5;
    if (sentMsg) {
      const statusH = U * 5;
      y -= (sentMsg.h + statusH) * sentE;
      const bx = scr.x + scr.w - U * 4 - sentMsg.w;
      // Flies up out of the input box.
      const fy = lerp(inY, y, sentE);
      const fx = lerp(inX + U * 2, bx, sentE);
      drawBubble(sentMsg, fx, fy, clamp(sentE * 2));
      const since = time - sendT;
      if (since > 0.9) {
        ctx.font = font(U * 3, 500);
        ctx.textAlign = "right";
        const seen = since > 2.1;
        ctx.fillStyle = seen ? "rgba(255,170,200,0.95)" : "rgba(255,255,255,0.45)";
        ctx.globalAlpha = clamp((since - 0.9) * 3);
        ctx.fillText(seen ? "Seen just now" : "Delivered", scr.x + scr.w - U * 5, y + sentMsg.h + U * 3);
        ctx.globalAlpha = 1;
      }
      // A heart on the bubble once it's been seen.
      if (since > 2.1) {
        const k = easeOutCubic(clamp((since - 2.1) / 0.35));
        const pop = 1 + 0.4 * Math.sin(clamp((since - 2.1) / 0.35) * Math.PI);
        const hx = bx + U * 1;
        const hy2 = y + sentMsg.h - U * 0.5;
        ctx.globalAlpha = k;
        ctx.fillStyle = "#26262f";
        ctx.beginPath();
        ctx.arc(hx, hy2, U * 3.6 * pop, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#ff3f7a";
        heartPath(ctx, hx, hy2 + U * 0.2, U * 2 * pop, 30);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
      y -= gap;
    }
    for (let i = earlier.length - 1; i >= 0; i--) {
      const m = earlier[i];
      y -= m.h;
      const x = m.mine ? scr.x + scr.w - U * 4 - m.w : scr.x + U * 4;
      if (y + m.h > chatTop) drawBubble(m, x, y, y < chatTop + U * 4 ? 0.5 : 1);
      y -= gap;
    }
    // "Today" divider above the old messages.
    if (y - U * 3 > chatTop) {
      ctx.font = font(U * 2.9, 600);
      ctx.textAlign = "center";
      ctx.fillStyle = "rgba(255,255,255,0.3)";
      ctx.fillText("Today 11:48 PM", scr.x + scr.w / 2, y - U * 2);
    }

    ctx.fillStyle = glare!;
    ctx.fillRect(scr.x, scr.y, scr.w, scr.h);
    ctx.restore();

    // Keys lighting as they are "pressed".
    for (const [k, at] of flashes) {
      const a = 1 - (time - at) / 0.18;
      if (a <= 0) {
        flashes.delete(k);
        continue;
      }
      const b = keys.get(k)!;
      ctx.globalAlpha = a * 0.55;
      rr(ctx, b.x, b.y, b.w, b.h, U * 1.4);
      ctx.fillStyle = "#b9b9cc";
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    // The thumbs rest over the bezel, in front of everything on the phone.
    drawHands("front");
    ctx.restore();

    // --- Hearts --------------------------------------------------------------
    if (phase === "done") {
      heartAcc += dt * 1.4;
      while (heartAcc > 1) {
        heartAcc -= 1;
        floatHeart(phone.x + phone.w * (0.2 + rand() * 0.6), phone.y + phone.h * 0.35);
      }
    }
    let n = 0;
    for (const hh of hearts) {
      const u = (time - hh.t0) / hh.life;
      if (u >= 1) continue;
      let alpha: number;
      let s = hh.size;
      if (!Number.isNaN(hh.tx)) {
        // A courage heart: arcs into the send button and is absorbed.
        const e = easeOutCubic(u);
        hh.x = lerp(hh.fx, hh.tx, e);
        hh.y = lerp(hh.fy, hh.ty, e) - Math.sin(Math.PI * e) * 50;
        alpha = 1;
        s = hh.size * (1 - 0.6 * e);
        if (u > 0.96) sparkle(hh.tx, hh.ty, 6, 40);
      } else {
        hh.vy -= 10 * dt;
        hh.x += (hh.vx + Math.sin(time * 2 + hh.t0) * 20) * dt;
        hh.y += hh.vy * dt;
        alpha = u < 0.1 ? u / 0.1 : 1 - (u - 0.1) / 0.9;
      }
      ctx.globalCompositeOperation = "lighter";
      stamp(ctx, glow(hh.color, 0.2), hh.x, hh.y, s * 4, 0.28 * alpha);
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = alpha;
      ctx.fillStyle = hh.color;
      ctx.save();
      ctx.translate(hh.x, hh.y);
      ctx.rotate(hh.rot);
      heartPath(ctx, 0, 0, s, 30);
      ctx.fill();
      ctx.restore();
      ctx.globalAlpha = 1;
      hearts[n++] = hh;
    }
    hearts.length = n;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    stepParticles(sparks, dt);
    drawParticles(ctx, sparks, 5);
  }

  function tap(x: number, y: number) {
    if (phase === "drafting") giveCourage(x, y);
    else if (phase === "ready") {
      if (Math.hypot(x - send.x, y - send.y) < send.r + 34) press();
      else {
        wiggleT = time;
        io.hint("Tap the pink send button →");
      }
    } else if (phase === "done") {
      io.sound.note(PENTA[3 + Math.floor(rand() * 6)], 0.06);
      for (let i = 0; i < 5; i++) floatHeart(x, y, true);
      sparkle(x, y, 10, 70);
    }
  }

  return {
    frame,
    resize() {
      layout();
    },
    down(x, y) {
      tap(x, y);
    },
    key() {
      if (phase === "ready") press();
      else tap(send.x, send.y);
    },
  };
};
