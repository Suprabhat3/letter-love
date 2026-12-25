// Love scene 2 — Petal Rain.
//
// A spring afternoon in a meadow, under a cherry tree with a swing. Petals
// drift down from its blossom, tumbling. Each one the
// recipient catches — a tap, or a swipe through it — gives up a little word
// ("always", "home", "mine") and flies to its place on a faint heart in the
// middle of the sky. When the heart has all its petals, the rain itself
// sweeps in and fills it, and their name lights up inside.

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
  ensureFont,
  fitText,
  stamp,
  stepParticles,
  type Particle,
  type SceneFactory,
} from "./engine";
import {
  PENTA,
  PETAL_COLORS,
  drawSprite,
  heartAt,
  heartPath,
  petalSprite,
  scriptFont,
  serifFont,
  shuffled,
  textSprite,
  type Sprite,
} from "./loveKit";
import { cherryMeadow, drawMotes, drawSky, drawSwing, makeMotes, pushSwing, swingHit, type Daylight } from "./daylight";

interface Petal {
  x: number;
  y: number;
  vy: number;
  rot: number;
  vr: number;
  phase: number;
  spin: number;
  sway: number;
  scale: number;
  sprite: Sprite;
  state: "fall" | "fly" | "heart";
  // Flight to the heart.
  fx: number;
  fy: number;
  tx: number;
  ty: number;
  t0: number;
  dur: number;
  swirl: number;
  rot0: number;
  rotT: number;
  /** Target relative to the heart, in heart units — survives a resize. */
  nx: number;
  ny: number;
}

interface Word {
  sprite: Sprite;
  x: number;
  y: number;
  t0: number;
}

const NEEDED = 9;
const WORDS = [
  "always",
  "you",
  "home",
  "mine",
  "forever",
  "us",
  "my person",
  "darling",
  "together",
  "yours",
  "only you",
  "my heart",
  "safe",
  "every day",
  "my favourite",
  "still you",
];

