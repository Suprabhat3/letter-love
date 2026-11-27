// Confession scene 2 — Heartbeat.
//
// Dark, close, quiet: one heart and a monitor line under it, 66 bpm. "Tap it —
// see what you do to it." Every tap is an extra beat, and the rate climbs: 76,
// 86… the screen flushes pink with each one. At the top the heart gives a big
// one, and on its next pass the line stops being a heartbeat and writes their
// name instead. Then it settles — faster than when it started.

import {
  clamp,
  drawParticles,
  easeOutCubic,
  ensureFont,
  fitText,
  glow,
  hashString,
  mulberry32,
  offscreen,
  stamp,
  stepParticles,
  type Particle,
  type SceneFactory,
} from "./engine";
import { PENTA, heartPath, scriptFont, serifFont, textSprite, type Sprite } from "./loveKit";

const TAPS = 8;
const BASE = 66;
const STEP = 10;
const AFTER = 96;
const COL = 2;
const PINK = "#ff4f86";
const SANS = `system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif`;

const g = (s: number, m: number, sd: number, a: number) => a * Math.exp(-((s - m) ** 2) / (2 * sd * sd));

/** One heartbeat on an ECG, R peak at s = 0 (seconds). Up is positive. */
function pqrst(s: number) {
  if (s < -0.3 || s > 0.45) return 0;
  return g(s, -0.15, 0.025, 0.12) + g(s, -0.022, 0.008, -0.14) + g(s, 0, 0.011, 1) + g(s, 0.026, 0.01, -0.32) + g(s, 0.22, 0.045, 0.24);
}

/** The heart's own swell: lub, then dub. */
function swellAt(s: number) {
  if (s < 0 || s > 0.6) return 0;
  return g(s, 0.04, 0.05, 1) + g(s, 0.22, 0.05, 0.55);
}

interface Rise {
  sprite: Sprite;
  x: number;
  y: number;
  t0: number;
}

const BADUM = ["ba-dum", "ba-dum", "ba-dum!", "oh no", "ba-dum ba-dum", "racing", "ba-DUM"];

