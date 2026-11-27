// Love scene 1 — Blooming Rose.
//
// A sunlit garden in the late afternoon. A single rosebud on its stem. The recipient presses and holds, and the
// rose opens ring by ring — a heartbeat under their finger, a note for every
// ring of petals. In full bloom the outer petals let go, drift off on the
// breeze, and a flurry of petals settles into their name. Afterwards the name
// is theirs to brush through; the petals always find their way home.

import {
  clamp,
  damp,
  drawParticles,
  easeOutCubic,
  glow,
  hashString,
  lerp,
  mulberry32,
  stamp,
  stepParticles,
  type Particle,
  type SceneFactory,
} from "./engine";
import {
  PENTA,
  PETAL_COLORS,
  ROSE_RAMP,
  drawSprite,
  leafSprite,
  namePoints,
  petalSprite,
  type Sprite,
} from "./loveKit";
import { drawButterflies, drawMotes, drawSky, makeMotes, roseGarden, type Daylight } from "./daylight";

interface RosePetal {
  ring: number;
  a: number;
  len: number;
  sprite: Sprite;
  gone: boolean;
}

interface Drift {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vr: number;
  scale: number;
  phase: number;
  spin: number;
  sprite: Sprite;
  life: number;
}

interface NamePetal {
  hx: number;
  hy: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  sx: number;
  sy: number;
  cx: number;
  cy: number;
  t0: number;
  dur: number;
  rot: number;
  rot0: number;
  spin: number;
  scale: number;
  phase: number;
  sprite: Sprite;
  landed: boolean;
}

/** Petals per ring, inside out. */
const RINGS = [3, 4, 5, 6, 7, 8];
const HOLD_S = 5.2;
const SPRITE = 128;

