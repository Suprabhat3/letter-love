import { appendPoint, coatIndex, coats, example, readPath, type Point } from "@/lib/bridge";
import { hashString, mulberry32, type SceneFactory } from "./engine";
import { bell, disc, heart, line, plane, sapling, star, traveller } from "./bridgeArt";

type Phase = "bell" | "plane" | "flight" | "reply" | "draw" | "walk" | "hug" | "world";
type XY = [number, number];
const clamp = (n: number) => Math.max(0, Math.min(n, 1));
const smooth = (n: number) => clamp(n) ** 2 * (3 - 2 * clamp(n));
const mix = (a: number, b: number, u: number) => a + (b - a) * u;
const palette = ["#ffdf82", "#ff9fb0", "#a6ffec", "#fff6da"];
const notes = [392, 494, 587, 659, 784, 988, 1175, 1318];

function layout(w: number, h: number) {
  const span = Math.min(w * .225, h * .41);
  const rise = Math.min(h * .14, Math.max(0, (h - w * .8) * .26));
  const width = Math.min(w * .365, h * .52);
  const size = Math.min(w / 500, h / 500, 1.55);
  const x = w / 2, y = h * .515;
  const bend = Math.min(h * .275, w * .42);
  function project([u, v]: Point, side: number): XY {
    const d = (1 - u / 1000) * side;
    return [x + span * d, y + rise * d + bend * v / 1000];
  }
  return { x, y, width, size, span, rise, bend, project };
}

// Replay the pen in recorded time. A walk follows arc length instead, so a
// pause or a fast scribble in the drawing can't teleport either character.
function trace(points: Point[], progress: number): Point[] {
  if (progress >= 1) return points;
  const ms = points.at(-1)![2] * progress;
  const result = [points[0]];
  for (let i = 1; i < points.length; i++) {
    const [x, y, t] = points[i];
    if (t <= ms) result.push(points[i]);
    else {
      const [px, py, pt] = points[i - 1];
      const f = (ms - pt) / (t - pt);
      result.push([mix(px, x, f), mix(py, y, f), ms]);
      break;
    }
  }
  return result;
}

function walk(path: XY[], fraction: number): XY {
  const lengths = path.map(([x, y], i) => i ? Math.hypot(x - path[i-1][0], y - path[i-1][1]) : 0);
  let distance = lengths.reduce((a, b) => a + b, 0) * fraction;
  for (let i = 1; i < path.length; i++) {
    if (lengths[i] > 0 && distance <= lengths[i]) {
      const u = distance / lengths[i];
      return [mix(path[i-1][0], path[i][0], u), mix(path[i-1][1], path[i][1], u)];
    }
    distance -= lengths[i];
  }
  return path.at(-1)!;
}

