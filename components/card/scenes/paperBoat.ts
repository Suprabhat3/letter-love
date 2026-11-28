import {
  clamp,
  easeInOut,
  mulberry32,
  hashString,
  type SceneFactory,
} from "./engine";
import { addressedPaper, backdrop, painting, sprite } from "./paintedOpening";

type Beat = "root" | "stream" | "turn" | "corner" | "unfold" | "done";
type Ripple = { x: number; y: number; age: number; hit: boolean };

export const createPaperBoat: SceneFactory = (stage, io) => {
  const { ctx } = stage;
  const stream = painting("stream"),
    boat = painting("boat");
  const root = painting("root");
  const letter = addressedPaper(stage, io);
  const random = mulberry32(hashString(io.seed));
  const petals = Array.from({ length: 32 }, () => ({
    x: random(),
    y: random(),
    spin: random() * 6,
    drift: 0.5 + random(),
    kick: 0,
  }));
  let beat: Beat = "root";
  let age = 0,
    elapsed = 0,
    voyage = 0,
    tilt = 0,
    turn = 0,
    pull = 0;
  let slip = 0,
    sideways = 0,
    velocity = 0,
    tapCount = 0;
  let boatX = 0.36,
    boatY = 0.54,
    boatW = 1;
  let finger: { x: number; y: number } | null = null;
  let reminded = false;
  const rings: Ripple[] = [];
  io.hint("Tap the water beside the boat to send a ripple");
  function change(next: Beat, hint: string) {
    beat = next;
    age = 0;
    finger = null;
    reminded = false;
    io.hint(hint);
  }
  function ripple(x: number, y: number) {
    if (rings.length >= 24) rings.shift();
    rings.push({ x, y, age: 0, hit: false });
    io.sound.note(340 + 150 * x, 0.038);
    for (const p of petals) {
      if (Math.hypot(p.x - x, p.y - y) < 0.2)
        p.kick = (p.x >= x ? 1 : -1) * 0.12;
    }
  }
  function rotate(amount: number) {
    turn = clamp(turn + amount);
    if (turn >= 0.99)
      change("corner", "Pull the rose corner open · or tap the corner");
  }
  function unfold(amount: number) {
    pull = clamp(pull + amount);
    if (pull >= 0.99) {
      io.sound.flutter();
      change("unfold", "A letter, carried all this way.");
    }
  }
  function down(px: number, py: number) {
    const { w, h } = stage,
      x = px / w,
      y = py / h;
    if (beat === "root" || beat === "stream" || beat === "done") {
      ripple(x, y);
      return;
    }
    const nearBoat =
      Math.abs(px - boatX * w) < boatW * 0.67 &&
      Math.abs(py - boatY * h) < boatW * 0.37;
    if (!nearBoat) {
      ripple(x, y);
      return;
    }
    finger = { x, y };
    if (beat === "turn") rotate(0.26);
    else if (beat === "corner") unfold(0.5);
  }
  return {
    down,
    move(px, py, _event, pressed) {
      if (!pressed || !finger) return;
      const x = px / stage.w,
        y = py / stage.h;
      const distance = Math.hypot(x - finger.x, y - finger.y);
      finger = { x, y };
      if (beat === "turn") rotate(distance * 3.5);
      else if (beat === "corner") unfold(distance * 4.5);
    },
    up() {
      finger = null;
    },
    key() {
      if (beat === "root" || beat === "stream" || beat === "done") {
        tapCount++;
        ripple(boatX + (tapCount % 2 === 0 ? 0.12 : -0.12), boatY + 0.055);
      } else if (beat === "turn") rotate(0.35);
      else if (beat === "corner") unfold(0.5);
    },
    frame(dt) {
      const { w, h } = stage,
        size = Math.min(w, h);
      elapsed += dt;
      age += dt;
      if (beat === "stream") {
        voyage = clamp(voyage + dt / 21);
        if (voyage >= 1)
          change("turn", "Turn the boat toward you · drag or tap the hull");
      }
      if (beat === "root" && age > 7 && !reminded) {
        reminded = true;
        io.hint("Tap close to the hull. Watch the ring reach it.");
      }
      if (beat === "unfold" && age > 4.8) {
        change("done", "Your letter has arrived.");
        io.finale();
        io.sound.chime();
      }
      velocity *= Math.exp(-dt * 1.9);
      sideways =
        clamp(sideways + velocity * dt, -0.17, 0.17) * Math.exp(-dt * 0.24);
      tilt *= Math.exp(-dt * 2.1);
      const travel = easeInOut(voyage);
      boatX =
        0.36 + 0.14 * travel + Math.sin(voyage * Math.PI * 2) * 0.09 + sideways;
      boatY = 0.54 + 0.05 * Math.sin(travel * Math.PI);
      boatW = size * (0.28 + 0.2 * travel + 0.07 * turn);
      const opened =
        beat === "unfold" ? easeInOut(age / 4.3) : beat === "done" ? 1 : 0;
      backdrop(
        stage,
        stream,
        0.39 + travel * 0.21,
        0.85 - 0.68 * travel,
        "#9bbdb0",
      );
      // Flecks of sunlight and petals move with the current at different depths.
      ctx.lineWidth = 1;
      for (let i = 0; i < 38; i++) {
        const x = ((i * 0.618 + elapsed * 0.011) % 1) * w,
          y = (0.17 + ((i * 0.379) % 1) * 0.7) * h;
        ctx.strokeStyle = `rgba(255,249,213,${0.12 + 0.09 * Math.sin(i + elapsed)})`;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + 8, y - 2, x + 16 + size * 0.014, y);
        ctx.stroke();
      }
      const rootY = (0.53 + travel * 0.7) * h;
      ctx.save();
      const rootWidth = w * .39;
      ctx.translate(w * .29 - rootWidth / 2, rootY);
      sprite(ctx, root, rootWidth);
      ctx.restore();
      for (const p of petals) {
        p.x = (p.x + (p.drift * 0.012 + p.kick) * dt + 1) % 1;
        p.y = (p.y + dt * (0.003 + Math.sin(voyage * Math.PI) * 0.018)) % 1;
        p.kick *= Math.exp(-dt * 2.4);
        ctx.save();
        ctx.translate(p.x * w, p.y * h);
        ctx.rotate(p.spin + 0.4 * Math.sin(elapsed * 0.7 + p.x * 5));
        ctx.fillStyle = p.spin > 3 ? "#eebdc0" : "#ffe3d6";
        ctx.beginPath();
        ctx.ellipse(
          0,
          0,
          size * 0.008 * p.drift,
          size * 0.004 * p.drift,
          0,
          0,
          Math.PI * 2,
        );
        ctx.fill();
        ctx.restore();
      }
      for (let i = rings.length - 1; i >= 0; i--) {
        const ring = rings[i];
        ring.age += dt;
        const radius = size * (0.016 + ring.age * 0.31);
        const dx = (boatX - ring.x) * w,
          dy = (boatY - ring.y) * h;
        if (!ring.hit && radius >= Math.hypot(dx, dy / 0.53) - boatW * 0.2) {
          ring.hit = true;
          const direction = dx >= 0 ? 1 : -1;
          tilt += direction * 0.11;
          velocity = clamp(velocity + direction * 0.12, -0.25, 0.25);
          if (beat === "root") {
            slip++;
            if (slip >= 2) {
              change(
                "stream",
                "The boat is free. Tap either side to steer it downstream.",
              );
              io.sound.bell(660, 0.06);
            } else io.hint("It rocked free a little. Send another ripple.");
          }
        }
        if (ring.age > 2.8) {
          rings.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = (1 - ring.age / 2.8) * 0.85;
        for (let k = 0; k < 3; k++) {
          const r = radius * (1 - k * 0.17);
          ctx.strokeStyle = k === 1 ? "#5a9992" : "#fffae4";
          ctx.lineWidth = k === 0 ? 2 : 1;
          ctx.beginPath();
          ctx.ellipse(ring.x * w, ring.y * h, r, r * 0.53, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }
      const x = boatX * w,
        y = boatY * h + size * 0.005 * Math.sin(elapsed * 2.1);
      const rocking = tilt + 0.023 * Math.sin(elapsed * 1.8) - turn * 0.2;
      ctx.save();
      ctx.translate(x, y + boatW * 0.16);
      ctx.scale(1, -0.46);
      ctx.rotate(rocking);
      ctx.globalAlpha = 0.22 * (1 - opened);
      sprite(ctx, boat, boatW);
      ctx.restore();
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rocking * (1 - opened));
      ctx.globalAlpha = 1 - opened;
      ctx.scale(1, 1 - opened * 0.65);
      sprite(ctx, boat, boatW);
      ctx.restore();
      if (turn > 0 && opened < 1) {
        ctx.save();
        ctx.translate(x, y + boatW * 0.065);
        ctx.rotate(rocking);
        ctx.globalAlpha = turn * (1 - opened);
        ctx.font = `${Math.max(12, boatW * 0.06)}px lucy,Georgia,serif`;
        ctx.fillStyle = "#53443e";
        ctx.textAlign = "center";
        ctx.fillText(io.to.trim() || "For you", 0, 0, boatW * 0.53);
        ctx.restore();
      }
      if (beat === "corner" || opened > 0) {
        ctx.save();
        ctx.translate(
          x + boatW * 0.27 * (1 - opened),
          y - boatW * 0.04 * (1 - opened),
        );
        if (opened === 0) {
          const glow = 0.5 + 0.24 * Math.sin(age * 3);
          ctx.strokeStyle = `rgba(255,250,220,${glow})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(0, 0, boatW * 0.073, 0, Math.PI * 2);
          ctx.stroke();
        } else {
          ctx.globalAlpha = clamp(opened * 3);
          ctx.scale(1, 0.18 + 0.82 * opened);
          ctx.rotate(-0.12 * (1 - opened));
          letter.draw(ctx, size * (0.35 + 0.39 * opened));
          ctx.fillStyle = "#cf9195";
          ctx.beginPath();
          ctx.ellipse(
            size * 0.21,
            size * 0.12,
            size * 0.021,
            size * 0.009,
            -0.62,
            0,
            Math.PI * 2,
          );
          ctx.fill();
        }
        ctx.restore();
      }
    },
    destroy: letter.destroy,
  };
};