export const createHeartbeat: SceneFactory = (stage, io) => {
  const { ctx } = stage;
  const rand = mulberry32(hashString(`${io.seed}:heartbeat`));
  const name = io.to.trim() || "you";

  let w = 0;
  let h = 0;
  let bg: HTMLCanvasElement;
  let heartImg: HTMLCanvasElement;
  let hx = 0;
  let hy = 0;
  let HS = 0;
  let ey = 0;
  let A = 0;
  let cols = 0;
  let trace = new Float32Array(1);
  let cursor = 0;
  let speed = 0;
  let nameSprite: Sprite | null = null;
  let n0 = 0;
  let n1 = 0;

  const beats: number[] = [];
  let nextBeat = 0.9;
  let lastBeat = -10;
  let taps = 0;
  let bpm = BASE;
  let shownBpm = BASE;
  let time = 0;
  let phase: "calm" | "await" | "writing" | "named" | "done" = "calm";
  let namedT = Infinity;
  let bigT = -10;
  let tipped = false;
  let badumIdx = 0;

  const sparks: Particle[] = [];
  const rises: Rise[] = [];
  const bokeh: { x: number; y: number; r: number; v: number; ph: number }[] = [];

  function buildBg() {
    const { canvas, ctx: c } = offscreen(w, h, stage.dpr);
    const base = c.createLinearGradient(0, 0, 0, h);
    base.addColorStop(0, "#07040b");
    base.addColorStop(0.5, "#12060f");
    base.addColorStop(1, "#0a0409");
    c.fillStyle = base;
    c.fillRect(0, 0, w, h);
    const warm = c.createRadialGradient(hx, hy, 0, hx, hy, Math.max(w, h) * 0.6);
    warm.addColorStop(0, "rgba(120,10,50,0.35)");
    warm.addColorStop(1, "rgba(120,10,50,0)");
    c.fillStyle = warm;
    c.fillRect(0, 0, w, h);
    // A monitor's grid, only around the trace, fading out above and below.
    const band = A * 2.6;
    const grid = 22;
    for (let y = ey - band; y <= ey + band; y += grid / 2) {
      const k = 1 - Math.abs(y - ey) / band;
      const major = Math.round((y - ey) / (grid / 2)) % 2 === 0;
      c.fillStyle = `rgba(255,80,130,${(major ? 0.07 : 0.03) * k})`;
      c.fillRect(0, Math.round(y), w, 1);
    }
    for (let x = (w / 2) % grid; x < w; x += grid / 2) {
      const major = Math.round((x - w / 2) / (grid / 2)) % 2 === 0;
      const lg = c.createLinearGradient(0, ey - band, 0, ey + band);
      const a = major ? 0.07 : 0.03;
      lg.addColorStop(0, "rgba(255,80,130,0)");
      lg.addColorStop(0.5, `rgba(255,80,130,${a})`);
      lg.addColorStop(1, "rgba(255,80,130,0)");
      c.fillStyle = lg;
      c.fillRect(Math.round(x), ey - band, 1, band * 2);
    }
    const v = c.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.25, w / 2, h / 2, Math.max(w, h) * 0.75);
    v.addColorStop(0, "rgba(0,0,0,0)");
    v.addColorStop(1, "rgba(0,0,0,0.6)");
    c.fillStyle = v;
    c.fillRect(0, 0, w, h);
    bg = canvas;
  }

  function buildHeart() {
    const S = HS * 2.6;
    const { canvas, ctx: c } = offscreen(S, S, stage.dpr);
    const cx = S / 2;
    const cy = S / 2 + HS * 0.05;
    heartPath(c, cx, cy, HS, 120);
    const fill = c.createRadialGradient(cx - HS * 0.35, cy - HS * 0.4, HS * 0.05, cx, cy, HS * 1.25);
    fill.addColorStop(0, "#ff9dbb");
    fill.addColorStop(0.35, "#ff3f78");
    fill.addColorStop(0.75, "#c3124a");
    fill.addColorStop(1, "#6e0628");
    c.fillStyle = fill;
    c.fill();
    // Highlight on the upper-left lobe.
    c.save();
    heartPath(c, cx, cy, HS, 120);
    c.clip();
    const hl = c.createRadialGradient(cx - HS * 0.45, cy - HS * 0.55, 0, cx - HS * 0.45, cy - HS * 0.55, HS * 0.45);
    hl.addColorStop(0, "rgba(255,255,255,0.55)");
    hl.addColorStop(1, "rgba(255,255,255,0)");
    c.fillStyle = hl;
    c.fillRect(0, 0, S, S);
    c.restore();
    heartImg = canvas;
  }

  async function buildName() {
    await ensureFont(scriptFont(60));
    const probe = offscreen(4, 4).ctx;
    const px = fitText(probe, name, scriptFont, w * 0.62, A * 1.7, 22);
    nameSprite = textSprite(name, scriptFont(px), "#ffe1ea", "rgba(255,70,130,0.95)", 16);
    const nw = Math.min(nameSprite.w, w * 0.8);
    n0 = Math.floor((w / 2 - nw / 2) / COL);
    n1 = Math.ceil((w / 2 + nw / 2) / COL);
  }

  function layout() {
    w = stage.w;
    h = stage.h;
    HS = clamp(Math.min(w * 0.2, h * 0.12), 44, 110);
    hx = w / 2;
    hy = h * 0.33;
    ey = h * 0.64;
    A = clamp(h * 0.085, 40, 80);
    cols = Math.ceil(w / COL) + 1;
    const old = trace;
    trace = new Float32Array(cols);
    for (let i = 0; i < cols; i++) trace[i] = old[Math.min(old.length - 1, Math.floor((i / cols) * old.length))] || 0;
    cursor = Math.min(cursor, cols - 1);
    // One sweep across the screen in about 2.8 s, whatever its width.
    speed = cols / 2.8;
    buildBg();
    buildHeart();
    void buildName();
    bokeh.length = 0;
    const n = Math.round(clamp((w * h) / 26000, 12, 34));
    for (let i = 0; i < n; i++) {
      bokeh.push({ x: rand() * w, y: rand() * h, r: 14 + rand() * 46, v: 6 + rand() * 14, ph: rand() * 6 });
    }
  }

  layout();
  io.hint("This is my heart. Tap it — see what you do to it");

  function ecgAt(tc: number) {
    let v = 0;
    for (const b of beats) v += pqrst(tc - b);
    v += pqrst(tc - nextBeat);
    return v;
  }

  function beat(at: number, k: number) {
    beats.push(at);
    if (beats.length > 4) beats.shift();
    lastBeat = at;
    io.sound.thump(k);
    io.sound.beep(phase === "calm" ? 988 : 1175, 0.025);
  }

  function sparkle(x: number, y: number, n: number, spread = 120) {
    for (let i = 0; i < n; i++) {
      const a = rand() * Math.PI * 2;
      const s = spread * (0.3 + rand() * 0.7);
      sparks.push({
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        life: 0.5 + rand() * 0.7,
        max: 1.2,
        color: rand() < 0.5 ? "#ff7aa2" : rand() < 0.5 ? "#ffd1de" : "#ffffff",
        size: 1.4 + rand() * 1.4,
        drag: 0.93,
        gravity: 10,
        twinkle: true,
      });
    }
  }

  function tap() {
    if (time - lastBeat > 0.22) {
      beat(time, clamp(taps / TAPS));
      nextBeat = time + 60 / bpm;
    }
    sparkle(hx, hy, 16, HS * 2.2);
    if (phase === "calm") {
      taps++;
      bpm = BASE + taps * STEP;
      const word = BADUM[Math.min(BADUM.length - 1, badumIdx++)];
      rises.push({
        sprite: textSprite(word, serifFont(clamp(w / 20, 18, 26)), "#ffd1de", "rgba(255,70,130,0.9)", 10),
        x: hx + (rand() - 0.5) * HS * 1.6,
        y: hy - HS * 0.9,
        t0: time,
      });
      io.sound.note(PENTA[Math.min(PENTA.length - 1, taps)], 0.05);
      if (taps >= TAPS) {
        phase = "await";
        bigT = time;
        io.sound.swell();
        sparkle(hx, hy, 90, HS * 4);
        io.hint("");
      } else if (taps === 1) io.hint(`${bpm} bpm… keep going`);
      else if (taps < TAPS - 2) io.hint(`${bpm} bpm and climbing`);
      else io.hint("It's racing…");
    } else if (phase === "done") {
      bigT = time;
      io.sound.note(PENTA[4 + Math.floor(rand() * 5)], 0.05);
    }
  }

  function frame(dt: number, t: number) {
    time = t;
    const { dpr } = stage;
    if (!tipped && phase === "calm" && taps === 0 && t > 7) {
      tipped = true;
      io.hint("Tap anywhere — every tap is a heartbeat");
    }

    // The heart keeps its own time.
    if (time >= nextBeat) {
      beat(nextBeat, phase === "calm" ? clamp(taps / TAPS) * 0.6 : 0.7);
      nextBeat += 60 / bpm;
      if (nextBeat < time) nextBeat = time + 60 / bpm;
    }

    // Sweep the trace forward. Columns are written at their own sub-frame time,
    // so a fast QRS spike stays sharp however choppy the frame rate.
    const adv = speed * dt;
    const steps = Math.max(1, Math.round(adv));
    for (let k = 1; k <= steps; k++) {
      const c = (Math.floor(cursor) + k) % cols;
      const tc = t - dt + (dt * k) / steps;
      // Once the name is written, the line leaves a space for it.
      const inName = c >= n0 && c <= n1;
      trace[c] = phase !== "calm" && phase !== "await" && inName ? NaN : ecgAt(tc);
    }
    const prevCursor = cursor;
    cursor = (cursor + adv) % cols;
    const wrapped = cursor < prevCursor;

    // The big one: the line writes their name on its next pass.
    if (phase === "await" && !wrapped && prevCursor < n0 && cursor >= n0 && time - bigT > 0.8) {
      phase = "writing";
      io.sound.twinkle(659.25);
    }
    if (phase === "writing" && cursor >= n1) {
      phase = "named";
      namedT = time;
      bpm = AFTER;
      io.hint("That's what you do to me");
      sparkle(w / 2, ey, 50, w * 0.25);
    }
    if (phase === "named" && time - namedT > 1.6) {
      phase = "done";
      io.finale();
    }

    shownBpm += (bpm - shownBpm) * (1 - Math.pow(0.02, dt));

    // --- Draw ----------------------------------------------------------------
    ctx.drawImage(bg, 0, 0, w, h);

    const sinceR = time - lastBeat;
    const sw = swellAt(sinceR);
    const heat = clamp(taps / TAPS);

    // Out-of-focus lights drifting up, quickening with the heart.
    ctx.globalCompositeOperation = "lighter";
    for (const b of bokeh) {
      b.y -= b.v * (1 + heat * 1.5) * dt;
      if (b.y < -b.r) {
        b.y = h + b.r;
        b.x = rand() * w;
      }
      const a = (0.05 + 0.04 * Math.sin(t * 0.8 + b.ph)) * (1 + heat * 0.8 + sw * 0.5);
      stamp(ctx, glow(b.ph > 3 ? "#ff4f86" : "#ff9a7a", 0.5), b.x + Math.sin(t * 0.3 + b.ph) * 10, b.y, b.r * 2, a);
    }
    ctx.globalCompositeOperation = "source-over";
    // Each beat flushes the screen, more as it races.
    ctx.globalCompositeOperation = "lighter";
    stamp(ctx, glow("#ff2d6f", 0.1), hx, hy, Math.max(w, h) * 1.6, (0.04 + heat * 0.08) * sw);
    const big = Math.max(0, 1 - (time - bigT) / 1.2);
    stamp(ctx, glow("#ff6b9a", 0.15), hx, hy, HS * 7 * (1 + big * 0.6), 0.32 + sw * 0.25 + big * 0.4);
    ctx.globalCompositeOperation = "source-over";

    // Heart.
    const sc = 1 + sw * (0.1 + heat * 0.06) + big * 0.18 * Math.sin(Math.min(1, (time - bigT) / 0.5) * Math.PI);
    const S = HS * 2.6 * sc;
    ctx.drawImage(heartImg, hx - S / 2, hy - S / 2, S, S);

    // BPM.
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    const by = hy + HS * 1.55;
    ctx.font = `700 ${clamp(HS * 0.5, 22, 40)}px ${SANS}`;
    ctx.fillStyle = `rgba(255,${Math.round(200 - heat * 90)},${Math.round(215 - heat * 70)},0.95)`;
    const num = String(Math.round(shownBpm));
    ctx.fillText(num, hx - 14, by);
    const nw = ctx.measureText(num).width;
    ctx.font = `600 ${clamp(HS * 0.2, 11, 15)}px ${SANS}`;
    ctx.fillStyle = "rgba(255,180,200,0.6)";
    ctx.textAlign = "left";
    ctx.fillText("bpm", hx - 14 + nw / 2 + 5, by);
    // A small heart icon blinking with each beat.
    ctx.globalAlpha = 0.35 + sw * 0.65;
    ctx.fillStyle = PINK;
    heartPath(ctx, hx - 14 - nw / 2 - 14, by - 8, 7, 30);
    ctx.fill();
    ctx.globalAlpha = 1;

    // The trace, fading the older it gets, with a gap ahead of the sweep.
    const gapCols = Math.ceil(26 / COL);
    const cur = Math.floor(cursor);
    const seg = 16;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    for (let pass = 0; pass < 2; pass++) {
      ctx.lineWidth = pass === 0 ? 7 : 2;
      for (let s0 = 0; s0 < cols; s0 += seg) {
        const age = ((cur - s0 + cols) % cols) / cols;
        const a = (1 - age * 0.8) * (pass === 0 ? 0.16 : 0.95);
        ctx.strokeStyle = pass === 0 ? `rgba(255,60,120,${a})` : `rgba(255,${150 + Math.round(60 * (1 - age))},${180 + Math.round(40 * (1 - age))},${a})`;
        ctx.beginPath();
        let open = false;
        for (let i = s0; i <= Math.min(cols - 1, s0 + seg); i++) {
          const ahead = (i - cur + cols) % cols;
          const v = trace[i];
          if ((ahead > 0 && ahead <= gapCols) || Number.isNaN(v)) {
            open = false;
            continue;
          }
          const x = i * COL;
          const y = ey - v * A;
          if (!open) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
          open = true;
        }
        ctx.stroke();
      }
    }
    // The sweep's bright head.
    const headV = trace[cur];
    if (!Number.isNaN(headV)) {
      const x = cur * COL;
      const y = ey - headV * A;
      ctx.globalCompositeOperation = "lighter";
      stamp(ctx, glow("#ff8fb1", 0.25), x, y, 40, 0.9);
      ctx.globalCompositeOperation = "source-over";
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.arc(x, y, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Their name, written by the line.
    if (nameSprite && (phase === "writing" || phase === "named" || phase === "done")) {
      const x0 = w / 2 - nameSprite.w / 2;
      const reveal = phase === "writing" ? clamp(cursor * COL - x0, 0, nameSprite.w) : nameSprite.w;
      const pulse = phase === "writing" ? 1 : 1 + sw * 0.03;
      const nwid = nameSprite.w * pulse;
      const nh = nameSprite.h * pulse;
      if (reveal > 0) {
        ctx.drawImage(
          nameSprite.canvas,
          0,
          0,
          (nameSprite.canvas.width * reveal) / nameSprite.w,
          nameSprite.canvas.height,
          w / 2 - nwid / 2,
          ey - nh / 2,
          reveal * pulse,
          nh,
        );
      }
      if (phase === "writing") {
        // The pen: a bright point riding the edge of the reveal.
        ctx.globalCompositeOperation = "lighter";
        stamp(ctx, glow("#ffb3c8", 0.25), x0 + reveal, ey + Math.sin(time * 30) * A * 0.25, 46, 0.9);
        ctx.globalCompositeOperation = "source-over";
      } else {
        const e = easeOutCubic(clamp((time - namedT) / 1.2));
        ctx.globalCompositeOperation = "lighter";
        stamp(ctx, glow("#ff4f86", 0.2), w / 2, ey, nameSprite.w * 1.6, (0.25 + sw * 0.1) * e);
        ctx.globalCompositeOperation = "source-over";
      }
    }

    // "ba-dum" rising off the heart.
    let m = 0;
    for (const r of rises) {
      const u = (time - r.t0) / 1.5;
      if (u >= 1) continue;
      ctx.globalAlpha = u < 0.15 ? u / 0.15 : 1 - (u - 0.15) / 0.85;
      const lift = easeOutCubic(u) * 50;
      ctx.drawImage(r.sprite.canvas, r.x - r.sprite.w / 2, r.y - lift - r.sprite.h / 2, r.sprite.w, r.sprite.h);
      rises[m++] = r;
    }
    rises.length = m;
    ctx.globalAlpha = 1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    stepParticles(sparks, dt);
    drawParticles(ctx, sparks, 5);
  }

  return {
    frame,
    resize() {
      layout();
    },
    down() {
      tap();
    },
    key() {
      tap();
    },
  };
};