export const createBridge: SceneFactory = (stage, io) => {
  const c = stage.ctx, sound = io.sound;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const sky = new Image(), island = new Image();
  sky.src = "/openings/bridge-sky.webp";
  island.src = "/openings/bridge-island.webp";
  const sender = readPath(io.bridge?.path) ?? example;
  const senderCoat = coatIndex(io.bridge?.coat);
  const from = io.from.trim() || "Someone";
  const to = io.to.trim() || "you";
  const duration = reduced ? 0.01 : Math.max(1.3, Math.min(6, sender.at(-1)![2] / 1000));
  const random = mulberry32(hashString(io.seed));
  const lights = Array.from({length: 80}, () => [random(), random(), random()]);
  const memory = io.bridge?.persist ? "ll.bridge." + io.seed + "." + hashString(JSON.stringify(sender)) : "";
  let mine: Point[] = [[0, 0, 0]];
  let phase: Phase = "bell";
  let age = 0, clock = 0, began = 0, lastNote = -1, lastRing = -10, leaves = -10;
  let dragging = false, wander = 0, target = 0;
  const hints: Record<Phase, string> = {
    bell: "Ring the bell on the right island",
    plane: "Send the paper plane across the clouds",
    flight: "",
    reply: "Watch the first half unfold",
    draw: "Draw from your island on the right to the middle star",
    walk: "",
    hug: "",
    world: "Touch the sky to leave little lights",
  };
  function enter(next: Phase) {
    phase = next;
    age = 0;
    lastNote = -1;
    io.hint(hints[next]);
  }
  enter("bell");
  if (memory) {
    try {
      const previous = readPath(localStorage.getItem(memory) ?? undefined);
      if (previous) {
        mine = previous;
        io.hint("Ring the bell to retrace your bridge");
      }
    } catch { /* Private browsing can disable storage. */ }
  }

  function meet() {
    dragging = false;
    enter("walk");
    sound.swell();
    if (memory) {
      try { localStorage.setItem(memory, JSON.stringify(mine)); } catch { /* Optional replay. */ }
    }
  }

  function ring() {
    lastRing = clock;
    sound.bell(659, .12);
    sound.bell(988, .11, .56);
    if (phase === "bell") enter("plane");
  }

  function send() {
    enter("flight");
    sound.whoosh();
    target = 0;
  }

  function melody(u: number) {
    const i = Math.floor(clamp(u) * 7);
    if (i > lastNote) {
      lastNote = i;
      sound.note(notes[i], .07);
    }
  }

  function draw(px: number, py: number) {
    const { x, y, span, rise, bend } = layout(stage.w, stage.h);
    const d = clamp((px - x) / span);
    const end = Math.hypot(px - x, py - y) < Math.max(23, span * .12);
    melody(1 - d);
    if (appendPoint(mine, end ? 1000 : (1 - d) * 1000, end ? 0 : (py - y - rise * d) / bend * 1000,
      (clock - began) * 1000)) meet();
  }

  const sparks: { x: number; y: number; born: number }[] = [];
  function sparkle(px: number, py: number) {
    if (sparks.length >= 16) sparks.shift();
    sparks.push({ x: px / stage.w, y: py / stage.h, born: clock });
    sound.note(notes[Math.floor(clamp(px / stage.w) * 7)]);
  }

  return {
    down(px, py, event) {
      if (!event.isPrimary) return;
      const { x, y, rise, span, size, width, project } = layout(stage.w, stage.h);
      const dx = px - x - span, dy = py - y - rise;
      if (phase === "world") { sparkle(px, py); return; }
      if (phase === "draw") {
        const [tx, ty] = project(mine.at(-1)!, 1);
        if (Math.hypot(px - tx, py - ty) < Math.max(44, size * 48)) {
          dragging = true;
          began = clock - mine.at(-1)![2] / 1000;
        } else io.hint("Start at the glowing thread and drag it to the star");
        return;
      }
      if (phase !== "bell" && phase !== "plane") return;
      if (phase === "plane" && Math.hypot(dx + 14 * size, dy + 78 * size) < Math.max(42, 46 * size)) {
        send();
      } else if (Math.hypot(dx - width * .42, dy + 24 * size) < Math.max(38, size * 38)) {
        ring();
      } else if (Math.abs(px - x) > span + width * .32) {
        leaves = clock;
        sound.flutter();
      } else if (dx > -30 && Math.abs(dy) < width * .4) {
        target = clamp(dx / width) * .35;
        sound.note(494);
      } else sparkle(px, py);
    },
    move(px, py, event, pressed) {
      if (!pressed || !event.isPrimary) return;
      if (dragging && phase === "draw") draw(px, py);
      else if (phase === "bell" || phase === "plane") {
        const { x, span, width } = layout(stage.w, stage.h);
        target = Math.min(.32, clamp((px - x - span) / width));
      }
    },
    up(event) {
      if (!event.isPrimary) return;
      if (dragging && phase === "draw") io.hint("Pick up the glowing thread where you left it");
      dragging = false;
    },
    key() {
      if (phase === "bell") ring();
      else if (phase === "plane") send();
      else if (phase === "draw") {
        mine = example.map(([x,y,t]) => [x, -y, t]);
        meet();
      } else if (phase === "world") sparkle(stage.w * random(), stage.h * .4);
    },
    frame(dt, time) {
      age += dt;
      clock += dt;
      const t = reduced ? 0 : time;
      const { w, h } = stage;
      const { x, y, size, width, span, rise, project } = layout(w, h);
      const left = x - span, right = x + span, top = y - rise, bottom = y + rise;
      wander = mix(wander, target, reduced ? 1 : clamp(dt * 7));
      if (phase === "flight" && age > (reduced ? .1 : 1.65)) {
        enter("reply");
        sound.twinkle();
      }
      if (phase === "reply") {
        melody(age / duration);
        if (age >= duration) {
          if (mine.at(-1)![0] === 1000) meet();
          else enter("draw");
        }
      }
      if (phase === "walk" && age > (reduced ? .1 : 2.9)) {
        enter("hug");
        sound.chime();
      }
      if (phase === "hug" && age > (reduced ? .1 : 1.7)) {
        enter("world");
        sound.swell();
        io.finale();
      }

      const together = phase === "hug" || phase === "world";
      const joined = together || phase === "walk";
      const progress = phase === "walk" ? smooth((age - .3) / 2.6) : together ? 1 : 0;
      const reveal = phase === "world" ? reduced ? 1 : smooth(age / 2.1) : 0;
      const zoom = reduced ? 1 : 1 + progress * .68 - reveal * 1.02;
      const sw = Math.max(w, h * 1.5);
      c.fillStyle = "#0c1437";
      c.fillRect(0, 0, w, h);
      if (sky.naturalWidth) c.drawImage(sky, (w - sw) / 2, 0, sw, h);
      const fade = c.createLinearGradient(0, 0, 0, h);
      fade.addColorStop(0, "#040c2fa6");
      fade.addColorStop(.45, "#110e3626");
      fade.addColorStop(1, "#170d3d42");
      c.fillStyle = fade;
      c.fillRect(0, 0, w, h);
      c.lineCap = c.lineJoin = "round";
      for (const [u,v,z] of lights) {
        c.globalAlpha = .55 + .4 * Math.sin(t * 2 + v * 50);
        star(c, w * u, h * v * .83, 1 + z * 2);
      }
      c.globalAlpha = 1;

      function land(px: number, py: number, scale: number, side: number) {
        c.save();
        c.translate(px, py);
        c.scale(-side, 1);
        if (island.naturalWidth) c.drawImage(island, -.92 * scale, -.455 * scale, scale, scale);
        else {
          c.fillStyle = "#4c4b65";
          c.beginPath();
          c.ellipse(-scale * .42, scale * .08, scale * .48, scale * .1, 0, 0, 2 * Math.PI);
          c.fill();
        }
        c.restore();
      }

      if (reveal > 0) {
        c.globalAlpha = reveal * .82;
        for (let i = 0; i < 12; i++) {
          const a = i * Math.PI / 6;
          const px = x + Math.cos(a) * w * (.44 + .18 * (1 - reveal));
          const py = y + Math.sin(a) * h * .32 + 4 * Math.sin(t + i);
          if (py - width * .13 < h * .3) continue;
          const r = width * (.12 + .13 * lights[i][0]);
          line(c, "#fada8d70", 1, px, py, x, y + .07 * h * Math.sin(a), x, y);
          land(px, py, r, Math.sign(Math.cos(a)) || 1);
        }
        c.globalAlpha = 1;
      }

      c.save();
      c.translate(x, y);
      c.scale(zoom, zoom);
      c.translate(-x, -y);
      land(left, top, width, -1);
      land(right, bottom, width, 1);
      if (io.bridge?.planted) sapling(c, left - width * .61, top, size * 1.25, t);
      const ringAge = reduced ? 10 : clock - lastRing;
      for (const side of [-1, 1]) {
        const px = x + side * (span + width * .42), py = y + side * rise;
        const delay = ringAge - (side === 1 ? 0 : .56);
        bell(c, px, py, size, delay > 0 ? Math.sin(delay * 15) * Math.exp(-delay * 3) : 0);
        if (delay >= 0 && delay < 1) {
          c.globalAlpha = 1 - delay;
          c.beginPath();
          c.arc(px, py - 24 * size, size * (20 + delay * 46), 0, Math.PI * 2);
          c.strokeStyle = "#ffe8a9";
          c.stroke();
          c.globalAlpha = 1;
        }
      }

      function focus(px: number, py: number, radius: number) {
        c.beginPath();
        c.arc(px, py, radius + 3 * Math.sin(t * 3), 0, 2 * Math.PI);
        c.strokeStyle = "#fff3bb";
        c.lineWidth = 1.5;
        c.shadowColor = "#ffad41";
        c.shadowBlur = 10;
        c.stroke();
        star(c, px, py - radius, 6);
        c.shadowBlur = 0;
      }
      if (phase === "bell") focus(right + width * .42, bottom - 24 * size, 25 * size);
      if (phase === "plane" || phase === "flight") {
        const u = phase === "plane" || reduced ? 0 : clamp(age / 1.65);
        const px = mix(right - 14 * size, left, u);
        const py = mix(bottom - 78 * size, top - 30 * size, u) - Math.sin(Math.PI * u) * h * .16;
        if (!u) focus(px, py, size * 29);
        plane(c, px, py, size, u * Math.PI * 2 + .15 * Math.sin(t * 4));
      }

      const leftPath = trace(sender, phase === "reply" ? clamp(age / duration) : 1).map(p => project(p, -1));
      const rightPath = mine.map(p => project(p, 1));
      function thread(points: XY[], color: string) {
        const coords = points.flat();
        c.shadowColor = color;
        c.shadowBlur = 12;
        line(c, color, (joined ? 7 : 3) * size, ...coords);
        c.shadowBlur = 0;
        line(c, "#fff8cf", 1.6 * size, ...coords);
        if (joined) {
          for (let i = 1; i < 15; i++) {
            const [px,py] = walk(points, i / 15);
            line(c, "#945732", 2 * size, px - size, py + 2 * size, px + size, py + 6 * size);
            if (i % 2) star(c, px, py - 5 * size, size * (4 + Math.sin(t * 3 + i)), palette[i % 4]);
          }
        }
        const [px, py] = points.at(-1)!;
        disc(c, px, py, 5 * size, "#fff9d6");
      }
      if (phase === "reply" || phase === "draw" || joined) thread(leftPath, "#ffbe54");
      if (phase === "draw" || joined) thread(rightPath, "#ff91ac");
      if (phase === "draw") {
        const [tx, ty] = rightPath.at(-1)!;
        focus(tx, ty, 16 * size);
        star(c, x, y, 17 * size, "#fff3af");
        focus(x, y, 22 * size);
      }

      for (const side of [-1, 1]) {
        const isMe = side === 1;
        const [px,py] = joined ? walk(isMe ? rightPath : leftPath, progress) :
          [x + side * (span + .13 * width + (isMe ? wander * width : 0)), y + side * rise];
        const gap = joined ? mix(width * .13, 10 * size, smooth(progress * 6)) : 0;
        traveller(c, px + side * gap, py, size, -side, coats[isMe ? (senderCoat + 2) % 4 : senderCoat].color,
          t, !reduced && (phase === "walk" || (isMe && Math.abs(wander - target) > .01)),
          !joined && (isMe ? phase === "plane" : true), together);
      }
      if (together) heart(c, x, y - size * 78, size * (12 + Math.sin(t * 4)), "#ff8896");
      if (!reduced && clock - leaves < 2.6) {
        const u = (clock - leaves) / 2.6;
        for (let i = 0; i < 12; i++) {
          const side = i % 2 ? -1 : 1;
          const px = x + side * (span + width * .58 - w * u * lights[i][1]);
          const py = y + side * rise - width * .28 - u * h * .32 * lights[i][0];
          const wing = 5 * Math.sin(t * 16 + i);
          line(c, "#fff0bd", 1.8, px - 6, py - wing, px, py, px + 6, py - wing);
        }
      }
      c.restore();

      for (const s of sparks) {
        const elapsed = clock - s.born;
        if (elapsed > 3) continue;
        c.globalAlpha = clamp(3 - elapsed);
        star(c, s.x * w, s.y * h - (reduced ? 0 : elapsed * 28), 12, "#fff7aa");
      }
      c.globalAlpha = 1;
      const title = {
        bell: "There you are, " + to + ".",
        plane: "I heard you.",
        flight: "",
        reply: "I came halfway.",
        draw: "Meet me here?",
        walk: "Of all the places we could meet…",
        hug: "I’m glad it’s here, with you.",
        world: "Happy New Year" + (io.year?.trim() ? " " + io.year.trim() : ""),
      }[phase];
      const caption = phase === "world" ? from + "  &  " + to :
        phase === "bell" ? from + " is waiting across the clouds" :
        phase === "draw" ? "Your turn to draw the rest" : "";
      const font = Math.min(42, w * .066, h * .062);
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.shadowColor = "#080421";
      c.shadowBlur = 10;
      c.fillStyle = "#fff7e1";
      c.font = "italic " + font + "px Georgia, serif";
      c.fillText(title, x, h * .177, w * .9);
      c.fillStyle = "#ffe1af";
      c.font = Math.max(13, font * .55) + "px Georgia, serif";
      c.fillText(caption, x, h * .177 + font * 1.25, w * .9);
      c.shadowBlur = 0;
    },
  };
};