export const createPetalRain: SceneFactory = (stage, io) => {
  const { ctx } = stage;
  const rand = mulberry32(hashString(`${io.seed}:petal-rain`));
  const words = shuffled(io.words?.petals ?? WORDS, rand);
  const name = io.to.trim() || "You";

  let w = 0;
  let h = 0;
  let day: Daylight;
  let motes: ReturnType<typeof makeMotes> = [];
  let hx = 0;
  let hy = 0;
  let S = 0;
  let nameSprite: Sprite | null = null;

  const petals: Petal[] = [];
  const floats: Word[] = [];
  const sparks: Particle[] = [];

  let caught = 0;
  let wordIdx = 0;
  let spawnAcc = 0;
  let time = 0;
  let lastCatch = 0;
  let stuckTipped = false;
  let phase: "rain" | "sweep" | "named" | "done" = "rain";
  let sweepT = Infinity;
  let sweepEnd = Infinity;
  let pulseT = -10;
  let pushes = 0;
  let swingTipped = false;
  let namedT = Infinity;
  let last: { x: number; y: number } | null = null;

  function layout() {
    w = stage.w;
    h = stage.h;
    hx = w / 2;
    // Low enough to stay clear of the blossom hanging over the top.
    hy = h * 0.46;
    S = Math.min(w * 0.36, h * 0.24);
    day = cherryMeadow(w, h, io.seed);
    motes = makeMotes(rand, w, h, Math.round(clamp((w * h) / 34000, 12, 34)));
    // Petals on (or flying to) the heart follow it.
    for (const p of petals) {
      if (p.state === "fall" || p.swirl < 0) continue;
      p.tx = hx + p.nx * S;
      p.ty = hy + p.ny * S;
      if (p.state === "heart") {
        p.x = p.tx;
        p.y = p.ty;
      }
    }
    void buildName();
  }

  async function buildName() {
    await ensureFont(scriptFont(60));
    const probe = offscreen(4, 4).ctx;
    const px = fitText(probe, name, scriptFont, S * 1.25, S * 0.44, 22);
    nameSprite = textSprite(name, scriptFont(px), "#8e1b3c", "rgba(255,255,255,0.95)", 14);
  }

  /** Where the i-th caught petal sits on the heart. */
  function slotPoint(i: number) {
    const p = heartAt((i / NEEDED) * Math.PI * 2);
    return { x: hx + p.x * S, y: hy + p.y * S };
  }

  function spawn(fromEdges = false, at?: { x: number; y: number }) {
    const size = (26 + rand() * 16) * clamp(Math.min(w, h) / 700, 0.8, 1.3);
    let x: number;
    let y: number;
    if (at) {
      x = at.x + (rand() - 0.5) * 80;
      y = at.y + rand() * 30;
    } else if (fromEdges) {
      const side = rand();
      x = side < 0.33 ? -30 : side < 0.66 ? w + 30 : rand() * w;
      y = side < 0.66 ? rand() * h * 0.8 : -30;
    } else {
      // Mostly from under the blossom, where they visibly come from.
      x = rand() < 0.65 ? rand() * w * 0.62 : rand() * w;
      y = -30 - rand() * 40;
    }
    petals.push({
      x,
      y,
      vy: (42 + rand() * 32) * clamp(h / 800, 0.8, 1.3),
      rot: rand() * Math.PI * 2,
      vr: (rand() - 0.5) * 1.6,
      phase: rand() * Math.PI * 2,
      spin: 1.4 + rand() * 2.2,
      sway: 18 + rand() * 26,
      scale: size / 64,
      sprite: petalSprite(PETAL_COLORS[Math.floor(rand() * PETAL_COLORS.length)], 64),
      state: "fall",
      fx: 0,
      fy: 0,
      tx: 0,
      ty: 0,
      t0: 0,
      dur: 1,
      swirl: 0,
      rot0: 0,
      rotT: 0,
      nx: 0,
      ny: 0,
    });
  }

  layout();
  for (let i = 0; i < 7; i++) {
    spawn();
    petals[petals.length - 1].y = rand() * h * 0.6;
  }
  io.hint("Catch a falling petal — tap it, or swipe through it");

  function sparkle(x: number, y: number, n: number, spread = 110) {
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
        color: rand() < 0.45 ? "#ffcf6e" : rand() < 0.5 ? "#ff7a9c" : "#ffffff",
        size: 1.5 + rand() * 1.2,
        drag: 0.93,
        gravity: 30,
        twinkle: true,
      });
    }
  }

  function catchPetal(p: Petal) {
    const word = words[wordIdx++ % words.length];
    floats.push({ sprite: textSprite(word, serifFont(clamp(w / 18, 20, 28)), "#8e1b3c", "rgba(255,255,255,0.95)", 10), x: p.x, y: p.y - 10, t0: time });
    sparkle(p.x, p.y, 14);
    lastCatch = time;

    if (phase !== "rain") {
      // After the heart is whole, a caught petal just bursts into light.
      io.sound.note(PENTA[3 + Math.floor(rand() * 7)], 0.07);
      p.state = "fly";
      p.fx = p.x;
      p.fy = p.y;
      p.tx = p.x;
      p.ty = p.y - 40;
      p.t0 = time;
      p.dur = 0.35;
      p.swirl = -1;
      return;
    }

    const slot = slotPoint(caught);
    io.sound.note(PENTA[Math.min(PENTA.length - 1, caught)], 0.09);
    caught++;
    Object.assign(p, {
      state: "fly",
      fx: p.x,
      fy: p.y,
      tx: slot.x,
      ty: slot.y,
      t0: time + 0.15,
      dur: 1.1,
      swirl: 0,
      rot0: p.rot,
      rotT: Math.atan2(slot.x - hx, -(slot.y - hy)),
      nx: (slot.x - hx) / S,
      ny: (slot.y - hy) / S,
    });

    if (caught === 1) io.hint(`Each petal holds a little word · 1 of ${NEEDED}`);
    else if (caught < NEEDED - 2) io.hint(`${caught} of ${NEEDED} — keep catching`);
    else if (caught < NEEDED) io.hint("Almost… the heart is nearly whole");
    else startSweep();
  }

  function startSweep() {
    phase = "sweep";
    sweepT = time + 1.1;
    io.hint("");
    // Every petal in the air, plus a gust of new ones, swirls onto the heart.
    const outline: { x: number; y: number }[] = [];
    const rings = [
      { n: 64, k: 1 },
      { n: 46, k: 0.84 },
    ];
    for (const r of rings) {
      for (let i = 0; i < r.n; i++) {
        const p = heartAt((i / r.n) * Math.PI * 2 + (r.k < 1 ? 0.05 : 0));
        outline.push({ x: hx + p.x * S * r.k, y: hy + p.y * S * r.k });
      }
    }
    const free = petals.filter((p) => p.state === "fall");
    while (free.length < outline.length) {
      spawn(true);
      free.push(petals[petals.length - 1]);
    }
    let end = 0;
    outline.forEach((pt, i) => {
      const p = free[i];
      p.state = "fly";
      p.fx = p.x;
      p.fy = p.y;
      p.tx = pt.x;
      p.ty = pt.y;
      p.t0 = sweepT + rand() * 1.1;
      p.dur = 1.6 + rand() * 0.6;
      p.swirl = 1;
      p.rot0 = p.rot;
      p.rotT = Math.atan2(pt.x - hx, -(pt.y - hy)) + (rand() - 0.5) * 0.6;
      p.nx = (pt.x - hx) / S;
      p.ny = (pt.y - hy) / S;
      end = Math.max(end, p.t0 + p.dur);
    });
    // Anything left over just keeps falling.
    sweepEnd = end;
    io.sound.whoosh();
  }

  function nearestFalling(x: number, y: number, r: number) {
    let best: Petal | null = null;
    let bd = r * r;
    for (const p of petals) {
      if (p.state !== "fall") continue;
      const d = (p.x - x) ** 2 + (p.y - y) ** 2;
      if (d < bd) {
        bd = d;
        best = p;
      }
    }
    return best;
  }

  function segDist2(px: number, py: number, ax: number, ay: number, bx: number, by: number) {
    const dx = bx - ax;
    const dy = by - ay;
    const L = dx * dx + dy * dy;
    const u = L ? clamp(((px - ax) * dx + (py - ay) * dy) / L) : 0;
    const qx = ax + dx * u - px;
    const qy = ay + dy * u - py;
    return qx * qx + qy * qy;
  }

  // -------------------------------------------------------------------------

  function frame(dt: number, t: number) {
    time = t;
    const { dpr } = stage;

    // Keep the rain going; denser before the heart is whole.
    const falling = petals.reduce((n, p) => n + (p.state === "fall" ? 1 : 0), 0);
    const rate = phase === "rain" ? 2 : 1.4;
    spawnAcc += dt * rate;
    while (spawnAcc > 1) {
      spawnAcc -= 1;
      if (falling < 28) spawn();
    }
    if (phase === "rain" && falling < 5) spawn();

    if (phase === "sweep" && time > sweepEnd) {
      phase = "named";
      io.sound.swell();
      sparkle(hx, hy, 80, S * 1.6);
      pulseT = time;
      namedT = time;
    }
    if (phase === "named" && time > namedT + 1.4) {
      phase = "done";
      io.finale();
      io.hint("Keep catching — there are more words in the rain");
    }
    // Once the heart is done, point out the swing if they haven't found it.
    if (phase === "done" && !swingTipped && pushes === 0 && time > namedT + 9) {
      swingTipped = true;
      io.hint("Tap the swing to give it a push");
    }
    if (phase === "rain" && !stuckTipped && time - lastCatch > 8 && time > 7) {
      stuckTipped = true;
      io.hint("Tip: swipe across the petals as they fall");
    }

    // --- Backdrop ---------------------------------------------------------
    ctx.drawImage(day.back, 0, 0, w, h);
    drawSky(ctx, day, dt, t, w, h);
    if (day.swing) drawSwing(ctx, day.swing, t, dt);
    drawMotes(ctx, motes, dt, t, w, h);

    // --- The heart, waiting --------------------------------------------------
    const beat = Math.pow(Math.max(0, Math.sin(t * 2.6)), 12);
    const named = phase === "named" || phase === "done";
    const pulse = named ? 1 + beat * 0.03 + clamp(1 - (time - pulseT) / 0.6) * 0.06 : 1;
    if (!named) {
      ctx.setLineDash([2, 8]);
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = `rgba(150,30,70,${0.32 + 0.1 * Math.sin(t * 1.6)})`;
      heartPath(ctx, hx, hy, S);
      ctx.stroke();
      ctx.setLineDash([]);
      // The part of the outline the caught petals have claimed, lit.
      if (caught > 0) {
        const steps = 90;
        const upto = Math.round((caught / NEEDED) * steps);
        ctx.beginPath();
        for (let i = 0; i <= upto; i++) {
          const p = heartAt((i / steps) * Math.PI * 2);
          if (i === 0) ctx.moveTo(hx + p.x * S, hy + p.y * S);
          else ctx.lineTo(hx + p.x * S, hy + p.y * S);
        }
        ctx.lineCap = "round";
        ctx.strokeStyle = "rgba(255,255,255,0.55)";
        ctx.lineWidth = 8;
        ctx.stroke();
        ctx.strokeStyle = "rgba(170,30,80,0.75)";
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    } else {
      ctx.globalCompositeOperation = "lighter";
      stamp(ctx, glow("#fff1f4", 0.35), hx, hy + S * 0.05, S * 3 * pulse, 0.35 + beat * 0.1);
      ctx.globalCompositeOperation = "source-over";
    }

    // --- Petals --------------------------------------------------------------
    // A pulsing ring round the easiest petal, until the first catch.
    let guide: Petal | null = null;
    if (caught === 0 && phase === "rain") {
      let bd = Infinity;
      for (const p of petals) {
        if (p.state !== "fall" || p.y < h * 0.12 || p.y > h * 0.7) continue;
        const d = Math.abs(p.x - w / 2) + Math.abs(p.y - h * 0.4);
        if (d < bd) {
          bd = d;
          guide = p;
        }
      }
    }

    let n = 0;
    for (const p of petals) {
      let alpha = 1;
      let sx = 1;
      if (p.state === "fall") {
        p.y += p.vy * dt;
        p.x += Math.cos(t * 0.9 + p.phase) * p.sway * dt + 8 * dt;
        p.rot += p.vr * dt;
        sx = 0.2 + 0.8 * Math.abs(Math.cos(t * p.spin + p.phase));
        if (p.y > h + 40 || p.x > w + 60) continue;
      } else if (p.state === "fly") {
        const u = (time - p.t0) / p.dur;
        if (u < 0) {
          // Waiting its turn: still drifting, so the flight starts from here.
          p.y += p.vy * 0.35 * dt;
          p.x += Math.cos(t * 0.9 + p.phase) * p.sway * 0.5 * dt;
          p.rot += p.vr * dt;
          p.fx = p.x;
          p.fy = p.y;
          p.rot0 = p.rot;
          sx = 0.2 + 0.8 * Math.abs(Math.cos(t * p.spin + p.phase));
        } else if (p.swirl < 0) {
          // A post-finale catch: up, bright, gone.
          if (u >= 1) continue;
          p.y = lerp(p.fy, p.ty, easeOutCubic(u));
          alpha = 1 - u;
          p.scale *= 1 + dt * 2;
        } else if (u >= 1) {
          p.state = "heart";
          p.x = p.tx;
          p.y = p.ty;
          p.rot = p.rotT;
          if (p.swirl === 0) sparkle(p.x, p.y, 8, 60);
        } else {
          const e = p.swirl ? easeInOut(u) : easeOutCubic(u);
          if (p.swirl) {
            // Spiral in around the heart's centre rather than flying straight.
            const a0 = Math.atan2(p.fy - hy, p.fx - hx);
            const a1 = Math.atan2(p.ty - hy, p.tx - hx);
            const r0 = Math.hypot(p.fx - hx, p.fy - hy);
            const r1 = Math.hypot(p.tx - hx, p.ty - hy);
            let da = a1 - a0;
            while (da < 0) da += Math.PI * 2;
            const a = a0 + (da + Math.PI * 2) * e;
            const r = lerp(r0, r1, e);
            p.x = hx + Math.cos(a) * r;
            p.y = hy + Math.sin(a) * r;
          } else {
            const lift = Math.sin(Math.PI * e) * 60;
            p.x = lerp(p.fx, p.tx, e);
            p.y = lerp(p.fy, p.ty, e) - lift;
          }
          p.rot = lerp(p.rot0, p.rotT, e);
          sx = lerp(0.3 + 0.7 * Math.abs(Math.cos(t * p.spin * 2 + p.phase)), 1, e);
        }
      }
      const sc = p.state === "heart" ? p.scale * 1.15 * pulse : p.scale;
      const px = p.state === "heart" ? hx + (p.x - hx) * pulse : p.x;
      const py = p.state === "heart" ? hy + (p.y - hy) * pulse : p.y;
      ctx.globalAlpha = alpha;
      drawSprite(ctx, dpr, p.sprite, px, py, p.rot, sc, sx, 1);
      petals[n++] = p;
    }
    petals.length = n;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalAlpha = 1;

    if (guide) {
      const ph = (t * 0.9) % 1;
      ctx.strokeStyle = `rgba(150,30,70,${0.7 * (1 - ph)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(guide.x, guide.y, 18 + ph * 26, 0, Math.PI * 2);
      ctx.stroke();
    }

    // The tree sits in front of the petals that are still leaving it.
    ctx.drawImage(day.front, 0, 0, w, h);

    // --- Their name, inside the heart ---------------------------------------
    if (named && nameSprite) {
      const e = easeOutCubic(clamp((time - namedT) / 1.2));
      const sc = (0.9 + 0.1 * e) * pulse;
      ctx.globalAlpha = e;
      ctx.drawImage(
        nameSprite.canvas,
        hx - (nameSprite.w * sc) / 2,
        hy - S * 0.08 - (nameSprite.h * sc) / 2,
        nameSprite.w * sc,
        nameSprite.h * sc,
      );
      ctx.globalAlpha = 1;
    }

    // --- Words rising from caught petals ------------------------------------
    let m = 0;
    for (const f of floats) {
      const u = (time - f.t0) / 2.6;
      if (u >= 1) continue;
      const a = u < 0.12 ? u / 0.12 : 1 - (u - 0.12) / 0.88;
      const rise = easeOutCubic(u) * 70;
      const sc = 0.85 + 0.15 * easeOutCubic(Math.min(1, u * 4));
      ctx.globalAlpha = clamp(a);
      ctx.drawImage(f.sprite.canvas, f.x - (f.sprite.w * sc) / 2, f.y - rise - (f.sprite.h * sc) / 2, f.sprite.w * sc, f.sprite.h * sc);
      floats[m++] = f;
    }
    floats.length = m;
    ctx.globalAlpha = 1;

    stepParticles(sparks, dt);
    drawParticles(ctx, sparks, 5);
  }

  return {
    frame,
    resize() {
      layout();
    },
    down(x, y) {
      last = { x, y };
      const p = nearestFalling(x, y, 46);
      if (p) {
        catchPetal(p);
        return;
      }
      if (day.swing && swingHit(day.swing, x, y)) {
        const amp = pushSwing(day.swing);
        pushes++;
        io.sound.whoosh();
        io.sound.note(PENTA[Math.min(PENTA.length - 1, Math.round(amp * 14))], 0.07);
        sparkle(day.swing.sx, day.swing.sy, 10, 70);
        // A good push shakes the branch: a few petals let go.
        const shake = 2 + Math.round(amp * 8);
        for (let i = 0; i < shake; i++) spawn(false, { x: day.swing.x, y: day.swing.y - 20 });
        if (pushes === 1 && phase === "done") io.hint("Higher! Keep pushing ✨");
        return;
      }
      if ((phase === "named" || phase === "done") && Math.hypot(x - hx, y - hy) < S) {
        pulseT = time;
        io.sound.twinkle(784);
        sparkle(x, y, 16);
      }
    },
    move(x, y, _e, pressed) {
      if (!pressed || !last) {
        last = null;
        return;
      }
      for (const p of petals) {
        if (p.state !== "fall") continue;
        if (segDist2(p.x, p.y, last.x, last.y, x, y) < 34 * 34) catchPetal(p);
      }
      last = { x, y };
    },
    up() {
      last = null;
    },
    key() {
      const p = nearestFalling(w / 2, h / 2, Math.max(w, h));
      if (p) catchPetal(p);
    },
  };
};
