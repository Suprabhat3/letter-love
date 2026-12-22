import { EXAMPLE_STAR, readStar, starBounds, type Stroke } from "@/lib/star";
import {
  clamp, easeInOut, easeOutCubic, ensureFont, fitText, fonts, glow, hashString, lerp, makeStars, drawStars,
  mulberry32, offscreen, stamp, type SceneFactory, type Star,
} from "./engine";
import {
  along, ART, buildCity, HORIZON, LENGTH, ROUTE, SHEETS, SLOPE, THINGS, TOP, TOWER,
  type Building, type Prop, type Quad, type SignSpot,
} from "./wholeCityMap";

// "The Whole City": it never snows here; tonight it does, and the power is
// out. The recipient drives an auto-rickshaw carrying a star the sender drew.
// Whatever it passes lights up, four signs say things the sender wrote, and
// from above the streets they lit turn out to be a Christmas tree.

type Phase = "intro" | "drive" | "throw" | "fly" | "rise" | "end";

const DIR = "/openings/city/";
const GOLD = "#ffcf6b";
const BULBS = ["#ff5d5d", "#ffd35a", "#6fe0ff", "#ff8fd0", "#8dff9e", "#fff1c4"];
const smooth = (k: number) => {
  const x = clamp(k);
  return x * x * (3 - 2 * x);
};
const TAU = Math.PI * 2;

/** Cruising speed, units per second. */
const SPEED = 0.8;
/** How far the star's light reaches, units. */
const REACH = 1.02;
const AUTO_W = 0.46;

