// Love scene 3 — Constellation.
//
// A clear night, deep plum, the Milky Way across it. Ten stars shine a little
// brighter than the rest. The recipient joins them one by one — tap, or drag
// from star to star — each line drawn in light, each star its own note. The
// last line closes a heart; it fills with a soft glow, and their name appears
// inside it, star by star. Afterwards the sky is theirs to draw on.

import {
  clamp,
  drawParticles,
  drawStars,
  easeOutCubic,
  glow,
  hashString,
  lerp,
  makeStars,
  mulberry32,
  offscreen,
  stamp,
  stepParticles,
  type Particle,
  type Pt,
  type SceneFactory,
  type Star,
} from "./engine";
import { PENTA, heartAt, heartPath, namePoints } from "./loveKit";

const K = 10;

interface KeyStar {
  /** Position in heart units, so a resize keeps the shape. */
  u: number;
  v: number;
  x: number;
  y: number;
  litT: number;
  phase: number;
}

interface NameStar extends Pt {
  delay: number;
  r: number;
  phase: number;
}

interface UserStar {
  x: number;
  y: number;
  t0: number;
  /** Index of the star it connects back to in the same stroke, or -1. */
  prev: number;
}

interface Shooter {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
}

export const createConstellation: SceneFactory = (stage, io) => {
  const { ctx } = stage;
  const rand = mulberry32(hashString(`${io.seed}:constellation`));
  const name = io.to.trim() || "You";

  let w = 0;
  let h = 0;
  let sky: HTMLCanvasElement;
  let stars: Star[] = [];
  let hx = 0;
  let hy = 0;
  let S = 0;

  const jitter = Array.from({ length: K }, () => ({ u: (rand() - 0.5) * 0.08, v: (rand() - 0.5) * 0.08 }));
  const keys: KeyStar[] = Array.from({ length: K }, (_, i) => {
    const p = heartAt((i / K) * Math.PI * 2);
    return { u: p.x + jitter[i].u, v: p.y + jitter[i].v, x: 0, y: 0, litT: Infinity, phase: rand() * 6 };
  });
  let lit = 0;
  let completeT = Infinity;
  let nameStars: NameStar[] = [];
  let nameEnd = Infinity;
  let stage2: "joining" | "closing" | "naming" | "done" = "joining";
  let nudgeT = -10;

  const user: UserStar[] = [];
  let strokeLast = -1;
  let lastPt: Pt | null = null;
  let userNote = 0;
  const shooters: Shooter[] = [];
  let nextShooter = 5;
  const sparks: Particle[] = [];

  let time = 0;
  let lastJoin = 0;
  let stuckTipped = false;

  function layout() {
    w = stage.w;
    h = stage.h;
    hx = w / 2;
    hy = h * 0.42;
    S = Math.min(w * 0.38, h * 0.25);
    for (const k of keys) {
      k.x = hx + k.u * S;
      k.y = hy + k.v * S;
    }
    sky = makeSky(w, h, mulberry32(hashString(`${io.seed}:night`)));
    stars = makeStars(mulberry32(hashString(`${io.seed}:stars`)), w, h * 0.85, Math.round(clamp((w * h) / 3600, 120, 340)));
    void buildName();
  }

  let nameBuild = 0;
  async function buildName() {
    const id = ++nameBuild;
    const res = await namePoints(name, w, h, hx, hy - S * 0.02, S * 1.3, S * 0.5, 380);
    if (id !== nameBuild) return;
    const pts = res.pts;
    const xs = pts.map((p) => p.x);
    const minX = Math.min(...xs);
    const span = Math.max(1, Math.max(...xs) - minX);
    nameStars = pts.map((p) => ({
      x: p.x,
      y: p.y,
      delay: ((p.x - minX) / span) * 1.8 + rand() * 0.25,
      r: rand() < 0.12 ? 1.9 : 1.2 + rand() * 0.4,
      phase: rand() * 6,
    }));
  }

  layout();
  io.hint("Tap the glowing star to begin");

  function sparkle(x: number, y: number, n: number, spread = 90, warm = false) {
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
        color: warm ? (rand() < 0.5 ? "#ffd6e2" : "#ffe9c4") : rand() < 0.6 ? "#f4ecff" : "#ffc6dc",
        size: 1.3 + rand(),
        drag: 0.92,
        gravity: 0,
        twinkle: true,
      });
    }
  }

  function join() {
    if (lit >= K) return;
    const k = keys[lit];
    k.litT = time;
    io.sound.note(PENTA[lit % PENTA.length], 0.1);
    sparkle(k.x, k.y, 16);
    lit++;
    lastJoin = time;
    if (lit === 1) io.hint(`Now the next one — follow the shimmer · 2 of ${K}`);
    else if (lit < 6) io.hint(`${lit} of ${K} — keep joining the stars`);
    else if (lit < K - 1) io.hint("You're drawing something…");
    else if (lit === K - 1) io.hint("One more — close the shape");
    else {
      stage2 = "closing";
      completeT = time;
      io.hint("");
    }
  }

  function shoot(x?: number, y?: number) {
    const fromTap = x !== undefined && y !== undefined;
    const sx = fromTap ? x : w * (0.2 + rand() * 0.7);
    const sy = fromTap ? y : h * (0.05 + rand() * 0.25);
    const a = Math.PI * (0.72 + rand() * 0.12);
    const sp = 520 + rand() * 260;
    shooters.push({ x: sx, y: sy, vx: Math.cos(a) * sp * -1, vy: Math.sin(a) * sp, life: 0.9, max: 0.9 });
  }

  function addUserStar(x: number, y: number) {
    user.push({ x, y, t0: time, prev: strokeLast });
    strokeLast = user.length - 1;
    io.sound.note(PENTA[userNote++ % PENTA.length], 0.06);
    sparkle(x, y, 6, 50);
    if (user.length > 90) {
      user.shift();
      for (const s of user) s.prev = s.prev > 0 ? s.prev - 1 : -1;
      strokeLast = user.length - 1;
    }
  }

  // -------------------------------------------------------------------------

  function line(ax: number, ay: number, bx: number, by: number, a: number) {
    ctx.globalAlpha = a;
    ctx.strokeStyle = "rgba(255,170,205,0.16)";
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.stroke();
    ctx.strokeStyle = "rgba(255,236,246,0.85)";
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  function frame(dt: number, t: number) {
    time = t;

    if (stage2 === "closing" && time > completeT + 0.6) {
      stage2 = "naming";
      io.sound.swell();
      sparkle(hx, hy, 90, S * 1.4, true);
      nameEnd = time + 0.6 + Math.max(0, ...nameStars.map((s) => s.delay)) + 1.2;
      io.hint("Your name, written in the stars ✨");
    }
    if (stage2 === "naming" && time > nameEnd) {
      stage2 = "done";
      io.finale();
      io.sound.twinkle();
      io.hint("Drag across the sky to draw your own constellation");
    }
    if (stage2 === "joining" && !stuckTipped && time - lastJoin > 6 && time > 6) {
      stuckTipped = true;
      io.hint("Tip: tap the star that's pulsing");
    }
    if ((stage2 === "naming" || stage2 === "done") && time > nextShooter) {
      nextShooter = time + 3.5 + rand() * 4;
      shoot();
    }

    // --- Sky -----------------------------------------------------------------
    ctx.drawImage(sky, 0, 0, w, h);
    drawStars(ctx, stars, t, 0.9);

    // --- The heart filling with light ------------------------------------------
    const fill = stage2 === "naming" || stage2 === "done" ? easeOutCubic(clamp((time - completeT - 0.6) / 1.6)) : 0;
    const beat = Math.pow(Math.max(0, Math.sin(t * 2.4)), 14);
    if (fill > 0) {
      ctx.globalCompositeOperation = "lighter";
      stamp(ctx, glow("#c2306a", 0.35), hx, hy, S * 3.4, fill * (0.22 + beat * 0.06));
      const g = ctx.createRadialGradient(hx, hy, 0, hx, hy, S * 1.1);
      g.addColorStop(0, `rgba(255,120,170,${0.2 * fill})`);
      g.addColorStop(1, `rgba(255,120,170,${0.04 * fill})`);
      ctx.fillStyle = g;
      heartPath(ctx, hx, hy, S);
      ctx.fill();
      ctx.globalCompositeOperation = "source-over";
    }

    // --- Lines ---------------------------------------------------------------
    ctx.lineCap = "round";
    ctx.globalCompositeOperation = "lighter";
    for (let i = 1; i < lit; i++) {
      const a = keys[i - 1];
      const b = keys[i];
      const u = easeOutCubic(clamp((time - b.litT) / 0.4));
      line(a.x, a.y, lerp(a.x, b.x, u), lerp(a.y, b.y, u), 1);
    }
    if (stage2 !== "joining") {
      const a = keys[K - 1];
      const b = keys[0];
      const u = easeOutCubic(clamp((time - completeT - 0.1) / 0.45));
      line(a.x, a.y, lerp(a.x, b.x, u), lerp(a.y, b.y, u), 1);
    }

    // --- Key stars -------------------------------------------------------------
    for (let i = 0; i < K; i++) {
      const k = keys[i];
      const tw = 0.75 + 0.25 * Math.sin(t * 2.2 + k.phase);
      if (i < lit) {
        const pop = clamp(1 - (time - k.litT) / 0.5);
        stamp(ctx, glow("#ffd6e6", 0.25), k.x, k.y, 30 + pop * 40 + beat * 6 * fill, 0.75);
        ctx.fillStyle = "#fffafc";
        ctx.fillRect(k.x - 1.5, k.y - 1.5, 3, 3);
        // A four-point glint.
        const L = 9 + pop * 10;
        ctx.globalAlpha = 0.6 * tw;
        ctx.strokeStyle = "#fff0f6";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(k.x - L, k.y);
        ctx.lineTo(k.x + L, k.y);
        ctx.moveTo(k.x, k.y - L);
        ctx.lineTo(k.x, k.y + L);
        ctx.stroke();
        ctx.globalAlpha = 1;
      } else if (i === lit && stage2 === "joining") {
        // The next one: unmistakable, but still a star.
        const nudge = clamp(1 - (time - nudgeT) / 0.8);
        const ph = (t * 0.8) % 1;
        stamp(ctx, glow("#ffe0ec", 0.25), k.x, k.y, 34 + 10 * Math.sin(t * 4) + nudge * 40, 0.85);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(k.x - 1.6, k.y - 1.6, 3.2, 3.2);
        ctx.globalCompositeOperation = "source-over";
        ctx.strokeStyle = `rgba(255,226,238,${0.55 * (1 - ph)})`;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.arc(k.x, k.y, 10 + ph * 26, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalCompositeOperation = "lighter";
      } else {
        stamp(ctx, glow("#efe6ff", 0.25), k.x, k.y, 16 * tw, 0.55);
        ctx.fillStyle = "#fbf6ff";
        ctx.globalAlpha = 0.9 * tw;
        ctx.fillRect(k.x - 1.1, k.y - 1.1, 2.2, 2.2);
        ctx.globalAlpha = 1;
      }
    }

    // --- Their name, star by star ----------------------------------------------
    if (stage2 === "naming" || stage2 === "done") {
      const t0 = completeT + 1.2;
      const glowS = glow("#ffd0e2", 0.3);
      for (const s of nameStars) {
        const u = time - t0 - s.delay;
        if (u <= 0) continue;
        const flash = clamp(1 - u / 0.5);
        const a = Math.min(1, u * 3) * (0.75 + 0.25 * Math.sin(t * 2.6 + s.phase));
        ctx.globalAlpha = a;
        ctx.fillStyle = "#fff5fa";
        ctx.fillRect(s.x - s.r / 2, s.y - s.r / 2, s.r, s.r);
        stamp(ctx, glowS, s.x, s.y, 8 + flash * 18, a * 0.45 + flash * 0.4);
      }
      ctx.globalAlpha = 1;
    }

    // --- Constellations of their own -------------------------------------------
    let drop = 0;
    for (let i = 0; i < user.length; i++) {
      const s = user[i];
      const age = time - s.t0;
      const a = clamp(1 - (age - 6) / 2);
      if (a <= 0) {
        drop = i + 1;
        continue;
      }
      if (s.prev >= 0 && user[s.prev]) {
        const p = user[s.prev];
        const u = easeOutCubic(clamp(age / 0.3));
        line(p.x, p.y, lerp(p.x, s.x, u), lerp(p.y, s.y, u), a * 0.8);
      }
      stamp(ctx, glow("#ffe0ec", 0.25), s.x, s.y, 20 + clamp(1 - age / 0.4) * 24, a * 0.8);
      ctx.globalAlpha = a;
      ctx.fillStyle = "#fff";
      ctx.fillRect(s.x - 1.2, s.y - 1.2, 2.4, 2.4);
      ctx.globalAlpha = 1;
    }
    if (drop > 0) {
      user.splice(0, drop);
      for (const s of user) s.prev = s.prev - drop;
      strokeLast = strokeLast - drop;
    }

    // --- Shooting stars --------------------------------------------------------
    let n = 0;
    for (const s of shooters) {
      s.life -= dt;
      if (s.life <= 0) continue;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      const a = s.life / s.max;
      const g = ctx.createLinearGradient(s.x, s.y, s.x - s.vx * 0.16, s.y - s.vy * 0.16);
      g.addColorStop(0, `rgba(255,245,250,${a})`);
      g.addColorStop(1, "rgba(255,200,225,0)");
      ctx.strokeStyle = g;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(s.x, s.y);
      ctx.lineTo(s.x - s.vx * 0.16, s.y - s.vy * 0.16);
      ctx.stroke();
      stamp(ctx, glow("#fff0f6"), s.x, s.y, 14, a);
      shooters[n++] = s;
    }
    shooters.length = n;
    ctx.globalCompositeOperation = "source-over";

    stepParticles(sparks, dt);
    drawParticles(ctx, sparks, 4);
  }

  function tryJoin(x: number, y: number, r: number) {
    if (stage2 !== "joining") return false;
    const k = keys[lit];
    if (Math.hypot(x - k.x, y - k.y) < r) {
      join();
      return true;
    }
    return false;
  }

  return {
    frame,
    resize() {
      layout();
    },
    down(x, y) {
      lastPt = { x, y };
      strokeLast = -1;
      if (tryJoin(x, y, 56)) return;
      if (stage2 === "joining") {
        // Wrong star (or none): point them back to the one that's next.
        nudgeT = time;
        sparkle(x, y, 5, 40);
        io.sound.note(PENTA[0] / 2, 0.03);
        return;
      }
      if (stage2 === "done") addUserStar(x, y);
    },
    move(x, y, _e, pressed) {
      if (!pressed) {
        lastPt = null;
        return;
      }
      if (stage2 === "joining") {
        tryJoin(x, y, 38);
        return;
      }
      if (stage2 !== "done") return;
      if (!lastPt) {
        lastPt = { x, y };
        return;
      }
      if (Math.hypot(x - lastPt.x, y - lastPt.y) > 46) {
        addUserStar(x, y);
        lastPt = { x, y };
      }
    },
    up() {
      // A tap with no drag after the finale also sends a shooting star.
      if (stage2 === "done" && strokeLast >= 0 && user[strokeLast]?.prev === -1 && time - user[strokeLast].t0 < 0.3) {
        shoot(user[strokeLast].x, user[strokeLast].y);
      }
      lastPt = null;
      strokeLast = -1;
    },
    key() {
      if (stage2 === "joining") join();
      else if (stage2 === "done") shoot();
    },
  };
};

/** Deep plum night: gradient, the Milky Way, a crescent moon, a hill with a tree. */
function makeSky(w: number, h: number, rand: () => number): HTMLCanvasElement {
  const { canvas, ctx } = offscreen(w, h, 1);
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, "#06030d");
  g.addColorStop(0.45, "#170a24");
  g.addColorStop(0.8, "#2b0f2e");
  g.addColorStop(1, "#3a1430");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  // The Milky Way: soft clouds and a dense dust of stars along a diagonal.
  ctx.globalCompositeOperation = "lighter";
  const along = (k: number) => ({ x: lerp(-w * 0.1, w * 1.1, k), y: lerp(h * 0.78, h * 0.02, k) });
  const cloud = [glow("#7d5ca8", 0.4), glow("#b4507e", 0.4), glow("#4b5aa8", 0.4)];
  for (let i = 0; i < 70; i++) {
    const p = along(rand());
    const off = (rand() - 0.5) * Math.min(w, h) * 0.22;
    stamp(ctx, cloud[i % 3], p.x + off * 0.6, p.y + off, 80 + rand() * 180, 0.05 + rand() * 0.05);
  }
  ctx.fillStyle = "#f4ecff";
  for (let i = 0; i < 900; i++) {
    const p = along(rand());
    const off = (rand() + rand() + rand() - 1.5) * Math.min(w, h) * 0.12;
    ctx.globalAlpha = 0.15 + rand() * 0.45;
    ctx.fillRect(p.x + off * 0.6, p.y + off, 0.8, 0.8);
  }
  ctx.globalAlpha = 1;

  // Crescent moon.
  const mr = Math.min(w, h) * 0.034;
  const mx = w * 0.84;
  const my = h * 0.12;
  stamp(ctx, glow("#ffe6d0", 0.3), mx, my, mr * 9, 0.22);
  ctx.globalCompositeOperation = "source-over";
  const moon = offscreen(mr * 2 + 4, mr * 2 + 4, 2);
  moon.ctx.fillStyle = "#fff1e2";
  moon.ctx.beginPath();
  moon.ctx.arc(mr + 2, mr + 2, mr, 0, Math.PI * 2);
  moon.ctx.fill();
  moon.ctx.globalCompositeOperation = "destination-out";
  moon.ctx.beginPath();
  moon.ctx.arc(mr + 2 + mr * 0.45, mr + 2 - mr * 0.2, mr * 0.92, 0, Math.PI * 2);
  moon.ctx.fill();
  ctx.drawImage(moon.canvas, mx - mr - 2, my - mr - 2, mr * 2 + 4, mr * 2 + 4);

  // A hill, and one tree on it.
  ctx.fillStyle = "#0b0511";
  ctx.beginPath();
  ctx.moveTo(0, h);
  for (let x = 0; x <= w; x += 8) {
    const k = x / w;
    ctx.lineTo(x, h * 0.9 - Math.sin(k * Math.PI * 0.9 + 0.3) * h * 0.06);
  }
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();
  const tx = w * 0.8;
  const ty = h * 0.9 - Math.sin(0.8 * Math.PI * 0.9 + 0.3) * h * 0.06;
  const th = Math.min(h * 0.16, 140);
  ctx.fillRect(tx - 2.5, ty - th * 0.55, 5, th * 0.6);
  for (let i = 0; i < 9; i++) {
    const a = rand() * Math.PI * 2;
    const r = th * (0.12 + rand() * 0.14);
    ctx.beginPath();
    ctx.arc(tx + Math.cos(a) * th * 0.16, ty - th * 0.68 + Math.sin(a) * th * 0.12, r, 0, Math.PI * 2);
    ctx.fill();
  }
  return canvas;
}
