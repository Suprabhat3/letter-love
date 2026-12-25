// Confession scene — Across the Table.
//
// A rainy afternoon in a café. Across the table, the sender's hand slides a
// tiny folded note under the recipient's cup and pulls away. The recipient
// slides the cup aside, picks the note up and unfolds it, fold by fold. Each
// fold opens on a first attempt the sender crossed out, and the last one opens
// on the real beginning.

import {
  clamp,
  easeInOut,
  easeOutCubic,
  ensureFont,
  glow,
  hashString,
  lerp,
  mulberry32,
  offscreen,
  stamp,
  type SceneFactory,
} from "./engine";
import { painting } from "./paintedOpening";
import type { SceneWords } from "@/lib/scenes";

/** Each plate: where play happens, where the window ends, and how big a saucer is there. */
const PLATES = {
  wide: { name: "cafe/cafe-wide", play: [1200, 837], windowBottom: 380, saucer: 560 },
  tall: { name: "cafe/cafe-tall", play: [675, 1392], windowBottom: 565, saucer: 600 },
} as const;

/** hand.webp: the point between the two fingertips. */
const HAND_TOUCH = { x: 484, y: 1319, size: 1400 };
/** cup.webp: the saucer's underside centre, and the saucer's painted width. */
const CUP = { x: 500, y: 585, saucer: 902, mouthX: 420, mouthY: 300 };

/** The note is one sheet, creased at x 600 and y 400 / 800 / 1200. */
const SW = 1200;
const SH = 1600;
interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}
/** What is showing once `k` folds have been opened. */
const REGIONS: Box[] = [
  { x: 0, y: 0, w: 600, h: 400 },
  { x: 0, y: 0, w: 600, h: 800 },
  { x: 0, y: 0, w: 1200, h: 800 },
  { x: 0, y: 0, w: 1200, h: 1600 },
];
/** The direction each fold opens in, and how far its free edge travels. */
const OPENS: { dx: number; dy: number; travel: number }[] = [
  { dx: 0, dy: 1, travel: 800 },
  { dx: 1, dy: 0, travel: 600 },
  { dx: 0, dy: 1, travel: 800 },
];

/** First attempts, two to a fold, and the line they settle on. */
const NOTE: NonNullable<SceneWords["note"]> = {
  crossed: ["hey so", "okay wait", "I don't know how", "to say this", "promise you", "won't laugh"],
  vow: "no more drafts.",
};

const INK = "#2d4777";
const HAND = "lucy, cursive";

type Beat = "arrive" | "cup" | "pickup" | "unfold" | "read" | "done";

