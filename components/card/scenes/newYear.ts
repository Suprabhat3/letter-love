import { hashString, mulberry32, type SceneFactory } from "./engine";

type Ink = CanvasRenderingContext2D;
const tau = Math.PI * 2;
const clamp = (v: number) => Math.max(0, Math.min(1, v));
const gold = "#ffe1a2";

function circle(c: Ink, x: number, y: number, r: number) {
  c.beginPath();
  c.arc(x, y, r, 0, tau);
}

function glow(c: Ink, x: number, y: number, r: number, color: string) {
  const light = c.createRadialGradient(x, y, 0, x, y, r);
  light.addColorStop(0, color);
  light.addColorStop(1, color.slice(0, 7) + "00");
  c.fillStyle = light;
  c.fillRect(x - r, y - r, 2 * r, 2 * r);
}

function clock(c: Ink, radius: number, seconds: number) {
  c.save();
  c.scale(radius / 100, radius / 100);
  glow(c, 0, 0, 138, "#ffca7166");
  c.fillStyle = "#071a35ed";
  circle(c, 0, 0, 100);
  c.fill();
  c.strokeStyle = c.fillStyle = gold;
  for (const r of [100, 96, 86]) {
    c.lineWidth = r === 96 ? 1.6 : 0.5;
    circle(c, 0, 0, r);
    c.stroke();
  }
  for (let i = 0; i < 60; i++) {
    c.fillRect(-0.55, -94, 1.1, i % 5 ? 3 : 7);
    c.rotate(tau / 60);
  }
  c.font = "13px Georgia, serif";
  ["XII","I","II","III","IV","V","VI","VII","VIII","IX","X","XI"].forEach((n, i) => {
    const a = i * tau / 12;
    c.fillText(n, 74 * Math.sin(a), -74 * Math.cos(a));
  });
  c.font = "italic 12px Georgia, serif";
  c.fillText("Venezia", 0, 31);
  c.fillStyle = "#fff6d6";
  c.fillRect(-1.5, -57, 3, 63);
  c.rotate(-seconds * tau / 60);
  c.fillStyle = "#ffad79";
  c.fillRect(-0.9, -83, 1.8, 103);
  circle(c, 0, 0, 4);
  c.fill();
  c.restore();
}

const colors = ["#ffd68c", "#ff98ac", "#80eaff", "#ffc276", "#d6aeff"];

// Drag slows the sparks while gravity pulls the older trails down.
function burst(c: Ink, x: number, y: number, size: number, age: number, index: number, h: number) {
  if (age < 0 || age > 2) return;
  const color = colors[index % colors.length];
  c.save();
  c.globalCompositeOperation = "lighter";
  c.globalAlpha = clamp(1 - age / 2);
  glow(c, x, y, size, color + "42");
  c.strokeStyle = color;
  c.fillStyle = "#fff4cf";
  const reach = (t: number) => 1 - Math.exp(-2.6 * t);
  const tail = Math.max(0, age - 0.16);
  const headRadius = reach(age) * size;
  const tailRadius = reach(tail) * size;
  for (let i = 0; i < 84; i++) {
    const a = i * 2.4 + index;
    const speed = 0.32 + (i * 37 % 83) / 118;
    const dx = speed * Math.sin(a), dy = speed * Math.cos(a);
    const px = x + dx * headRadius, py = y + size * 0.21 * age ** 2 + dy * headRadius;
    c.globalAlpha = clamp(1.45 - age * 0.8) * (0.7 + 0.3 * Math.sin(i + age * 22));
    c.beginPath();
    c.moveTo(x + dx * tailRadius, y + size * 0.21 * tail ** 2 + dy * tailRadius);
    c.lineTo(px, py);
    c.stroke();
    c.fillRect(px - 1, py - 1, 2, 2);
  }
  c.fillStyle = color;
  c.globalAlpha = clamp(1 - age / 2) * 0.45;
  for (let j = 0; j < 30; j++) {
    const ripple = Math.sin(j * 43 + age * 5);
    c.fillRect(x + ripple * size * 0.18, h * (0.79 + j * 0.007), size * (0.1 + ripple * 0.08), 1.4);
  }
  c.restore();
}