export const createWholeCity: SceneFactory = (stage, io) => {
  const { ctx } = stage;
  const { script, serif } = fonts();
  const rand = mulberry32(hashString(io.seed));
  const wholeTree = (w = stage.w, h = stage.h) => {
    const top = Math.max(96, Math.min(h * 0.19, 170)), bottom = Math.min(150, h * 0.17);
    const z = Math.min(w / 7.1, (h - top - bottom) / 13);
    // World y at the middle of the screen, with the star just under the names.
    return { x: 0, y: finial.y + 0.55 - (h / 2 - top) / z, z };
  };
  const finial = { x: TOWER.x, y: TOWER.y + ((SHEETS.tower.foot - SHEETS.tower.top) * TOWER.base) / SHEETS.tower.base };
  // Wide enough to fill the screen from above, whichever way a phone is turned.
  const reach = Math.max(...[[stage.w, stage.h], [stage.h, stage.w]].map(([w, h]) => w / wholeTree(w, h).z / 2)) + 0.6;
  const { buildings, spots, props } = buildCity(rand, Math.min(26, reach));
  const tower = buildings.find((b) => b.art === "tower")!;
  const drawn = readStar(io.city?.star);
  const starArt = paintStar(drawn ?? EXAMPLE_STAR);
  const signs = io.city?.signs ?? [];
  // A long full name would be unreadable on a number plate; the first name is not.
  const plate = (io.to.length > 12 ? io.to.split(" ")[0] : io.to || "LetterLove").toLocaleUpperCase();

  // -- art ------------------------------------------------------------------
  const images = new Map<string, HTMLImageElement>();
  let waiting = 0;
  const load = (name: string) => {
    const img = new Image();
    waiting++;
    const done = () => { waiting--; };
    img.onload = () => {
      // Decode off the main thread, so the first frame that draws it is not late.
      img.decode().catch(() => {}).then(() => { images.set(name, img); done(); });
    };
    img.onerror = done;
    img.src = `${DIR}${name}.webp`;
  };
  load("auto");
  load("snow");
  load("far");
  for (const art of ART) {
    load(art);
    load(`${art}-dark`);
  }
  for (const thing of Object.keys(THINGS)) {
    load(thing);
    load(`${thing}-dark`);
  }
  // The drive's tune only hints at "O Christmas Tree"; the second track plays it.
  io.sound.loadMusic(["city-bed", "city-rise"]);
  void ensureFont(`600 20px ${serif}`);
  void ensureFont(`600 20px ${script}`);
  let ground: CanvasPattern | null = null;

  // -- state ----------------------------------------------------------------
  let phase: Phase = "intro";
  let clock = 0; // seconds since the art was ready
  let since = 0; // clock at the start of this phase
  let s = 0.5; // distance driven
  let speed = 0;
  let side = 0; // lateral position on the street
  let facing = 1;
  let pressed = false;
  let cruise = false;
  let coast = 0; // seconds of driving a single tap still buys
  let downAt = 0;
  let downPos = { x: 0, y: 0 };
  let finger = { x: 0, y: 0 };
  let said = "";
  let honked = false;
  let ring = -1; // clock at the last honk
  let glowUp = 0; // the star's brightness, 0..1
  let rolling = true; // the music is at full volume
  let thrownAt = 0;
  let finished = false;
  const signLit = spots.map(() => Infinity);
  const trail: { x: number; y: number }[] = [];
  const cam = { x: 0, y: 0, z: 300 };
  let riseFrom = { ...cam };
  let starAt = { x: 0, y: 0, size: 0, spin: 0 };
  const sparks: { x: number; y: number; vx: number; vy: number; life: number; max: number; color: string }[] = [];
  const flakes = Array.from({ length: 150 }, () => ({
    x: Math.random(), y: Math.random(), z: 0.35 + Math.random() ** 2 * 1.3, p: Math.random() * TAU,
  }));
  let heaven: Star[] = [];
  const makeSky = () => { heaven = makeStars(mulberry32(7), stage.w, stage.h * 0.4, 90); };
  makeSky();

  const hint = (text: string) => {
    if (text === said) return;
    said = text;
    io.hint(text);
  };
  const go = (next: Phase) => { phase = next; since = clock; };
  const playZoom = () => Math.min(Math.max(stage.w * 0.77, 240), stage.h * 0.44);
  const X = (x: number) => stage.w / 2 + (x - cam.x) * cam.z;
  const Y = (y: number) => stage.h / 2 - (y - cam.y) * cam.z;
  const spark = (x: number, y: number, n: number, force: number, colors: readonly string[]) => {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, v = force * (0.3 + Math.random());
      const max = 0.7 + Math.random() * 1.1;
      sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: max, max, color: colors[i % colors.length] });
    }
  };

  // -- light ----------------------------------------------------------------
  const light = (x: number, y: number, reach: number, spread: number) => {
    for (const b of buildings) {
      if (b.lit !== Infinity || b.sign >= 0 || b.art === "tower") continue;
      const d = Math.hypot(b.x - x, (b.y + 0.12 - y) / 0.8);
      if (d < reach) b.lit = clock + d * spread + b.r * 0.35;
    }
    for (const p of props) {
      if (p.lit !== Infinity) continue;
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < reach * 0.8) p.lit = clock + d * spread + p.r * 0.2;
    }
  };
  /** The mains coming back: two false starts, then on. */
  const power = (t: number, r: number) => {
    if (t <= 0) return 0;
    if (t > 0.62) return 1;
    if (t < 0.07) return 0.8;
    if (t < 0.17 + r * 0.05) return 0.12;
    if (t < 0.25) return 0.9;
    if (t < 0.36) return 0.3;
    return lerp(0.6, 1, (t - 0.36) / 0.26);
  };

  // -- steering ---------------------------------------------------------------
  const drive = (dt: number) => {
    const here = along(s);
    let want = 0;
    let lane = 0;
    if (pressed) {
      const dx = finger.x - X(here.x), dy = Y(here.y) - finger.y;
      const n = Math.hypot(1, SLOPE);
      const ahead = (dx * here.dir + dy * SLOPE) / n;
      const across = (dx * SLOPE - dy * here.dir) / n;
      want = clamp(0.62 + ahead / 260, 0.62, 1.15);
      lane = clamp(across / (cam.z * 0.7), -1, 1) * 0.085;
    } else if (cruise || coast > 0) {
      want = 0.95;
    }
    coast = Math.max(0, coast - dt);
    // Slow past a sign, so there is time to read it.
    const slow = spots.reduce((k, spot) => Math.max(k, near(spot)), 0);
    want *= 1 - 0.6 * slow;
    // Roll up to the tower rather than into it.
    const left = LENGTH - s;
    if (left < 0.5) want = Math.max(want, 0.45) * clamp(left / 0.3, 0.12, 1);
    speed += (want * SPEED - speed) * (1 - Math.exp(-dt * (want > speed ? 3 : 5)));
    side += (lane - side) * (1 - Math.exp(-dt * 3.2));
    s = Math.min(LENGTH, s + speed * dt);

    const p = along(s, side);
    const last = trail.at(-1);
    if (!last || Math.hypot(p.x - last.x, p.y - last.y) > 0.1) trail.push({ x: p.x, y: p.y });
    light(p.x, p.y, REACH, 0.16);
    spots.forEach((spot, i) => {
      if (signLit[i] !== Infinity || s < spot.at - 0.85) return;
      signLit[i] = clock;
      buildings.find((b) => b.sign === i)!.lit = clock;
      io.sound.click();
      io.sound.twinkle(1046.5);
    });
    // The tune sinks when the rickshaw stands still.
    if (rolling !== speed > 0.05) {
      rolling = !rolling;
      io.sound.duckMusic(rolling ? 1 : 0.4, 0.8);
    }
    io.sound.setHiss(clamp(speed / SPEED) * 0.07, 210);

    if (s > LENGTH - 0.04) {
      io.sound.setHiss(0);
      speed = 0;
      paintSuburbs();
      go("throw");
    } else if (s > 2.2 && speed < 0.02 && clock - downAt > 3) hint("Hold to keep driving");
    else if (slow > 0.3) hint("");
    else if (s < 2.2) hint(speed > 0.1 ? "The rickshaw follows your finger" : "Hold anywhere to drive");
    else if (!honked && s > 9) hint("Tap to honk");
    else hint("");
  };
  function near(spot: SignSpot) {
    return smooth((s - spot.at + 1.05) / 0.6) * (1 - smooth((s - spot.at - 0.16) / 0.6));
  }

  const honk = () => {
    honked = true;
    ring = clock;
    io.sound.honk();
    const p = along(s, side);
    light(p.x, p.y, 1.7, 0.4);
  };
  const launch = () => {
    if (phase !== "throw" || clock - since < 0.5) return;
    hint("");
    io.sound.whoosh();
    io.sound.sent();
    // The song builds for four bars (7.5 s) and opens up as the whole tree
    // comes into view, so it has to start with the throw.
    thrownAt = clock;
    rolling = true;
    io.sound.duckMusic(1, 0.2);
    io.sound.playMusic("city-rise", { crossfade: 0.7 });
    go("fly");
  };
  const land = () => {
    tower.lit = clock;
    io.sound.bell(784, 0.2);
    io.sound.bell(1047, 0.1, 0.12);
    io.sound.swell();
    spark(finial.x, finial.y, 70, 1.1, ["#fff6d0", GOLD, "#ffe9a8"]);
    riseFrom = { ...cam };
    // The lights run down the hill from the tower, street by street.
    for (const b of buildings) {
      if (b.part && b.lit === Infinity) b.lit = clock + 1.3 + (TOP - b.y) * 0.3 + b.r * 0.5;
    }
    for (const p of props) if (p.lit === Infinity) p.lit = clock + 0.3 + (TOP - p.y) * 0.3;
    go("rise");
  };

  // -- camera -----------------------------------------------------------------
  const moveCamera = (dt: number) => {
    const z = playZoom();
    const p = along(s, side);
    if (phase === "intro") {
      // Open on the number plate, close enough to read the name.
      const k = easeInOut((clock - 2.5) / 2.3);
      const zoom = z * Math.exp(lerp(Math.log(3.5), 0, k));
      cam.z = zoom;
      cam.x = p.x + lerp(-0.03, 0.2, k);
      cam.y = p.y + lerp(0.1, 0.16, k);
      return;
    }
    if (phase === "rise" || phase === "end") {
      const to = wholeTree();
      const k = phase === "end" ? 1 : easeInOut((clock - since - 0.5) / 5.4);
      cam.z = Math.exp(lerp(Math.log(riseFrom.z), Math.log(to.z), k));
      // Pan in screen space, so the tower stays put while the city shrinks around it.
      const pan = k === 1 ? 1 : (1 / riseFrom.z - 1 / cam.z) / (1 / riseFrom.z - 1 / to.z);
      cam.x = lerp(riseFrom.x, to.x, pan);
      cam.y = lerp(riseFrom.y, to.y, pan);
      return;
    }
    let to = { x: p.x + p.dir * 0.2, y: p.y + 0.16, z };
    if (phase === "throw" || phase === "fly") {
      const zoom = Math.min(z, stage.h / 3.1);
      to = { x: 0, y: finial.y - 0.82, z: zoom };
    } else {
      for (const spot of spots) {
        const k = near(spot);
        if (k <= 0) continue;
        // The whole panel, and the rickshaw below it.
        const zoom = clamp(Math.min(stage.w * 0.76, 540, (spot.width * stage.h * 0.5) / (spot.y - p.y)) / spot.width, z, z * 2.5);
        to.z = Math.exp(lerp(Math.log(z), Math.log(zoom), k));
        to.x = lerp(to.x, lerp(spot.x, p.x, 0.12), k);
        to.y = lerp(to.y, lerp(spot.y, p.y, 0.36), k);
      }
    }
    const f = 1 - Math.exp(-dt * (phase === "drive" ? 4.2 : 2.6));
    cam.x += (to.x - cam.x) * f;
    cam.y += (to.y - cam.y) * f;
    cam.z *= (to.z / cam.z) ** f;
  };

  // -- drawing ----------------------------------------------------------------
  const drawGround = () => {
    const { w, h } = stage;
    const horizon = Y(HORIZON - 0.2);
    if (horizon > 0) {
      const sky = ctx.createLinearGradient(0, 0, 0, Math.max(1, horizon));
      sky.addColorStop(0, "#080a24");
      sky.addColorStop(0.7, "#1a1b4d");
      sky.addColorStop(1, "#3a2f74");
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, Math.min(h, horizon) + 1);
      drawStars(ctx, heaven, clock, 0.8 * clamp(horizon / 120));
    }
    const top = Math.max(0, horizon);
    ctx.fillStyle = "#232656";
    ctx.fillRect(0, top, w, h - top);
    const snow = images.get("snow");
    if (snow && !ground) {
      const tile = offscreen(512, 512);
      tile.ctx.drawImage(snow, 0, 0, 512, 512);
      tile.ctx.globalCompositeOperation = "multiply";
      tile.ctx.fillStyle = "#50559a";
      tile.ctx.fillRect(0, 0, 512, 512);
      ground = ctx.createPattern(tile.canvas, "repeat");
    }
    const near = clamp((cam.z - 90) / 90);
    if (ground && near > 0) {
      const k = (cam.z * 1.5) / 512;
      ground.setTransform(new DOMMatrix([k, 0, 0, k, X(0), Y(0)]));
      ctx.globalAlpha = near;
      ctx.fillStyle = ground;
      ctx.fillRect(0, top, w, h - top);
      ctx.globalAlpha = 1;
    }
  };

  const street = (to: number) => {
    ctx.beginPath();
    ctx.moveTo(X(ROUTE[0].x - 0.5), Y(ROUTE[0].y - 0.5 * SLOPE));
    let done = 0;
    for (let i = 1; i < ROUTE.length; i++) {
      const length = Math.hypot(ROUTE[i].x - ROUTE[i - 1].x, ROUTE[i].y - ROUTE[i - 1].y);
      if (done + length >= to) {
        const p = along(to);
        ctx.lineTo(X(p.x), Y(p.y));
        return;
      }
      ctx.lineTo(X(ROUTE[i].x), Y(ROUTE[i].y));
      done += length;
    }
  };

  const drawStreet = () => {
    const { z } = cam;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    street(LENGTH + 1);
    for (const [width, color] of [[0.4, "#565c9f"], [0.34, "#30345f"], [0.27, "#282b52"]] as const) {
      ctx.lineWidth = width * z;
      ctx.strokeStyle = color;
      ctx.stroke();
    }
    // The part they have lit.
    ctx.globalCompositeOperation = "lighter";
    ctx.strokeStyle = "#ff9d3c";
    street(s);
    const far = 1 - clamp((z - 60) / 200);
    for (const [width, alpha] of [[0.62, 0.05 + far * 0.1], [0.36, 0.09 + far * 0.2], [0.15, 0.08 + far * 0.5]] as const) {
      ctx.globalAlpha = alpha;
      ctx.lineWidth = width * z;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
  };

  /** Fairy lights, unspooled behind the rickshaw exactly where it was driven. */
  const drawGarland = () => {
    if (trail.length < 2) return;
    const { z } = cam;
    ctx.beginPath();
    trail.forEach((p, i) => (i ? ctx.lineTo(X(p.x), Y(p.y)) : ctx.moveTo(X(p.x), Y(p.y))));
    ctx.lineWidth = Math.max(0.7, z * 0.006);
    ctx.strokeStyle = "#1c4b3c";
    ctx.stroke();
    const size = Math.max(2.1, z * 0.021);
    ctx.globalCompositeOperation = "lighter";
    trail.forEach((p, i) => {
      const x = X(p.x), y = Y(p.y) + (i % 2 ? size * 0.5 : -size * 0.5);
      if (x < -20 || x > stage.w + 20 || y < -20 || y > stage.h + 20) return;
      const color = BULBS[i % BULBS.length];
      const a = 0.62 + 0.38 * Math.sin(clock * 3.1 + i * 1.9);
      stamp(ctx, glow(color), x, y, size * 6.5, a * 0.8);
      ctx.globalAlpha = 0.55 + a * 0.45;
      ctx.fillStyle = "#fffaf0";
      ctx.beginPath();
      ctx.arc(x, y, size * 0.42, 0, TAU);
      ctx.fill();
    });
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
  };

  const drawBuilding = (b: Building) => {
    const sheet = SHEETS[b.art];
    const size = b.w * cam.z;
    const x = X(b.x), y = Y(b.y);
    const high = sheet.h * size;
    const left = x - size / 2, top = y - sheet.foot * size;
    if (left > stage.w || left + size < 0 || top > stage.h || top + high < 0) return;
    const above = phase === "rise" || phase === "end";
    let on = b.lit === Infinity ? 0 : power(clock - b.lit, b.r);
    // From above, only the tree keeps its lights.
    if (above && !b.part) on *= 1 - smooth((clock - tower.lit - 1.8 - b.r) / 1.6);
    const big = size > 112;
    const far = images.get("far");
    if (b.flip) {
      ctx.save();
      ctx.translate(x * 2, 0);
      ctx.scale(-1, 1);
    }
    const paint = (row: number, alpha: number) => {
      ctx.globalAlpha = alpha;
      const img = big && row < 2 ? images.get(row ? b.art : `${b.art}-dark`) : undefined;
      if (img) ctx.drawImage(img, left, top, size, high);
      else if (far) ctx.drawImage(far, ART.indexOf(b.art) * 128, row * 192, 128, sheet.h * 128, left, top, size, high);
    };
    if (on < 1) paint(0, 1);
    if (on > 0) {
      // Seen from high enough, a lit house is a branch.
      const leaf = above && !big && b.part && b.sign < 0 && b !== tower
        ? smooth((clock - (tower.lit + 2.2 + (TOP - b.y) * 0.22 + b.r * 0.5)) / 0.9) : 0;
      if (leaf < 1) paint(1, on);
      if (leaf > 0) paint(b.part === 2 ? 3 : 2, leaf);
    }
    ctx.globalAlpha = 1;
    if (b.flip) ctx.restore();
    if (b.sign >= 0 && size > 90) drawSign(b, left, top, size, on);
  };

  /** Lamps, trees and everyone who is out in the snow. Too small to matter from above. */
  const drawProp = (p: Prop) => {
    const fade = clamp((cam.z - 75) / 55);
    if (fade <= 0) return;
    const sheet = THINGS[p.thing];
    const size = p.w * cam.z;
    const x = X(p.x), high = size * sheet.h;
    // The family bounces when the star lands.
    const hop = p.thing === "family" && tower.lit !== Infinity ? Math.abs(Math.sin((clock - tower.lit) * 6)) * size * 0.05 : 0;
    const y = Y(p.y) - hop;
    const top = y - size * sheet.foot;
    if (x + size < 0 || x - size > stage.w || top > stage.h || top + high * 1.2 < 0) return;
    const on = p.lit === Infinity ? 0 : p.thing === "lamp" ? power(clock - p.lit, p.r) : smooth((clock - p.lit) / 0.6);
    const flame = p.thing === "chai-stall" ? 1 : p.thing === "lamp" ? on : 0;
    ctx.globalAlpha = fade * 0.4;
    ctx.fillStyle = "#0a0a26";
    ctx.beginPath();
    ctx.ellipse(x, Y(p.y) - size * 0.03, size * (p.thing === "lamp" || p.thing === "tree" ? 0.2 : 0.36), size * 0.09, 0, 0, TAU);
    ctx.fill();
    if (p.thing === "family" && on > 0) {
      ctx.globalCompositeOperation = "lighter";
      stamp(ctx, glow("#ffb04a", 0.25), x, y - size * 0.35, size * 1.9, on * fade * 0.22);
      ctx.globalCompositeOperation = "source-over";
    }
    if (p.flip) {
      ctx.save();
      ctx.translate(x * 2, 0);
      ctx.scale(-1, 1);
    }
    const left = x - size * sheet.mid;
    const dark = images.get(`${p.thing}-dark`), day = images.get(p.thing);
    ctx.globalAlpha = fade;
    if (on < 1 && dark) ctx.drawImage(dark, left, top, size, high);
    ctx.globalAlpha = fade * on;
    if (on > 0 && day) ctx.drawImage(day, left, top, size, high);
    if (p.flip) ctx.restore();
    if (flame > 0) {
      ctx.globalCompositeOperation = "lighter";
      const lamp = p.thing === "lamp";
      const gx = lamp ? x : left + size * 0.74, gy = top + size * (lamp ? 0.62 : 0.43);
      stamp(ctx, glow("#ffb04a", 0.25), gx, gy, cam.z * (lamp ? 0.5 : 0.42), 0.55 * flame * fade * (0.94 + 0.06 * Math.sin(clock * 9 + p.r * 40)));
      ctx.globalCompositeOperation = "source-over";
    }
    if (p.thing === "dog" && cam.z > 200) {
      ctx.fillStyle = "#e6e9ff";
      ctx.textAlign = "center";
      for (let i = 0; i < 2; i++) {
        const k = (clock * 0.36 + i / 2) % 1;
        ctx.globalAlpha = Math.sin(k * Math.PI) * 0.85;
        ctx.font = `italic 700 ${size * (0.12 + k * 0.1)}px ${serif}`;
        ctx.fillText("z", x - size * (0.38 + k * 0.16), y - size * (0.5 + k * 0.5));
      }
    }
    ctx.globalAlpha = 1;
  };

  /** From above, one lit house in seven hangs on the tree as a bauble. */
  const drawBaubles = () => {
    if (phase !== "rise" && phase !== "end") return;
    ctx.globalCompositeOperation = "lighter";
    for (const b of buildings) {
      if (b.part !== 1 || b.sign >= 0 || b.r < 0.86) continue;
      const k = smooth((clock - tower.lit - 3.4 - (TOP - b.y) * 0.22) / 0.8);
      if (k <= 0) continue;
      const x = X(b.x), y = Y(b.y + 0.4), a = k * (0.8 + 0.2 * Math.sin(clock * 2.2 + b.r * 90));
      const color = BULBS[Math.floor(b.r * 9973) % 5];
      stamp(ctx, glow(color, 0.3), x, y, cam.z * 0.7, a);
      stamp(ctx, glow("#fffaf0", 0.4), x, y, cam.z * 0.2, a);
    }
    ctx.globalCompositeOperation = "source-over";
  };

  // Seen from above there are thousands of dark houses outside the tree. They
  // never change, so they are painted once and drawn as a single picture.
  let suburbs: { canvas: HTMLCanvasElement; x: number; y: number; w: number; h: number } | null = null;
  const paintSuburbs = () => {
    const far = images.get("far");
    if (!far) return;
    const to = wholeTree();
    const wide = Math.min(reach, stage.w / to.z / 2 + 0.6);
    const x = -wide, y = HORIZON + 0.9, w = wide * 2, h = y + 6.4;
    const z = Math.min(to.z * stage.dpr * 1.25, 3600 / w);
    const o = offscreen(w * z, h * z);
    o.ctx.globalAlpha = 0.62; // sinks them into the haze
    for (const b of buildings) {
      if (b.part || Math.abs(b.x) > wide + 0.5) continue;
      const sheet = SHEETS[b.art], size = b.w * z;
      o.ctx.drawImage(far, ART.indexOf(b.art) * 128, 0, 128, sheet.h * 128,
        (b.x - x) * z - size / 2, (y - b.y) * z - sheet.foot * size, size, sheet.h * size);
    }
    suburbs = { canvas: o.canvas, x, y, w, h };
  };

  /** Runs `draw` in a flat W × H box laid onto a painted panel. */
  const onPanel = (quad: Quad, left: number, top: number, size: number, flip: boolean, draw: (w: number, h: number) => void) => {
    const k = size / 1200;
    const at = ([x, y]: readonly [number, number]) => [left + (flip ? 1200 - x : x) * k, top + y * k] as const;
    const [a, b, c] = flip ? [at(quad[1]), at(quad[0]), at(quad[2])] : [at(quad[0]), at(quad[1]), at(quad[3])];
    const w = Math.hypot(quad[1][0] - quad[0][0], quad[1][1] - quad[0][1]);
    const h = quad[3][1] - quad[0][1];
    ctx.save();
    ctx.transform((b[0] - a[0]) / w, (b[1] - a[1]) / w, (c[0] - a[0]) / h, (c[1] - a[1]) / h, a[0], a[1]);
    draw(w, h);
    ctx.restore();
  };

  const layouts = new Map<number, { lines: string[]; size: number }>();
  const signFont = (i: number, px: number) => (i === 1 ? `700 ${px}px ${script}` : `700 ${px}px ${serif}`);
  const layout = (i: number, w: number, h: number) => {
    const hit = layouts.get(i);
    if (hit) return hit;
    const text = signs[i] ?? "";
    const words = (i === 0 ? text.toLocaleUpperCase() : text).split(" ");
    let best = { lines: [text], size: 1 };
    for (let rows = 1; rows <= Math.min(4, words.length); rows++) {
      // Greedy lines at the narrowest measure that still gives this many rows.
      ctx.font = signFont(i, 100);
      const wide = words.map((word) => ctx.measureText(word).width);
      const gap = ctx.measureText(" ").width;
      const total = wide.reduce((n, v) => n + v + gap, -gap);
      let limit = Math.max(total / rows, ...wide);
      let lines: string[] = [];
      for (;;) {
        lines = [];
        let run = 0;
        words.forEach((word, j) => {
          if (lines.length && run + gap + wide[j] <= limit) {
            lines[lines.length - 1] += " " + word;
            run += gap + wide[j];
          } else {
            lines.push(word);
            run = wide[j];
          }
        });
        if (lines.length <= rows) break;
        limit *= 1.06;
      }
      const longest = Math.max(...lines.map((line) => ctx.measureText(line).width));
      const size = Math.min((w / longest) * 100, h / (lines.length * 1.16));
      if (size > best.size) best = { lines, size };
    }
    best.size = Math.min(best.size, h * 0.62);
    // Until the web fonts are in, measure again next time.
    if (document.fonts.status === "loaded") layouts.set(i, best);
    return best;
  };

  const drawSign = (b: Building, left: number, top: number, size: number, on: number) => {
    const spot = spots[b.sign];
    const age = clock - signLit[b.sign] - 0.45;
    onPanel(spot.quad, left, top, size, b.flip, (w, h) => {
      if (on > 0 && b.sign < 2) {
        // The painted bulbs around the board start to chase.
        ctx.globalCompositeOperation = "lighter";
        const step = 34, count = Math.round((2 * (w + h)) / step);
        for (let i = 0; i < count; i++) {
          let d = i * step;
          let x = -12, y = -12;
          if (d < w) x = d;
          else if ((d -= w) < h) { x = w + 12; y = d; }
          else if ((d -= h) < w) { x = w - d; y = h + 12; }
          else y = h - (d - w);
          stamp(ctx, glow("#ffc04d"), x, y, 46, on * (0.25 + 0.5 * Number((i + Math.floor(clock * 5)) % 3 === 0)));
        }
        ctx.globalCompositeOperation = "source-over";
      }
      if (age <= 0) return;
      const pad = 0.07;
      const { lines, size: px } = layout(b.sign, w * (1 - pad * 2), h * (1 - pad * 1.6));
      ctx.font = signFont(b.sign, px);
      ctx.textBaseline = "middle";
      ctx.textAlign = "left";
      ctx.fillStyle = ["#7c1420", "#8c2f52", "#1d2a63", "#8a1230"][b.sign];
      let index = 0;
      lines.forEach((line, row) => {
        const y = h / 2 + (row - (lines.length - 1) / 2) * px * 1.13;
        let x = w / 2 - ctx.measureText(line).width / 2;
        for (const word of line.split(" ")) {
          const k = smooth((age - index++ * 0.16) / 0.3);
          ctx.globalAlpha = k;
          ctx.fillText(word, x, y + (1 - k) * px * 0.25);
          x += ctx.measureText(word + " ").width;
        }
      });
      ctx.globalAlpha = 1;
    });
  };

  const drawLight = () => {
    const { z } = cam;
    if (z < 70) return;
    ctx.globalCompositeOperation = "lighter";
    for (const b of buildings) {
      if (b.lit === Infinity) continue;
      const x = X(b.x), y = Y(b.y), d = b.w * z * 1.35;
      if (x < -d || x > stage.w + d || y < -d || y > stage.h + d) continue;
      stamp(ctx, glow("#ff9a3a", 0.3), x, y - d * 0.03, d, 0.2 * power(clock - b.lit, b.r) * clamp((z - 70) / 90));
    }
    ctx.globalCompositeOperation = "source-over";
  };

  const PLATE: Quad = [[221, 888], [397, 923], [396, 984], [220, 952]];
  const drawAuto = () => {
    const img = images.get("auto");
    if (!img) return;
    const p = along(s, side);
    const { z } = cam;
    const size = AUTO_W * z;
    if (size < 9) return;
    const x = X(p.x), y = Y(p.y);
    const moving = clamp(speed / SPEED);
    const bump = Math.sin(clock * 21) * moving * size * 0.006;
    const flip = facing < 0;
    const turn = Math.max(0.3, Math.abs(facing));
    // The headlamp's beam, and the shadow under the wheels.
    if (glowUp > 0 && z > 60) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.translate(x, y);
      ctx.scale(flip ? -1 : 1, 1);
      ctx.rotate(-Math.atan(SLOPE));
      // Three soft pools, wider and fainter with distance.
      for (const [d, wide, a] of [[0.75, 0.9, 0.5], [1.15, 1.5, 0.34], [1.7, 2.2, 0.2]]) {
        ctx.save();
        ctx.translate(size * d, 0);
        ctx.scale(1, 0.42);
        stamp(ctx, glow("#ffd08a", 0.4), 0, 0, size * wide, a * glowUp);
        ctx.restore();
      }
      ctx.restore();
    }
    ctx.fillStyle = "rgba(10,10,38,0.5)";
    ctx.beginPath();
    ctx.ellipse(x, y + size * 0.03, size * 0.4 * turn, size * 0.16, 0, 0, TAU);
    ctx.fill();

    ctx.save();
    ctx.translate(x, y + bump);
    ctx.scale((flip ? -1 : 1) * turn, 1);
    // The art is painted a touch steep; shear it onto the street's slope.
    ctx.transform(size / 1200, (size / 1200) * 0.2, 0, size / 1200, 0, 0);
    ctx.translate(-600, -985);
    ctx.drawImage(img, 0, 0, 1200, 1200);
    if (glowUp < 1) {
      ctx.globalAlpha = 0.45 * (1 - glowUp);
      ctx.drawImage(shade(img), 0, 0, 1200, 1200);
      ctx.globalAlpha = 1;
    }
    if (size > 70) {
      const [tl, tr, , bl] = PLATE;
      const w = 178, h = 63;
      const o = flip ? tr : tl;
      const sx = flip ? -1 : 1;
      ctx.transform(((tr[0] - tl[0]) / w) * sx, ((tr[1] - tl[1]) / w) * sx, (bl[0] - tl[0]) / h, (bl[1] - tl[1]) / h, o[0], o[1]);
      const px = fitText(ctx, plate, (n) => `800 ${n}px ui-sans-serif, system-ui, sans-serif`, w - 20, 48, 8);
      ctx.font = `800 ${px}px ui-sans-serif, system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#1d2040";
      ctx.fillText(plate, w / 2, h / 2 + 2, w - 16);
    }
    ctx.restore();

    if (ring >= 0 && clock - ring < 0.9) {
      const k = (clock - ring) / 0.9;
      ctx.strokeStyle = GOLD;
      ctx.globalAlpha = (1 - k) * 0.7;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(x, y, easeOutCubic(k) * z * 1.6, easeOutCubic(k) * z * 1.6 * SLOPE * 1.5, 0, 0, TAU);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  };

  let shaded: HTMLCanvasElement | null = null;
  /** The rickshaw's silhouette in night blue, laid over it until the star wakes. */
  function shade(img: HTMLImageElement) {
    if (shaded) return shaded;
    const o = offscreen(600, 600);
    o.ctx.drawImage(img, 0, 0, 600, 600);
    o.ctx.globalCompositeOperation = "source-in";
    o.ctx.fillStyle = "#101238";
    o.ctx.fillRect(0, 0, 600, 600);
    return (shaded = o.canvas);
  }

  /** The rack on the rickshaw's roof, where the star is tied. */
  const rack = () => {
    const p = along(s, side);
    const size = AUTO_W;
    return {
      x: p.x + Math.sin(clock * 5.2) * 0.004 * clamp(speed * 3),
      y: p.y + ((985 - 199 + 1) / 1200) * size + 0.05 + Math.abs(Math.sin(clock * 10)) * 0.006 * clamp(speed * 2),
    };
  };

  const placeStar = () => {
    const base = 0.25;
    const end = 1.75 * wholeTree().z;
    const tied = rack();
    if (phase === "fly") {
      const k = clamp((clock - since) / 1.5);
      const e = easeInOut(k);
      starAt = {
        x: lerp(tied.x, finial.x, e) + Math.sin(k * Math.PI) * 0.42,
        y: lerp(tied.y, finial.y, e) + Math.sin(k * Math.PI) * 0.4,
        size: base * cam.z * (1 + Math.sin(k * Math.PI) * 0.7 + k * 0.35),
        spin: e * TAU,
      };
      if (Math.random() < 0.8) spark(starAt.x, starAt.y, 1, 0.12, [GOLD, "#fff6d0"]);
      if (k >= 1) land();
    } else if (phase === "rise" || phase === "end") {
      const pop = 1 + 0.5 * Math.exp(-(clock - tower.lit) * 3) * Math.cos((clock - tower.lit) * 9);
      starAt = { x: finial.x, y: finial.y, size: Math.max(base * 1.35 * cam.z, end) * pop, spin: Math.sin(clock * 0.9) * 0.05 };
    } else {
      const pull = phase === "throw" ? Math.sin(clock * 4) * 0.012 : 0;
      starAt = { x: tied.x, y: tied.y + pull, size: base * cam.z, spin: Math.sin(clock * 2.3) * 0.06 };
    }
  };

  const drawStar = () => {
    const x = X(starAt.x), y = Y(starAt.y);
    const up = phase === "rise" || phase === "end";
    const pulse = 0.92 + 0.08 * Math.sin(clock * 2.6);
    const g = glowUp * pulse;
    ctx.globalCompositeOperation = "lighter";
    if (up) {
      // Long, slow rays once it is the star on the tree.
      ctx.save();
      ctx.translate(x, y);
      for (let i = 0; i < 8; i++) {
        ctx.save();
        ctx.rotate((i * TAU) / 8 + clock * 0.06);
        const reach = starAt.size * (i % 2 ? 1.5 : 2.3) * (0.85 + 0.15 * Math.sin(clock * 1.7 + i * 2));
        const ray = ctx.createLinearGradient(0, 0, reach, 0);
        ray.addColorStop(0, "rgba(255,226,150,0.32)");
        ray.addColorStop(1, "rgba(255,200,110,0)");
        ctx.fillStyle = ray;
        ctx.beginPath();
        ctx.moveTo(0, -starAt.size * 0.1);
        ctx.lineTo(reach, 0);
        ctx.lineTo(0, starAt.size * 0.1);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    }
    stamp(ctx, glow("#ffb648", 0.22), x, y, starAt.size * (up ? 4.4 : 7), 0.62 * g);
    stamp(ctx, glow("#fff0bd", 0.3), x, y, starAt.size * 2.1, 0.6 * g);
    ctx.globalCompositeOperation = "source-over";
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(starAt.spin);
    ctx.globalAlpha = 0.42 + 0.58 * glowUp;
    ctx.drawImage(starArt, -starAt.size * 0.625, -starAt.size * 0.625, starAt.size * 1.25, starAt.size * 1.25);
    ctx.restore();
    ctx.globalAlpha = 1;
  };

  const drawSparks = (dt: number) => {
    ctx.globalCompositeOperation = "lighter";
    for (let i = sparks.length - 1; i >= 0; i--) {
      const p = sparks[i];
      p.life -= dt;
      if (p.life <= 0) {
        sparks.splice(i, 1);
        continue;
      }
      p.vx *= Math.exp(-dt * 1.4);
      p.vy = p.vy * Math.exp(-dt * 1.4) - 0.25 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      stamp(ctx, glow(p.color), X(p.x), Y(p.y), 5 + cam.z * 0.035, p.life / p.max);
    }
    ctx.globalCompositeOperation = "source-over";
  };

  let camWas = { x: 0, y: 0 };
  const drawSnow = (dt: number) => {
    const { w, h } = stage;
    const amount = clamp((clock - 0.7) / 5);
    // Flakes hang in the world, so they slide past as the camera moves.
    const dx = clamp((cam.x - camWas.x) * cam.z, -40, 40), dy = clamp((cam.y - camWas.y) * cam.z, -40, 40);
    camWas = { x: cam.x, y: cam.y };
    ctx.fillStyle = "#eef1ff";
    const n = Math.round(flakes.length * amount * clamp((w * h) / 420_000, 0.6, 1));
    for (let i = 0; i < n; i++) {
      const f = flakes[i];
      f.y += ((26 + 46 * f.z) * dt + dy * f.z) / h;
      f.x += (Math.sin(clock * 0.8 + f.p) * 11 * f.z * dt - dx * f.z) / w;
      f.x -= Math.floor(f.x);
      f.y -= Math.floor(f.y);
      ctx.globalAlpha = 0.28 + 0.4 * Math.min(1, f.z);
      ctx.beginPath();
      ctx.arc(f.x * w, f.y * h, 0.7 + f.z * 1.5, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  };

  const caption = (text: string, from: number, to: number) => {
    const a = smooth((clock - from) / 0.7) * (1 - smooth((clock - to) / 0.6));
    if (a <= 0) return;
    const px = Math.min(30, stage.w * 0.068);
    ctx.globalAlpha = a;
    ctx.font = `italic 500 ${px}px ${serif}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.shadowColor = "rgba(6,7,30,0.95)";
    ctx.shadowBlur = 16;
    ctx.fillStyle = "#f7f1e3";
    ctx.fillText(text, stage.w / 2, Math.max(66, stage.h * 0.1), stage.w * 0.9);
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
  };

  const drawNames = () => {
    if (phase !== "end") return;
    const k = smooth((clock - since) / 1.2);
    const { w } = stage;
    const { y, z } = wholeTree();
    const room = stage.h / 2 - (finial.y - y) * z - 1.15 * z; // above the star
    const to = io.to || "you";
    const size = fitText(ctx, to, (n) => `700 ${n}px ${script}`, w * 0.86, Math.min(62, room * 0.5), 18);
    ctx.globalAlpha = k;
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    ctx.shadowColor = "rgba(8,8,36,0.9)";
    ctx.shadowBlur = 14;
    ctx.fillStyle = "#fff3d2";
    ctx.font = `700 ${size}px ${script}`;
    const line = room - 4 + (1 - k) * 10;
    ctx.fillText(to, w / 2, line);
    ctx.fillStyle = "#ffe0a0";
    ctx.font = `italic 500 ${Math.max(13, size * 0.34)}px ${serif}`;
    ctx.fillText("Merry Christmas,", w / 2, line - size * 0.98);
    if (drawn && io.from) {
      const a = smooth((clock - since - 1.6) / 1);
      ctx.globalAlpha = a;
      ctx.font = `italic 500 14px ${serif}`;
      ctx.fillStyle = "#fbe9c4";
      ctx.textAlign = "left";
      const x = w / 2 + starAt.size * 0.85;
      const lines = [`${io.from} drew`, "this star"];
      const fits = ctx.measureText(lines[0]).width < w - x - 10;
      if (fits) lines.forEach((text, i) => ctx.fillText(text, x, Y(finial.y) - 2 + i * 18));
    }
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
  };

  const drawNight = () => {
    const { w, h } = stage;
    const a = phase === "rise" ? 1 - smooth((clock - since - 1) / 3) : phase === "end" ? 0 : 1;
    if (a <= 0) return;
    const r = Math.hypot(w, h) / 2;
    const v = ctx.createRadialGradient(w / 2, h * 0.5, r * 0.45, w / 2, h * 0.5, r);
    v.addColorStop(0, "rgba(7,8,34,0)");
    v.addColorStop(1, `rgba(7,8,34,${0.62 * a})`);
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, w, h);
  };

  return {
    frame(dt) {
      const ready = waiting === 0 || clock > 0;
      if (!ready) {
        ctx.fillStyle = "#0b0d2b";
        ctx.fillRect(0, 0, stage.w, stage.h);
        return;
      }
      clock += dt;
      if (phase === "intro") {
        const k = clamp((clock - 3.1) / 0.62);
        if (k > 0 && glowUp === 0) io.sound.ignite();
        glowUp = power(k * 0.63, 0.4);
        if (clock > 3.6) light(along(s).x, along(s).y, REACH, 0.3);
        if (clock > 4.8) {
          go("drive");
          io.sound.playMusic("city-bed", { fadeIn: 0.6 });
        }
      } else glowUp = 1;
      if (phase === "drive") drive(dt);
      if (phase === "throw") {
        hint("Swipe up to throw the star");
        if (clock - since > 9) launch();
      }
      if (phase === "rise" && clock - since > 6.1) {
        go("end");
        hint("");
      }
      if (phase === "end") {
        // The song plays once; if they are still looking, the quiet one returns.
        if (clock - thrownAt > 34) io.sound.playMusic("city-bed", { fadeIn: 3, volume: 0.6 });
        if (!finished && clock - since > 1.4) {
          finished = true;
          io.finale();
        }
      }
      const dir = along(s).dir;
      facing += clamp(dir - facing, -dt * 7, dt * 7);
      moveCamera(dt);
      placeStar();

      drawGround();
      drawStreet();
      drawLight();
      // Warm light from the star, lying on the snow.
      if (phase !== "end" && cam.z > 90) {
        const p = phase === "fly" || phase === "rise" ? starAt : along(s, side);
        ctx.globalCompositeOperation = "lighter";
        ctx.save();
        ctx.translate(X(p.x), Y(p.y));
        ctx.scale(1, 0.62);
        stamp(ctx, glow("#ff9c40", 0.35), 0, 0, cam.z * 2.5, 0.42 * glowUp);
        ctx.restore();
        ctx.globalCompositeOperation = "source-over";
      }
      drawGarland();
      const row = along(s, side).y - 0.12;
      let parked = false;
      const tied = phase === "intro" || phase === "drive" || phase === "throw";
      const fade = phase === "rise" || phase === "end" ? smooth((130 - cam.z) / 40) : 0;
      if (suburbs && fade > 0) {
        ctx.globalAlpha = fade;
        ctx.drawImage(suburbs.canvas, X(suburbs.x), Y(suburbs.y), suburbs.w * cam.z, suburbs.h * cam.z);
        ctx.globalAlpha = 1;
      }
      let next = 0;
      for (const b of buildings) {
        while (next < props.length && props[next].y >= b.y) drawProp(props[next++]);
        if (!parked && b.y < row) {
          drawAuto();
          if (tied) drawStar();
          parked = true;
        }
        if (!b.part && suburbs && fade === 1 && (b.lit === Infinity || clock - tower.lit > 4.5)) continue;
        drawBuilding(b);
      }
      if (!parked) drawAuto();
      drawBaubles();
      if (!tied || !parked) drawStar();
      drawSparks(dt);
      drawNight();
      drawSnow(dt);
      caption("It never snows in this city.", 0.5, 2.6);
      caption("Tonight it does. And the power is out.", 3.3, 6);
      if (phase === "rise") caption("Look at the streets you lit.", since + 2.6, since + 5.4);
      drawNames();
    },
    resize() {
      makeSky();
      if (suburbs) paintSuburbs();
    },
    down(x, y) {
      pressed = true;
      downAt = clock;
      downPos = finger = { x, y };
      if (phase === "end") {
        const at = { x: cam.x + (x - stage.w / 2) / cam.z, y: cam.y - (y - stage.h / 2) / cam.z };
        spark(at.x, at.y, 14, 0.9, BULBS);
        io.sound.twinkle([523.25, 587.33, 659.25, 783.99][Math.floor(Math.random() * 4)]);
      }
    },
    move(x, y) {
      finger = { x, y };
      if (pressed && phase === "throw" && downPos.y - y > 34) launch();
    },
    up() {
      const tap = clock - downAt < 0.25 && Math.hypot(finger.x - downPos.x, finger.y - downPos.y) < 14;
      if (pressed && tap) {
        if (phase === "throw") launch();
        if (phase === "drive") {
          coast = 1.6;
          honk();
        }
      }
      pressed = false;
    },
    key() {
      if (phase === "drive") {
        cruise = !cruise;
        downAt = clock;
        honk();
      } else launch();
    },
    destroy() {
      io.sound.setHiss(0);
      for (const img of images.values()) img.src = "";
    },
  };
};

