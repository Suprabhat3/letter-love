import {
  clamp,
  easeInOut,
  lerp,
  mulberry32,
  hashString,
  offscreen,
  type SceneFactory,
} from "./engine";
import { addressedPaper, painting, sprite } from "./paintedOpening";

/** The carriage paintings and the clear window opening in each, in image pixels. */
const CARRIAGES = {
  wide: { name: "train/carriage-wide", opening: [211, 90, 2220, 944] },
  tall: { name: "train/carriage-tall", opening: [130, 282, 1216, 1530] },
} as const;

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

type Beat =
  | "glass"
  | "noticed"
  | "latch"
  | "handoff"
  | "paper"
  | "depart"
  | "done";

export const createLastTrain: SceneFactory = (stage, io) => {
  const { ctx } = stage;
  const platform = painting("platform");
  // The same platform continued to its far end, for the departure pan.
  const platformLong = painting("train/platform-long");
  const sash = painting("train/sash");
  const latchKnob = painting("train/latch");
  const latchRail = painting("train/latch-rail");
  const traveller = painting("traveller");
  const searching = painting("searching");
  const carriages = {
    wide: painting(CARRIAGES.wide.name),
    tall: painting(CARRIAGES.tall.name),
  };
  const letter = addressedPaper(stage, io);
  /** Where the carriage painting sits on screen, and the window inside it. */
  function carriage() {
    const { w, h } = stage;
    const shape = w / h < 0.9 ? "tall" : "wide";
    const image = carriages[shape];
    if (!image.naturalWidth) {
      // Until the painting arrives, the window is the top of the screen.
      return { image: null, window: { x: 0, y: 0, w, h: h * 0.735 } as Rect };
    }
    const scale = Math.max(w / image.width, h / image.height);
    const left = (w - image.width * scale) / 2;
    // Crop more from the panelling than from the lamp when the screen is wider.
    const top = (h - image.height * scale) * 0.4;
    const [x0, y0, x1, y1] = CARRIAGES[shape].opening;
    return {
      image,
      left,
      top,
      scale,
      window: {
        x: left + x0 * scale,
        y: top + y0 * scale,
        w: (x1 - x0) * scale,
        h: (y1 - y0) * scale,
      } as Rect,
    };
  }
  /** The brass latch sits on the sash, near the bottom of the glass. */
  function latchSpot(win: Rect, paneShift: number) {
    return {
      x: win.x + win.w * 0.5 + paneShift,
      y: win.y + win.h * 0.925,
      rail: Math.min(win.w * 0.46, 290),
    };
  }
  const random = mulberry32(hashString(io.seed));
  const drops = Array.from({ length: 84 }, () => ({
    x: random(),
    y: random(),
    speed: 0.009 + random() * 0.024,
  }));
  let mist = offscreen(1, 1);
  const rubbed = new Set<number>();
  let beat: Beat = "glass";
  let age = 0,
    elapsed = 0,
    latch = 0,
    pane = 0,
    hold = 0;
  let dragX: number | null = null;
  let pinned: { x: number; y: number } | null = null;
  let previous: { x: number; y: number } | null = null;
  let noteX = 0.58,
    noteY = 0.56,
    noteW = 1;
  let tapCount = 0;
  let tipGiven = false;
  io.hint("Wipe the mist from the train window");
  function change(next: Beat, hint: string) {
    beat = next;
    age = 0;
    tipGiven = false;
    io.hint(hint);
  }
  function coatGlass() {
    mist = offscreen(Math.ceil(stage.w / 3), Math.ceil(stage.h / 3));
    const { canvas, ctx: glass } = mist;
    const wash = glass.createLinearGradient(0, 0, canvas.width, canvas.height);
    wash.addColorStop(0, "rgba(188,208,209,.86)");
    wash.addColorStop(0.62, "rgba(196,207,201,.73)");
    wash.addColorStop(1, "rgba(119,150,154,.84)");
    glass.fillStyle = wash;
    glass.fillRect(0, 0, canvas.width, canvas.height);
    glass.globalCompositeOperation = "destination-out";
    // Restore wiped areas after an orientation change.
    for (const cell of rubbed) {
      erase(((cell % 20) + 0.5) / 20, (Math.floor(cell / 20) + 0.5) / 20);
    }
  }
  function erase(x: number, y: number) {
    const glass = mist.ctx,
      w = mist.canvas.width,
      h = mist.canvas.height;
    const radius = Math.min(w, h) * 0.12;
    const gradient = glass.createRadialGradient(
      x * w,
      y * h,
      0,
      x * w,
      y * h,
      radius,
    );
    gradient.addColorStop(0, "#000");
    gradient.addColorStop(0.65, "#000e");
    gradient.addColorStop(1, "transparent");
    glass.fillStyle = gradient;
    glass.fillRect(x * w - radius, y * h - radius, radius * 2, radius * 2);
  }
  function wipe(x: number, y: number) {
    const steps = previous
      ? Math.min(45, Math.ceil(Math.hypot(x - previous.x, y - previous.y) * 48))
      : 1;
    for (let i = 1; i <= steps; i++) {
      const px = lerp(previous?.x ?? x, x, i / steps),
        py = lerp(previous?.y ?? y, y, i / steps);
      erase(px, py);
      rubbed.add(
        Math.floor(clamp(px, 0, 0.999) * 20) +
          20 * Math.floor(clamp(py, 0, 0.999) * 20),
      );
    }
    previous = { x, y };
    if (rubbed.size >= 13 || tapCount >= 4) {
      io.sound.note(392, 0.09);
      change("noticed", "They saw you.");
    }
  }
  function slide(value: number) {
    latch = clamp(value);
    if (latch >= 0.99) {
      io.sound.creak();
      io.sound.setHiss(0.07, 1300);
      change("handoff", "A note, through the open window…");
    }
  }
  function down(px: number, py: number) {
    const x = px / stage.w,
      y = py / stage.h;
    if (beat === "glass") {
      tapCount++;
      previous = null;
      wipe(x, y);
    } else if (
      beat === "latch" &&
      (() => {
        const win = carriage().window;
        const spot = latchSpot(win, pane * 0.83 * win.w);
        return (
          Math.abs(py - spot.y) < stage.h * 0.11 &&
          px > win.x + win.w * 0.18 &&
          px < win.x + win.w * 0.83
        );
      })()
    ) {
      dragX = x;
      slide(latch + 0.26);
    } else if (
      beat === "paper" &&
      Math.abs(x - noteX) * stage.w < noteW * 0.62 &&
      Math.abs(y - noteY) * stage.h < noteW * 0.43
    ) {
      pinned = { x, y };
      hold += 0.42;
      io.sound.flutter(0.04);
    }
  }
  coatGlass();
  return {
    resize: coatGlass,
    down,
    move(px, py, _event, pressed) {
      if (!pressed) return;
      const x = px / stage.w;
      if (beat === "glass") wipe(x, py / stage.h);
      if (beat === "latch" && dragX !== null) {
        const delta = (x - dragX) * stage.w;
        dragX = x;
        slide(latch + delta / (0.3 * carriage().window.w));
      }
    },
    up() {
      dragX = null;
      previous = null;
      pinned = null;
    },
    key() {
      if (beat === "glass")
        down(stage.w * (0.35 + tapCount * 0.05), stage.h * 0.45);
      else if (beat === "latch") slide(latch + 0.35);
      else if (beat === "paper") hold += 0.8;
    },
    frame(dt) {
      elapsed += dt;
      age += dt;
      const { w, h } = stage,
        size = Math.min(w, h);
      if (beat === "noticed" && age > 4.4)
        change("latch", "Slide the brass latch to the right · or tap it");
      if (beat === "handoff" && age > 5.6)
        change("paper", "Hold the fluttering note, or tap it twice");
      if (beat === "paper" && pinned) hold += dt;
      if (beat === "paper" && hold >= 0.8) {
        io.sound.sent();
        change("depart", "The platform slips away.");
      }
      if (beat === "depart" && age > 13) {
        change("done", "The note is yours.");
        io.finale();
      }
      if (beat === "glass" && age > 8 && !tipGiven) {
        tipGiven = true;
        io.hint("Wipe across the glass, or tap four misty spots");
      }
      const depart =
        beat === "depart" ? easeInOut(age / 13) : beat === "done" ? 1 : 0;
      pane +=
        ((["handoff", "paper", "depart", "done"].includes(beat)
          ? 1
          : latch * 0.17) -
          pane) *
        (1 - Math.exp(-dt * 1.4));
      // The platform and everyone standing on it share the carriage's view.
      const stationX = w * (0.16 * Math.exp(-elapsed * 0.3) - 1.2 * depart);
      const view = carriage();
      const win = view.window;
      // Once the train moves, the carriage rocks gently on the rails.
      const rocking = Math.min(1, depart * 5);
      const sway =
        rocking *
        (Math.sin(elapsed * 9.5) * 1.4 + Math.sin(elapsed * 3.1) * 1.1) *
        (size / 600);
      ctx.save();
      ctx.translate(stationX, 0);
      if (platform.naturalWidth) {
        const scale = Math.max(w / platform.width, h / platform.height) * 1.18;
        const width = platform.width * scale;
        const height = platform.height * scale;
        const left = (w - width) * 0.34;
        const top = (h - height) * 0.54;
        // Its first 1550 columns are platform.webp, so it lines up exactly.
        const long = platformLong.naturalWidth
          ? (platformLong.width / platform.width) * width
          : 0;
        if (long) ctx.drawImage(platformLong, left, top, long, height);
        else ctx.drawImage(platform, left, top, width, height);
        // Extend the painting where the window looks past its painted edge.
        const end = long || width;
        const edge = left + stationX > 0 ? left : left + end;
        if (left + stationX > 0 || edge + stationX < w) {
          ctx.save();
          ctx.translate(2 * edge, 0);
          ctx.scale(-1, 1);
          ctx.drawImage(platform, left, top, width, height);
          ctx.restore();
        }
      } else {
        ctx.fillStyle = "#384b53";
        ctx.fillRect(-stationX, 0, w, h);
      }
      const greeting =
        beat === "glass" ? 0 : beat === "noticed" ? easeInOut(age / 4) : 1;
      const figureW = size * (0.45 + greeting * 0.18);
      const figureX = win.x + win.w * 0.54,
        figureY = win.y + win.h * 0.803;
      ctx.save();
      ctx.translate(
        figureX,
        figureY +
          Math.sin(elapsed * 5) * 3 * (1 - greeting) -
          greeting * h * 0.025,
      );
      ctx.rotate(-0.035 * (1 - greeting));
      const seen =
        searching.naturalWidth && traveller.naturalWidth
          ? easeInOut(greeting * 2)
          : 1;
      ctx.globalAlpha = 1 - seen;
      sprite(ctx, searching, figureW);
      ctx.globalAlpha = seen;
      sprite(ctx, traveller, figureW);
      ctx.restore();
      ctx.restore();
      const paneX = pane * 0.83 * win.w;
      const stileX = win.x + paneX;
      ctx.save();
      // The mist rides on the sash, so it only covers glass right of its edge.
      if (view.image) {
        ctx.beginPath();
        ctx.rect(stileX, 0, w - stileX, h);
        ctx.clip();
      }
      ctx.translate(paneX, 0);
      ctx.globalAlpha =
        beat === "glass" ? 1 : beat === "noticed" ? 1 - 0.48 * greeting : 0.52;
      ctx.drawImage(mist.canvas, 0, 0, w, h);
      ctx.globalAlpha = 0.47;
      ctx.strokeStyle = "#e6f0ee";
      for (const d of drops) {
        const x = d.x * w,
          y = ((d.y + elapsed * d.speed) % 1) * h;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - 1, y + 4 + d.speed * 180);
        ctx.stroke();
      }
      ctx.restore();
      // The sash slides with the glass, behind the fixed frame.
      if (sash.naturalWidth && view.image) {
        ctx.drawImage(sash, stileX, win.y, win.w, win.h);
      } else {
        const stileW = Math.max(5, win.w * 0.014);
        const stile = ctx.createLinearGradient(stileX, 0, stileX + stileW, 0);
        stile.addColorStop(0, "#2a1d17");
        stile.addColorStop(0.35, "#6a4630");
        stile.addColorStop(1, "#3a2820");
        ctx.fillStyle = stile;
        ctx.fillRect(stileX, win.y, stileW, win.h);
      }
      // The fixed carriage stays in the foreground as the platform moves.
      if (view.image) {
        ctx.drawImage(
          view.image,
          view.left,
          view.top + sway,
          view.image.width * view.scale,
          view.image.height * view.scale,
        );
      } else {
        const sill = ctx.createLinearGradient(0, h * 0.735, 0, h * 0.775);
        sill.addColorStop(0, "#b39269");
        sill.addColorStop(0.15, "#584739");
        sill.addColorStop(0.68, "#382f32");
        sill.addColorStop(1, "#806349");
        ctx.fillStyle = sill;
        ctx.fillRect(0, h * 0.735, w, h * 0.039);
        const cabin = ctx.createLinearGradient(0, h * 0.774, 0, h);
        cabin.addColorStop(0, "#54463d");
        cabin.addColorStop(1, "#211e24");
        ctx.fillStyle = cabin;
        ctx.fillRect(0, h * 0.774, w, h * 0.23);
      }
      const spot = latchSpot(win, paneX);
      ctx.save();
      if (view.image) {
        // It rides away on the sash, out of sight behind the frame.
        ctx.beginPath();
        ctx.rect(win.x, win.y, win.w, win.h);
        ctx.clip();
      }
      ctx.translate(spot.x, spot.y);
      const rail = spot.rail;
      const glowing = beat === "latch" ? 6 + 5 * Math.sin(age * 3) : 0;
      if (latchRail.naturalWidth && latchKnob.naturalWidth) {
        const railH = (rail * latchRail.height) / latchRail.width;
        ctx.drawImage(latchRail, -rail / 2, -railH / 2, rail, railH);
        // The grip travels inside the painted slot (x 102–897 of 1000).
        const knobW = rail * 0.3;
        const knobH = (knobW * latchKnob.height) / latchKnob.width;
        const slot = rail * 0.397 - knobW / 2;
        ctx.shadowColor = "#eec789";
        ctx.shadowBlur = glowing * 1.6;
        ctx.drawImage(
          latchKnob,
          lerp(-slot, slot, latch) - knobW / 2,
          -knobH / 2,
          knobW,
          knobH,
        );
      } else {
        ctx.fillStyle = "#39322d";
        ctx.beginPath();
        ctx.roundRect(-rail / 2, -6, rail, 12, 5);
        ctx.fill();
        const brass = ctx.createLinearGradient(0, -11, 0, 11);
        brass.addColorStop(0, "#f3d99a");
        brass.addColorStop(0.5, "#a97a47");
        brass.addColorStop(1, "#65513d");
        ctx.fillStyle = brass;
        ctx.shadowColor = "#eec789";
        ctx.shadowBlur = glowing;
        ctx.beginPath();
        ctx.roundRect(-rail * 0.46 + latch * rail * 0.7, -11, rail * 0.27, 22, 6);
        ctx.fill();
      }
      ctx.restore();
      if (pane > 0.1 && beat !== "latch") {
        const travel = beat === "handoff" ? easeInOut(age / 5.4) : 1;
        // From the traveller's hand to just inside the sill.
        noteX =
          lerp(
            (figureX - figureW * 0.21) / w,
            (win.x + win.w * 0.49) / w,
            travel,
          ) +
          0.025 * Math.sin(elapsed * 2) * (1 - depart);
        noteY =
          lerp(
            (figureY - h * 0.025 + figureW * 0.32) / h,
            (win.y + win.h * 0.857) / h,
            travel,
          ) - depart * 0.14;
        noteW = size * (0.14 + 0.28 * travel + 0.25 * depart);
        ctx.save();
        const cx = noteX * w,
          cy = noteY * h;
        const pivot = pinned ?? { x: noteX, y: noteY };
        ctx.translate(pivot.x * w, pivot.y * h);
        ctx.rotate(
          (-0.12 + 0.1 * Math.sin(elapsed * 3.8) * (pinned ? 0.2 : 1)) *
            (1 - depart),
        );
        ctx.translate(cx - pivot.x * w, cy - pivot.y * h);
        letter.draw(ctx, noteW);
        ctx.restore();
      }
    },
    destroy() {
      letter.destroy();
      io.sound.setHiss(0);
    },
  };
};