export const createRoseBloom: SceneFactory = (stage, io) => {
  const { ctx } = stage;
  const rand = mulberry32(hashString(`${io.seed}:rose`));
  const name = io.to.trim() || "You";

  let w = 0;
  let h = 0;
  let day: Daylight;
  let motes: ReturnType<typeof makeMotes> = [];
  let cx = 0;
  let cy = 0;
  let R = 0;
  let petals: RosePetal[] = [];

  let k = 0;
  let holding = false;
  let everHeld = false;
  let lastRelease = -10;
  const popped = RINGS.map(() => false);
  let pops = 0;
  let stage2: "bud" | "bloomed" | "flying" | "done" = "bud";
  let bloomT = Infinity;
  let flightEnd = Infinity;

  const drifts: Drift[] = [];
  let np: NamePetal[] = [];
  let homes: { x: number; y: number }[] = [];
  let petalPx = 16;
  const sparks: Particle[] = [];

  let time = 0;
  let pointer = { x: -999, y: -999, on: false };
  let lastBrushNote = 0;
  let lastLand = 0;
  let pollenAcc = 0;
  let hintStep = 0;
  let stuckTipped = false;

  function layout() {
    w = stage.w;
    h = stage.h;
    cx = w / 2;
    cy = h * 0.58;
    R = Math.min(w * 0.36, h * 0.21);
    day = roseGarden(w, h, io.seed);
    motes = makeMotes(rand, w, h, Math.round(clamp((w * h) / 30000, 14, 40)));

    const r2 = mulberry32(hashString(`${io.seed}:petals`));
    const keepGone = petals.length ? petals.map((p) => p.gone) : null;
    petals = [];
    RINGS.forEach((n, i) => {
      for (let j = 0; j < n; j++) {
        petals.push({
          ring: i,
          a: (j / n) * Math.PI * 2 + i * 2.39 + (r2() - 0.5) * 0.25,
          len: R * (0.3 + 0.135 * i) * (0.92 + r2() * 0.14),
          sprite: petalSprite(ROSE_RAMP[i], SPRITE),
          gone: false,
        });
      }
    });
    if (keepGone && keepGone.length === petals.length) petals.forEach((p, i) => (p.gone = keepGone[i]));
    void buildName();
  }

  let nameBuild = 0;
  async function buildName() {
    const id = ++nameBuild;
    const res = await namePoints(name, w, h, w / 2, h * 0.2, w * 0.86, Math.min(h * 0.14, 112), 460);
    if (id !== nameBuild) return;
    homes = res.pts.sort((a, b) => a.x - b.x);
    petalPx = clamp(res.gap * 2.2, 9, 18);
    // Resized after the flight: everyone is simply home already.
    if (stage2 === "flying" || stage2 === "done") spawnNamePetals(true);
  }

  function spawnNamePetals(instant: boolean) {
    if (!homes.length) return;
    const minX = homes[0].x;
    const span = Math.max(1, homes[homes.length - 1].x - minX);
    np = homes.map((p) => {
      const a = rand() * Math.PI * 2;
      const r = R * (0.3 + rand() * 0.5);
      const sx = cx + Math.cos(a) * r;
      const sy = cy + Math.sin(a) * r * 0.8;
      const sprite = petalSprite(PETAL_COLORS[Math.floor(rand() * PETAL_COLORS.length)], 48);
      const rot = (rand() - 0.5) * 2.4;
      return {
        hx: p.x,
        hy: p.y,
        x: instant ? p.x : sx,
        y: instant ? p.y : sy,
        vx: 0,
        vy: 0,
        sx,
        sy,
        // Each petal arcs up and over on its own breath of wind.
        cx: lerp(sx, p.x, 0.5) + (rand() - 0.3) * w * 0.35,
        cy: Math.min(sy, p.y) - h * (0.08 + rand() * 0.18),
        t0: time + ((p.x - minX) / span) * 2.1 + rand() * 0.3,
        dur: 1.4 + rand() * 0.7,
        rot,
        rot0: rot + (rand() - 0.5) * 9,
        spin: 6 + rand() * 6,
        scale: (petalPx / 48) * (0.8 + rand() * 0.45),
        phase: rand() * Math.PI * 2,
        sprite,
        landed: instant,
      };
    });
    flightEnd = instant ? time : Math.max(...np.map((p) => p.t0 + p.dur));
  }

  layout();
  io.hint("Press and hold the rosebud — it opens for you");

  // -------------------------------------------------------------------------

  function sparkle(x: number, y: number, n: number, spread = 120) {
    for (let i = 0; i < n; i++) {
      const a = rand() * Math.PI * 2;
      const s = spread * (0.3 + rand() * 0.7);
      sparks.push({
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s - 20,
        life: 0.7 + rand() * 0.7,
        max: 1.4,
        color: rand() < 0.45 ? "#ffcf6e" : rand() < 0.5 ? "#ff7a9c" : "#ffffff",
        size: 1.6 + rand() * 1.2,
        drag: 0.93,
        gravity: 30,
        twinkle: true,
      });
    }
  }

  function scatter(x: number, y: number, n: number) {
    for (let i = 0; i < n; i++) {
      const a = rand() * Math.PI * 2;
      const s = 60 + rand() * 140;
      drifts.push({
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s - 60,
        rot: rand() * 6,
        vr: (rand() - 0.5) * 5,
        scale: (petalPx / 48) * (1 + rand() * 0.8),
        phase: rand() * 6,
        spin: 3 + rand() * 4,
        sprite: petalSprite(PETAL_COLORS[Math.floor(rand() * PETAL_COLORS.length)], 48),
        life: 3 + rand() * 2,
      });
    }
  }

  function bloom() {
    stage2 = "bloomed";
    bloomT = time;
    holding = false;
    io.sound.setHiss(0);
    io.sound.swell();
    io.hint("");
    sparkle(cx, cy, 70, 260);
  }

  function letGo() {
    stage2 = "flying";
    // The outer two rings let go and ride the breeze away.
    for (const p of petals) {
      if (p.ring < RINGS.length - 2) continue;
      p.gone = true;
      const dir = p.a;
      const bx = cx + Math.sin(dir) * p.len * 0.6;
      const by = cy - Math.cos(dir) * p.len * 0.6;
      drifts.push({
        x: bx,
        y: by,
        vx: Math.sin(dir) * (40 + rand() * 60) + 30,
        vy: -Math.cos(dir) * (40 + rand() * 50) - 30,
        rot: dir,
        vr: (rand() - 0.5) * 2.5,
        scale: (p.len / SPRITE) * 0.7,
        phase: rand() * 6,
        spin: 1.5 + rand() * 2,
        sprite: p.sprite,
        life: 3 + rand() * 1.5,
      });
    }
    io.sound.whoosh();
    spawnNamePetals(false);
    io.hint("Watch where the petals land ✨");
  }

  // -------------------------------------------------------------------------

  function frame(dt: number, t: number) {
    time = t;
    const { dpr } = stage;

    // Bloom progress.
    if (stage2 === "bud" && holding) {
      k = Math.min(1, k + dt / HOLD_S);
      pollenAcc += dt * (16 + k * 30);
      while (pollenAcc > 1) {
        pollenAcc -= 1;
        const a = rand() * Math.PI * 2;
        const r = rand() * R * (0.25 + k * 0.5);
        sparks.push({
          x: cx + Math.cos(a) * r,
          y: cy + Math.sin(a) * r * 0.8,
          vx: (rand() - 0.5) * 20,
          vy: -30 - rand() * 50,
          life: 1.2 + rand() * 0.8,
          max: 2,
          color: rand() < 0.6 ? "#f5b942" : "#ff8fae",
          size: 1.4 + rand(),
          drag: 0.985,
          gravity: -8,
        });
      }
      io.sound.setHiss(0.04 + k * 0.08, 6000 + k * 2500);
      if (hintStep < 2 && k > 0.62) {
        hintStep = 2;
        io.hint("Almost in full bloom…");
      }
      if (k >= 1) bloom();
    }
    if (stage2 === "bloomed" && time > bloomT + 1.5 && homes.length) letGo();
    if (stage2 === "flying" && time > flightEnd + 0.4) {
      stage2 = "done";
      io.finale();
      io.sound.twinkle();
      io.hint("Brush the petals — they always find their way back");
    }
    if (!everHeld && !stuckTipped && time > 6) {
      stuckTipped = true;
      io.hint("Tip: press anywhere and keep your finger down");
    }

    // --- Backdrop ---------------------------------------------------------
    ctx.drawImage(day.back, 0, 0, w, h);
    drawSky(ctx, day, dt, t, w, h);
    drawMotes(ctx, motes, dt, t, w, h);
    drawButterflies(ctx, day, dt, t, w, h, { x: cx, y: cy, r: R * 1.5 });

    // A pool of warm light round the rose, brighter as it opens.
    ctx.globalCompositeOperation = "lighter";
    stamp(ctx, glow("#ffd6b0", 0.3), cx, cy, R * (3 + k * 1.4), 0.08 + k * 0.14);
    ctx.globalCompositeOperation = "source-over";

    // --- Stem and leaves --------------------------------------------------
    const sway = Math.sin(t * 0.8) * 0.02;
    ctx.strokeStyle = "#2c4a30";
    ctx.lineCap = "round";
    ctx.lineWidth = Math.max(4, R * 0.07);
    ctx.beginPath();
    // Starts under the head, so it never shows through the open petals.
    ctx.moveTo(cx, cy + R * 0.3);
    ctx.quadraticCurveTo(cx + w * 0.07, cy + (h - cy) * 0.55, cx - w * 0.03, h + 10);
    ctx.stroke();
    const leaf = leafSprite(SPRITE);
    const ls = (R * 0.75) / SPRITE;
    drawSprite(ctx, dpr, leaf, cx + w * 0.045, cy + (h - cy) * 0.42, 0.95 + sway, ls, 1, 1, 0.5, 1);
    drawSprite(ctx, dpr, leaf, cx + w * 0.03, cy + (h - cy) * 0.68, -1.05 - sway, ls * 0.85, 1, 1, 0.5, 1);
    // Sepals round the head.
    // Sepals round the head: they cup the bud, then the opening petals hide them.
    ctx.globalAlpha = clamp(1 - k * 1.1, 0, 1);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + 0.3;
      drawSprite(ctx, dpr, leaf, cx, cy, a + sway, (R * 0.42) / SPRITE, 0.55, 1, 0.5, 1);
    }
    ctx.globalAlpha = 1;

    // --- The rose ---------------------------------------------------------
    const beat = holding ? Math.pow(Math.max(0, Math.sin(t * 7.4)), 10) : 0;
    const breathe = 1 + beat * 0.035 + Math.sin(t * 1.4) * 0.006;
    for (let i = RINGS.length - 1; i >= 0; i--) {
      const outer = (RINGS.length - 1 - i) / (RINGS.length - 1);
      const start = outer * 0.58;
      const raw = clamp((k - start) / 0.42);
      // A touch of overshoot, so each ring *opens* rather than slides.
      const e = raw === 0 ? 0 : 1 + 2.2 * Math.pow(raw - 1, 3) + 1.2 * Math.pow(raw - 1, 2);
      if (!popped[i] && raw > 0.5) {
        popped[i] = true;
        io.sound.note(PENTA[Math.min(PENTA.length - 1, 2 + pops++)], 0.08);
        sparkle(cx, cy, 10, R * 1.4);
      }
      const bud = 0.34 + 0.05 * (i / RINGS.length);
      const scale = lerp(bud, 1, e) * breathe;
      const sy = lerp(0.62, 1, clamp(e));
      for (const p of petals) {
        if (p.ring !== i || p.gone) continue;
        const rot = p.a + (1 - clamp(e)) * 0.55;
        const r0 = p.len * 0.06 * e;
        drawSprite(
          ctx,
          dpr,
          p.sprite,
          cx + Math.sin(rot) * r0,
          cy - Math.cos(rot) * r0,
          rot,
          (p.len / SPRITE) * scale,
          1,
          sy,
          0.5,
          1,
        );
      }
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Heart of the rose, glowing as it opens.
    ctx.globalCompositeOperation = "lighter";
    stamp(ctx, glow("#ffd9a0", 0.25), cx, cy, R * (0.4 + k * 0.6) * breathe, 0.15 + k * 0.3 + beat * 0.25);
    if (stage2 === "bloomed") {
      const f = clamp(1 - (time - bloomT) / 1.2);
      stamp(ctx, glow("#fff4e6", 0.3), cx, cy, R * 4, f * 0.4);
    }
    ctx.globalCompositeOperation = "source-over";

    // Progress ring while it is still a bud: how much more holding it wants.
    if (stage2 === "bud") {
      const rr = R * 1.18;
      if (!everHeld) {
        // Before the first touch: a slow ripple saying "here".
        const ph = (t * 0.7) % 1;
        ctx.strokeStyle = `rgba(255,255,255,${0.85 * (1 - ph)})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx, cy, R * (0.35 + ph * 0.6), 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.strokeStyle = "rgba(255,255,255,0.35)";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(cx, cy, rr, 0, Math.PI * 2);
        ctx.stroke();
        ctx.lineCap = "round";
        ctx.strokeStyle = "rgba(150,30,70,0.28)";
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(cx, cy, rr, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k);
        ctx.stroke();
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 3;
        ctx.stroke();
        const ea = -Math.PI / 2 + Math.PI * 2 * k;
        ctx.globalCompositeOperation = "lighter";
        stamp(ctx, glow("#ffe2c8"), cx + Math.cos(ea) * rr, cy + Math.sin(ea) * rr, 22, 0.8);
        ctx.globalCompositeOperation = "source-over";
      }
    }

    // --- Drifting petals ---------------------------------------------------
    let n = 0;
    for (const d of drifts) {
      d.life -= dt;
      if (d.life <= 0 || d.y > h + 40) continue;
      d.vx = d.vx * damp(0.985, dt) + 14 * dt;
      d.vy = d.vy * damp(0.985, dt) + 26 * dt;
      d.x += (d.vx + Math.sin(t * 1.7 + d.phase) * 22) * dt;
      d.y += d.vy * dt;
      d.rot += d.vr * dt;
      const flip = Math.cos(t * d.spin + d.phase);
      ctx.globalAlpha = clamp(d.life / 1.2);
      drawSprite(ctx, dpr, d.sprite, d.x, d.y, d.rot, d.scale, Math.abs(flip) * 0.8 + 0.2, 1);
      drifts[n++] = d;
    }
    drifts.length = n;
    ctx.globalAlpha = 1;

    // --- The name ----------------------------------------------------------
    let landedNow = 0;
    for (const p of np) {
      if (!p.landed) {
        const u = (time - p.t0) / p.dur;
        if (u < 0) continue;
        if (u >= 1) {
          p.landed = true;
          p.x = p.hx;
          p.y = p.hy;
          landedNow++;
        } else {
          const e = easeOutCubic(u);
          const a = 1 - e;
          p.x = a * a * p.sx + 2 * a * e * p.cx + e * e * p.hx;
          p.y = a * a * p.sy + 2 * a * e * p.cy + e * e * p.hy;
          const rot = lerp(p.rot0, p.rot, e);
          const flip = 0.3 + 0.7 * Math.abs(Math.cos((1 - u) * p.spin));
          drawSprite(ctx, dpr, p.sprite, p.x, p.y, rot, p.scale * (1.5 - 0.5 * e), flip, 1);
          continue;
        }
      }
      // Home: springs back from wherever a finger pushed it.
      if (pointer.on) {
        const dx = p.x - pointer.x;
        const dy = p.y - pointer.y;
        const d2 = dx * dx + dy * dy;
        const rr = 58;
        if (d2 < rr * rr && d2 > 0.01) {
          const d = Math.sqrt(d2);
          const f = (1 - d / rr) * 1400;
          p.vx += (dx / d) * f * dt;
          p.vy += (dy / d) * f * dt;
          if (time - lastBrushNote > 0.14) {
            lastBrushNote = time;
            io.sound.note(PENTA[Math.floor(rand() * PENTA.length)], 0.035);
          }
        }
      }
      p.vx += (p.hx - p.x) * 30 * dt;
      p.vy += (p.hy - p.y) * 30 * dt;
      const dmp = damp(0.86, dt);
      p.vx *= dmp;
      p.vy *= dmp;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const idle = Math.sin(t * 1.3 + p.phase) * 0.12;
      drawSprite(ctx, dpr, p.sprite, p.x, p.y, p.rot + idle + p.vx * 0.004, p.scale, 1, 1);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (landedNow && time - lastLand > 0.09) {
      lastLand = time;
      io.sound.note(PENTA[5 + Math.floor(rand() * 5)], 0.025);
    }

    // Foreground foliage, out of focus, framing everything.
    ctx.drawImage(day.front, 0, 0, w, h);

    stepParticles(sparks, dt);
    drawParticles(ctx, sparks, 5);
  }

  return {
    frame,
    resize() {
      layout();
    },
    down(x, y) {
      pointer = { x, y, on: true };
      if (stage2 === "bud") {
        holding = true;
        if (!everHeld) {
          everHeld = true;
          hintStep = 1;
          io.hint("Keep holding… it's opening");
        } else if (hintStep === 1 && k > 0.05) {
          io.hint("Keep holding… it's opening");
        }
        io.sound.note(PENTA[0], 0.05);
        return;
      }
      if (stage2 === "done") {
        const near = Math.hypot(x - cx, y - cy) < R;
        if (near) {
          sparkle(cx, cy, 30, 200);
          io.sound.twinkle(880);
        } else if (y > h * 0.32) {
          scatter(x, y, 9);
          io.sound.note(PENTA[3 + Math.floor(rand() * 6)], 0.06);
        }
      }
    },
    move(x, y, e, pressed) {
      // A mouse can brush without clicking; a finger only while down.
      pointer = { x, y, on: pressed || e.pointerType === "mouse" };
    },
    up() {
      pointer.on = false;
      if (holding) {
        holding = false;
        io.sound.setHiss(0);
        if (stage2 === "bud" && k < 1 && time - lastRelease > 1.5) {
          lastRelease = time;
          io.hint("Hold a little longer — it's not quite ready");
        }
      }
    },
    key() {
      if (stage2 === "bud") {
        everHeld = true;
        k = Math.min(1, k + 0.2);
        io.sound.note(PENTA[Math.floor(k * 5)], 0.06);
        if (k >= 1) bloom();
      } else if (stage2 === "done") {
        sparkle(cx, cy, 30, 200);
        io.sound.twinkle(880);
      }
    },
    destroy() {
      io.sound.setHiss(0);
    },
  };
};