function opening(dawn: boolean): SceneFactory {
  return (stage, io) => {
    const c = stage.ctx;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const painting = new Image();
    painting.src = dawn ? "/og/first-light.jpg" : "/og/midnight.jpg";
    const random = mulberry32(hashString(io.seed));
    const stars = Array.from({ length: 100 }, () => [random(), random(), random()]);
    const year = io.year?.trim() || "";
    const name = io.to.trim() || "You";
    const wish = io.wish?.trim() || "May the good days surprise you.";
    const duration = dawn ? 1.8 : 3;
    let elapsed = 0, lift = 0, startY = 0, tick = 0;
    let playing = false, finished = false;
    let touch: { x: number; y: number; age: number; index: number }[] = [];
    io.hint(dawn ? "Slide up or tap to raise the sun" : "Tap the clock to count down");

    function play() {
      if (playing) return;
      playing = true;
      elapsed = reduced ? duration + 1 : lift * duration;
      io.hint("");
      if (dawn) io.sound.swell();
      else io.sound.bell(523);
    }

    return {
      down(x, y) {
        startY = y;
        if (!dawn && !playing) play();
        else if (!dawn && finished && !reduced && touch.length < 5) {
          touch.push({ x: x / stage.w, y: y / stage.h, age: 0, index: Math.floor(random() * 5) });
          io.sound.boom(0.5);
        }
      },
      move(_, y, __, pressed) {
        if (!playing && dawn && pressed && !reduced) {
          lift = clamp((startY - y) / (stage.h * 0.25));
          if (lift >= 1) play();
        }
      },
      up() { if (dawn) play(); },
      key: play,
      frame(dt, time) {
        const { w, h } = stage;
        const unit = Math.min(w, h);
        const t = reduced ? 0 : time;
        if (playing) elapsed += dt;
        const progress = playing ? clamp(elapsed / duration) : lift;
        const after = elapsed - duration;
        if (!dawn && tick < Math.min(2, Math.floor(elapsed)) && !reduced) {
          io.sound.bell(++tick === 1 ? 659 : 784);
        }
        if (!finished && after >= 0) {
          finished = true;
          io.sound.chime();
          if (!dawn && !reduced) io.sound.boom();
          io.finale();
        }

        c.fillStyle = "#091835";
        c.fillRect(0, 0, w, h);
        if (painting.naturalWidth) {
          const width = Math.max(w, h * 1.5);
          // Keep the gondola in portrait and the skyline in widescreen.
          const x = (w - width) * (dawn ? 0.5 : 0.33);
          c.drawImage(painting, x, 0, width, h);
        }
        const shade = c.createLinearGradient(0, 0, 0, h);
        shade.addColorStop(0, "#06112ebb");
        shade.addColorStop(0.55, "transparent");
        shade.addColorStop(1, "#05092366");
        c.fillStyle = shade;
        c.fillRect(0, 0, w, h);
        if (dawn) {
          c.fillStyle = "rgba(8,18,58," + (0.69 - 0.69 * progress) + ")";
          c.fillRect(0, 0, w, h);
          const y = h * (0.60 - 0.135 * progress);
          const r = unit * (0.042 + 0.035 * progress);
          glow(c, w / 2, y, r * 4.7, "#ffab50ca");
          glow(c, w / 2, y, r * 2, "#ffe483");
          c.fillStyle = "#fffbd6";
          circle(c, w / 2, y, r);
          c.fill();
        }
        c.fillStyle = "#fff6cd";
        for (const [x, y, z] of stars) {
          c.globalAlpha = (0.55 + 0.4 * Math.sin(t * 2 + x * 90)) * (dawn ? 1 - progress * 0.65 : 1);
          const px = x * w, py = dawn ? ((y + t * 0.018 * (1 + z)) % 1) * h : y * h * 0.64;
          c.fillRect(px, py, 0.7 + z * 1.6, 0.7 + z * 1.6);
        }
        c.globalAlpha = 1;
        if (finished && !dawn && !reduced) {
          for (let i = 0; i < 5; i++) {
            burst(c, w * [0.17, 0.81, 0.5, 0.08, 0.91][i], h * [0.23, 0.36, 0.14, 0.45, 0.19][i],
              unit * 0.25, (after - i * 0.52) % 4.5, i, h);
          }
          for (const b of touch) b.age += dt;
          if (touch.length) touch = touch.filter(b => b.age < 2);
          for (const b of touch) burst(c, b.x * w, b.y * h, unit * 0.3, b.age, b.index, h);
        }

        c.textAlign = "center";
        c.textBaseline = "middle";
        const text = (value: string, y: number, size: number, italic = false) => {
          c.font = (italic ? "italic " : "") + size + "px Georgia, serif";
          c.fillStyle = italic ? "#fff9eb" : gold;
          c.shadowColor = "#000925";
          c.shadowBlur = 9;
          c.fillText(value, w / 2, h * y, w * 0.86);
          c.shadowBlur = 0;
        };
        if (!finished && !dawn) {
          c.save();
          c.translate(w / 2, h * 0.365);
          clock(c, Math.min(unit * 0.31, h * 0.195), 3 - Math.floor(elapsed));
          c.restore();
          text(playing ? String(3 - tick) : "Three seconds to midnight", 0.625,
            playing ? unit * 0.105 : unit * 0.052, true);
        } else if (!finished) {
          text("The first morning" + (year ? " of " + year : ""), 0.25, unit * 0.067, true);
          text("For " + name, 0.33, unit * 0.05);
        } else {
          c.globalAlpha = reduced ? 1 : clamp(after / 0.5);
          text(year || "✦", dawn ? 0.135 : 0.20, unit * 0.052);
          text("Happy New Year", dawn ? 0.207 : 0.295, unit * 0.081, true);
          text(name, dawn ? 0.302 : 0.41, unit * 0.124);
          if (dawn) {
            const size = Math.min(unit * 0.051, 29);
            c.font = "italic " + size + "px Georgia, serif";
            const lines = [""];
            for (const word of wish.split(/\s+/)) {
              const last = lines.length - 1;
              const next = (lines[last] + " " + word).trim();
              if (lines[last] && c.measureText(next).width > w * 0.81) lines.push(word);
              else lines[last] = next;
            }
            const veil = c.createLinearGradient(0, h * 0.55, 0, h * 0.84);
            veil.addColorStop(0, "transparent");
            veil.addColorStop(0.45, "#091431a8");
            veil.addColorStop(1, "transparent");
            c.fillStyle = veil;
            c.fillRect(0, h * 0.55, w, h * 0.29);
            const spacing = size * 1.35 / h;
            const top = 0.686 - Math.min(lines.length - 1, 2) * spacing / 2;
            lines.slice(0, 3).forEach((line, i) =>
              text(line + (i === 2 && lines.length > 3 ? "…" : ""), top + i * spacing, size, true));
          }
          c.globalAlpha = 1;
        }
      },
    };
  };
}

export const createMidnight = opening(false);
export const createFirstLight = opening(true);