/**
 * The sender's strokes as a paper star lantern: gold paper stretched over
 * whatever shape they drew, with the pen line glowing on top.
 */
function paintStar(strokes: Stroke[]): HTMLCanvasElement {
  const size = 420;
  const { canvas, ctx } = offscreen(size, size);
  const box = starBounds(strokes);
  const k = (size * 0.8) / box.size;
  ctx.translate(size / 2, size / 2);
  ctx.scale(k, k);
  ctx.translate(-box.x, -box.y);
  const path = new Path2D();
  for (const s of strokes) {
    path.moveTo(s[0], s[1]);
    // Through the midpoints, so a quick finger still leaves a smooth line.
    for (let i = 2; i < s.length - 2; i += 2) {
      const long = Math.hypot(s[i] - s[i - 2], s[i + 1] - s[i - 1]) > 90;
      if (long) path.lineTo(s[i], s[i + 1]);
      else path.quadraticCurveTo(s[i], s[i + 1], (s[i] + s[i + 2]) / 2, (s[i + 1] + s[i + 3]) / 2);
    }
    path.lineTo(s[s.length - 2], s[s.length - 1]);
  }
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  const paper = ctx.createRadialGradient(box.x, box.y, 0, box.x, box.y, box.size * 0.6);
  paper.addColorStop(0, "#fff0b4");
  paper.addColorStop(0.55, "#ffc24a");
  paper.addColorStop(1, "#f58a2c");
  ctx.fillStyle = paper;
  ctx.fill(path);
  ctx.strokeStyle = "#e0701c";
  ctx.lineWidth = 16 / k;
  ctx.stroke(path);
  ctx.strokeStyle = "#fffbe8";
  ctx.lineWidth = 8 / k;
  ctx.stroke(path);
  return canvas;
}