export const createCafeNote: SceneFactory = (stage, io) => {
  const { ctx } = stage;
  const plates = {
    wide: painting(PLATES.wide.name),
    tall: painting(PLATES.tall.name),
  };
  const hand = painting("cafe/hand");
  const cup = painting("cafe/cup");
  const inside = painting("cafe/sheet-inside");
  const outside = painting("cafe/sheet-outside");
  const random = mulberry32(hashString(io.seed));
  const name = io.to.trim();

  const drops = Array.from({ length: 70 }, () => ({
    x: random(),
    y: random(),
    speed: 0.05 + random() * 0.09,
    length: 0.012 + random() * 0.03,
  }));
  const wisps = Array.from({ length: 5 }, (_, i) => ({
    phase: random() * Math.PI * 2,
    offset: i / 5,
  }));

  let beat: Beat = "arrive";
  let tipGiven = false;
  let age = 0;
  let time = 0;
  /** Where the cup is, as a fraction of the saucer's width from home. */
  let cupAt = { x: 0, y: 0 };
  let cupFrom = { x: 0, y: 0 };
  let cupTo = { x: 0, y: 0 };
  let cupMove = 1;
  let cupGrab: { x: number; y: number; at: { x: number; y: number } } | null =
    null;
  let cupDragged = false;
  /** Which fold is opening (0–2) and how far open it is. */
  let fold = 0;
  let open = 0;
  let settling: "open" | "close" | null = null;
  let pull: { x: number; y: number; from: number; moved: boolean } | null =
    null;

  // The two faces of the sheet, with the sender's handwriting on them.
  let faces: { inside: HTMLCanvasElement; outside: HTMLCanvasElement } | null =
    null;
  let facesFrom = "";
  let fontReady = false;
  void ensureFont(`48px ${HAND}`).then(() => {
    fontReady = true;
  });

  io.hint("");

  function inkFaces() {
    const key = `${inside.naturalWidth}|${outside.naturalWidth}|${fontReady}`;
    if (faces && key === facesFrom) return faces;
    facesFrom = key;
    const front = offscreen(SW, SH).ctx;
    const back = offscreen(SW, SH).ctx;
    for (const [c, image] of [
      [front, inside],
      [back, outside],
    ] as const) {
      if (image.naturalWidth) c.drawImage(image, 0, 0, SW, SH);
      else {
        c.fillStyle = "#fbf3df";
        c.fillRect(0, 0, SW, SH);
      }
    }
    front.fillStyle = INK;
    front.strokeStyle = INK;
    front.textBaseline = "alphabetic";
    // The first attempts, each scribbled out.
    const crossed = (text: string, x: number, y: number, px: number) => {
      front.font = `${px}px ${HAND}`;
      front.fillText(text, x, y);
      const width = front.measureText(text).width;
      const r = mulberry32(hashString(text));
      front.lineWidth = px * 0.075;
      front.lineCap = "round";
      for (let pass = 0; pass < 2; pass++) {
        front.beginPath();
        front.moveTo(x - 8, y - px * 0.3);
        for (let s = x; s < x + width + 10; s += px * 0.42) {
          front.lineTo(s, y - px * (0.12 + r() * 0.42));
        }
        front.stroke();
      }
    };
    const note = io.words?.note ?? NOTE;
    crossed(note.crossed[0], 80, 540, 56);
    crossed(note.crossed[1], 110, 670, 50);
    crossed(note.crossed[2], 660, 170, 46);
    crossed(note.crossed[3], 690, 245, 46);
    crossed(note.crossed[4], 660, 440, 44);
    crossed(note.crossed[5], 700, 510, 44);
    // The real beginning, written without stopping.
    const greeting = name ? `Hey ${name},` : "Hey you,";
    let px = 70;
    front.font = `${px}px ${HAND}`;
    while (px > 30 && front.measureText(greeting).width > 980) {
      px -= 2;
      front.font = `${px}px ${HAND}`;
    }
    front.fillText(greeting, 110, 990);
    front.font = `50px ${HAND}`;
    front.fillText(note.vow, 140, 1120);
    front.fillText("here it is —", 140, 1230);
    // The outside, what they see first.
    const address = name ? `For ${name}` : "For you";
    px = 64;
    back.font = `${px}px ${HAND}`;
    while (px > 26 && back.measureText(address).width > 470) {
      px -= 2;
      back.font = `${px}px ${HAND}`;
    }
    back.fillStyle = INK;
    back.textAlign = "center";
    back.textBaseline = "middle";
    back.fillText(address, 900, 205);
    faces = { inside: front.canvas, outside: back.canvas };
    return faces;
  }

  /** The plate, the play spot and a saucer's size, all in screen pixels. */
  function view() {
    const { w, h } = stage;
    const shape = w / h < 0.9 ? "tall" : "wide";
    const plate = PLATES[shape];
    const image = plates[shape];
    const iw = image.naturalWidth ? image.width : shape === "wide" ? 2400 : 1350;
    const ih = image.naturalWidth ? image.height : shape === "wide" ? 1350 : 2400;
    const scale = Math.max(w / iw, h / ih) * 1.04;
    const drift = Math.sin(time * 0.07) * 0.5 + 0.5;
    const left = (w - iw * scale) * lerp(0.42, 0.58, drift);
    const top = (h - ih * scale) * 0.5;
    const saucer = plate.saucer * scale;
    return {
      image,
      left,
      top,
      scale,
      iw,
      ih,
      play: { x: left + plate.play[0] * scale, y: top + plate.play[1] * scale },
      windowBottom: top + plate.windowBottom * scale,
      saucer,
      // Keep the cup on screen when the plate is cropped hard.
      cupHome: {
        x: clamp(left + plate.play[0] * scale, saucer * 0.6, w - saucer * 0.6),
        y: clamp(top + plate.play[1] * scale, h * 0.35, h - saucer * 0.45),
      },
    };
  }

  /** The folded note's scale on the table, and in the recipient's hands. */
  function paperScales(v: ReturnType<typeof view>) {
    const { w, h } = stage;
    return {
      table: (v.saucer * 0.6) / 600,
      held: Math.min((w * 0.86) / SW, (h * 0.74) / SH),
    };
  }

  function cupCentre(v: ReturnType<typeof view>) {
    return {
      x: v.cupHome.x + cupAt.x * v.saucer,
      y: v.cupHome.y + cupAt.y * v.saucer,
    };
  }

  /** Where the folded note rests: tucked under the far edge of the saucer. */
  function tuckSpot(v: ReturnType<typeof view>) {
    return { x: v.cupHome.x + v.saucer * 0.05, y: v.cupHome.y - v.saucer * 0.2 };
  }

  function change(next: Beat, hint: string) {
    beat = next;
    age = 0;
    io.hint(hint);
  }

  function slideCupAside() {
    if (beat !== "cup") return;
    const { w } = stage;
    const v = view();
    // Toward whichever side has more table.
    const side = v.cupHome.x < w / 2 ? 1 : -1;
    cupFrom = { ...cupAt };
    const direction = Math.hypot(cupAt.x, cupAt.y) > 0.15 ? cupAt : { x: side, y: 0.2 };
    const length = Math.hypot(direction.x, direction.y) || 1;
    cupTo = { x: (direction.x / length) * 0.85, y: (direction.y / length) * 0.85 + 0.1 };
    cupMove = 0;
    io.sound.thump(0.25);
    change("pickup", "");
  }

  function finishFold() {
    io.sound.flutter(0.06);
    io.sound.note([523.25, 587.33, 659.25][fold], 0.07);
    if (fold < 2) {
      fold++;
      open = 0;
      settling = null;
      io.hint(fold === 1 ? "Unfold it again →" : "One more fold…");
    } else {
      open = 1;
      settling = null;
      io.sound.chime();
      change("read", "");
    }
  }

  function heldTransform(v: ReturnType<typeof view>) {
    const { w, h } = stage;
    const scales = paperScales(v);
    const tuck = tuckSpot(v);
    const lift = beat === "arrive" || beat === "cup" ? 0 : beat === "pickup" ? easeInOut(clamp((age - 0.5) / 1.1)) : 1;
    const from = REGIONS[fold];
    const to = REGIONS[fold + 1] ?? from;
    const k = beat === "read" || beat === "done" ? 1 : easeInOut(open);
    const centre = {
      x: lerp(from.x + from.w / 2, to.x + to.w / 2, k),
      y: lerp(from.y + from.h / 2, to.y + to.h / 2, k),
    };
    return {
      x: lerp(tuck.x, w / 2, lift),
      y: lerp(tuck.y, h * 0.5, lift),
      rot: lerp(-0.14, -0.025, lift),
      scale: lerp(scales.table, scales.held, lift),
      squash: lerp(0.62, 1, lift),
      centre,
    };
  }

  /** One fold, opened `p` of the way. */
  function drawPaper(p: number, settled: boolean) {
    const f = inkFaces();
    const base = settled ? REGIONS[3] : REGIONS[fold];
    ctx.save();
    ctx.shadowColor = "rgba(48,30,18,0.32)";
    ctx.shadowBlur = 22;
    ctx.shadowOffsetY = 9;
    ctx.drawImage(f.inside, base.x, base.y, base.w, base.h, base.x, base.y, base.w, base.h);
    ctx.restore();
    if (settled) return;
    ctx.save();
    if (fold === 0) {
      // The top flap lies over the note, its outside up, and swings down open.
      const c = -Math.cos(Math.PI * p);
      const lift = 1 - Math.abs(c);
      ctx.translate(0, 400);
      ctx.scale(1, Math.abs(c) < 0.002 ? 0.002 : c);
      ctx.shadowColor = `rgba(48,30,18,${0.28 * lift})`;
      ctx.shadowBlur = 26 * lift;
      if (c >= 0) {
        ctx.drawImage(f.inside, 0, 400, 600, 400, 0, 0, 600, 400);
      } else {
        ctx.scale(1, -1);
        ctx.drawImage(f.outside, 600, 0, 600, 400, 0, -400, 600, 400);
      }
      ctx.shadowColor = "transparent";
      ctx.fillStyle = `rgba(70,45,30,${0.3 * lift})`;
      ctx.fillRect(0, c >= 0 ? 0 : -400, 600, 400);
    } else {
      // The rest unroll from behind, out of the crease.
      const c = Math.sin((Math.PI / 2) * p);
      const shade = `rgba(70,45,30,${0.32 * (1 - c)})`;
      if (fold === 1) {
        ctx.translate(600, 0);
        ctx.scale(Math.max(0.002, c), 1);
        ctx.drawImage(f.inside, 600, 0, 600, 800, 0, 0, 600, 800);
        ctx.fillStyle = shade;
        ctx.fillRect(0, 0, 600, 800);
      } else {
        ctx.translate(0, 800);
        ctx.scale(1, Math.max(0.002, c));
        ctx.drawImage(f.inside, 0, 800, 1200, 800, 0, 0, 1200, 800);
        ctx.fillStyle = shade;
        ctx.fillRect(0, 0, 1200, 800);
      }
    }
    ctx.restore();
  }

  function drawNote(v: ReturnType<typeof view>, at?: { x: number; y: number }) {
    const t = heldTransform(v);
    ctx.save();
    ctx.translate(at?.x ?? t.x, at?.y ?? t.y);
    ctx.rotate(t.rot);
    ctx.scale(t.scale, t.scale * t.squash);
    ctx.translate(-t.centre.x, -t.centre.y);
    drawPaper(open, beat === "read" || beat === "done");
    ctx.restore();
  }

  function drawCup(v: ReturnType<typeof view>) {
    const at = cupCentre(v);
    const lifted = cupGrab ? 1 : 0;
    // Contact shadow on the table.
    ctx.save();
    ctx.translate(at.x + v.saucer * 0.03, at.y + v.saucer * 0.02);
    ctx.scale(1, 0.26);
    const shadow = ctx.createRadialGradient(0, 0, 0, 0, 0, v.saucer * (0.56 + lifted * 0.06));
    shadow.addColorStop(0, `rgba(58,32,14,${0.42 - lifted * 0.12})`);
    shadow.addColorStop(1, "rgba(58,32,14,0)");
    ctx.fillStyle = shadow;
    ctx.fillRect(-v.saucer, -v.saucer, v.saucer * 2, v.saucer * 2);
    ctx.restore();
    const s = v.saucer / CUP.saucer;
    const rise = lifted * v.saucer * 0.03;
    if (cup.naturalWidth) {
      ctx.drawImage(cup, at.x - CUP.x * s, at.y - CUP.y * s - rise, cup.width * s, cup.height * s);
    } else {
      ctx.fillStyle = "#f3ece2";
      ctx.beginPath();
      ctx.ellipse(at.x, at.y - v.saucer * 0.12, v.saucer / 2, v.saucer * 0.2, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Steam, drifting off the coffee.
    const mouth = { x: at.x + (CUP.mouthX - CUP.x) * s, y: at.y + (CUP.mouthY - CUP.y) * s - rise };
    for (const wisp of wisps) {
      const k = (time * 0.18 + wisp.offset) % 1;
      const x = mouth.x + Math.sin(time * 0.9 + wisp.phase + k * 4) * v.saucer * 0.06 * k;
      const y = mouth.y - k * v.saucer * 0.55;
      stamp(ctx, glow("#fffaf0", 0.05), x, y, v.saucer * (0.16 + k * 0.3), 0.1 * Math.sin(Math.PI * k));
    }
  }

  /**
   * The sender's fingertips: in from across the table, a moment pressing the
   * note under the saucer, then away. The note rides along until it's left.
   */
  function handPath(v: ReturnType<typeof view>) {
    const s = (v.saucer * 1.45) / HAND_TOUCH.size;
    const tuck = tuckSpot(v);
    const scales = paperScales(v);
    // Fingertips on the far half of the note.
    const touch = { x: tuck.x, y: tuck.y - 400 * scales.table * 0.62 * 0.22 };
    const away = { x: touch.x + stage.w * 0.04, y: -(HAND_TOUCH.size - HAND_TOUCH.y) * s - 30 };
    const k =
      age < 1.8 ? easeOutCubic(age / 1.8) : age < 2.4 ? 1 : 1 - easeInOut((age - 2.4) / 1.1);
    const x = lerp(away.x, touch.x, k);
    const y = lerp(away.y, touch.y, k);
    const note = age < 1.8 ? { x: x + tuck.x - touch.x, y: y + tuck.y - touch.y } : tuck;
    return { x, y, s, note };
  }

  function drawHand(v: ReturnType<typeof view>) {
    if (beat !== "arrive" || !hand.naturalWidth) return;
    const { x, y, s } = handPath(v);
    ctx.save();
    ctx.shadowColor = "rgba(58,32,14,0.3)";
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 10;
    ctx.drawImage(hand, x - HAND_TOUCH.x * s, y - HAND_TOUCH.y * s, hand.width * s, hand.height * s);
    ctx.restore();
  }

  return {
    down(px, py) {
      const v = view();
      if (beat === "cup") {
        const at = cupCentre(v);
        if (Math.abs(px - at.x) < v.saucer * 0.6 && py > at.y - v.saucer * 0.7 && py < at.y + v.saucer * 0.3) {
          cupGrab = { x: px, y: py, at: { ...cupAt } };
          cupDragged = false;
          io.sound.thump(0.15);
        }
      } else if (beat === "unfold") {
        pull = { x: px, y: py, from: open, moved: false };
        settling = null;
        io.sound.flutter(0.04);
      }
    },
    move(px, py, _event, pressed) {
      if (!pressed) return;
      const v = view();
      if (cupGrab) {
        const dx = (px - cupGrab.x) / v.saucer;
        const dy = (py - cupGrab.y) / v.saucer;
        if (Math.hypot(dx, dy) > 0.04) cupDragged = true;
        cupAt = { x: cupGrab.at.x + dx, y: cupGrab.at.y + dy };
      } else if (pull && beat === "unfold") {
        const t = heldTransform(v);
        const way = OPENS[fold];
        // The fold's direction on screen, turned with the note.
        const ux = way.dx * Math.cos(t.rot) - way.dy * Math.sin(t.rot);
        const uy = way.dx * Math.sin(t.rot) + way.dy * Math.cos(t.rot);
        const along = (px - pull.x) * ux + (py - pull.y) * uy;
        if (Math.hypot(px - pull.x, py - pull.y) > 8) pull.moved = true;
        open = clamp(pull.from + along / (way.travel * t.scale));
        if (open >= 1) {
          pull = null;
          finishFold();
        }
      }
    },
    up() {
      if (cupGrab) {
        cupGrab = null;
        if (!cupDragged || Math.hypot(cupAt.x, cupAt.y) > 0.45) slideCupAside();
        else {
          cupFrom = { ...cupAt };
          cupTo = { x: 0, y: 0 };
          cupMove = 0;
        }
      }
      if (pull) {
        // A tap opens the fold; a short drag springs back.
        settling = !pull.moved || open > 0.4 ? "open" : "close";
        pull = null;
      }
    },
    key() {
      if (beat === "cup") slideCupAside();
      else if (beat === "unfold") settling = "open";
    },
    frame(dt) {
      time += dt;
      age += dt;
      const { w, h } = stage;
      const v = view();

      if (beat === "arrive" && age > 3.6) change("cup", "Slide the cup aside · or tap it");
      if (beat === "cup" && age > 9 && !tipGiven && !cupGrab) {
        tipGiven = true;
        io.hint("Drag the cup off the note, or tap it");
      }
      if (beat === "pickup" && age > 1.7) {
        change("unfold", "Drag the note open · or tap it");
        io.sound.flutter(0.05);
      }
      if (beat === "read" && age > 1.3) {
        change("done", "");
        io.finale();
      }
      if (cupMove < 1) {
        cupMove = Math.min(1, cupMove + dt / 0.55);
        const k = easeOutCubic(cupMove);
        cupAt = { x: lerp(cupFrom.x, cupTo.x, k), y: lerp(cupFrom.y, cupTo.y, k) };
      }
      if (settling) {
        open = clamp(open + (settling === "open" ? dt / 0.5 : -dt / 0.35));
        if (open >= 1) finishFold();
        else if (open <= 0) settling = null;
      }

      // The café.
      if (v.image.naturalWidth) {
        ctx.drawImage(v.image, v.left, v.top, v.iw * v.scale, v.ih * v.scale);
      } else {
        ctx.fillStyle = "#b9824f";
        ctx.fillRect(0, 0, w, h);
      }
      // Rain on the window.
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, w, Math.max(0, v.windowBottom));
      ctx.clip();
      ctx.strokeStyle = "rgba(232,240,246,0.32)";
      ctx.lineWidth = 1.2;
      for (const d of drops) {
        const x = d.x * w;
        const y = ((d.y + time * d.speed) % 1) * v.windowBottom;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - 0.6, y + d.length * h);
        ctx.stroke();
      }
      ctx.restore();

      // On the table: the note, the cup over it, the hand that brought it.
      const holding = beat === "unfold" || beat === "read" || beat === "done";
      if (!holding && beat !== "pickup") {
        if (beat === "arrive") drawNote(v, handPath(v).note);
        else drawNote(v);
      }
      if (beat === "pickup" && age < 0.5) drawNote(v);
      drawCup(v);
      drawHand(v);
      // Picked up, the note leaves the table and comes toward them.
      if (holding || (beat === "pickup" && age >= 0.5)) {
        const lifted = beat === "pickup" ? easeInOut(clamp((age - 0.5) / 1.1)) : 1;
        ctx.fillStyle = `rgba(36,22,14,${0.28 * lifted})`;
        ctx.fillRect(0, 0, w, h);
        drawNote(v);
      }
    },
  };
};
