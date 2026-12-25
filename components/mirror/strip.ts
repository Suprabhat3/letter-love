// The picture they leave with: a photobooth strip of them reading the line,
// next to the line itself. Drawn on the phone, 1080 × 1920, so it can go
// straight to a story.
//
// The words are set beside the photos because in the photos themselves the
// phone is small and usually out of focus.

export const STRIP_W = 1080;
export const STRIP_H = 1920;

type Image = CanvasImageSource;

export interface StripWords {
  line: string;
  from: string;
  to: string;
}

const FRAME = 440;
const EDGE = 26;

/** Greedy wrap at the largest size where every word fits and the block isn't too tall. */
function fit(ctx: CanvasRenderingContext2D, text: string, width: number, height: number) {
  const words = text.split(/\s+/).filter(Boolean);
  for (let size = 104; ; size -= 4) {
    ctx.font = `${size}px valty, Georgia, serif`;
    const lines: string[] = [];
    let line = "";
    for (const word of words) {
      const next = line ? `${line} ${word}` : word;
      if (line && ctx.measureText(next).width > width) {
        lines.push(line);
        line = word;
      } else line = next;
    }
    if (line) lines.push(line);
    const leading = size * 1.14;
    const fits = lines.every((l) => ctx.measureText(l).width <= width) && lines.length * leading <= height;
    if (fits || size <= 32) return { size, lines, leading };
  }
}

export function drawStrip(ctx: CanvasRenderingContext2D, shots: readonly Image[], { line, from, to }: StripWords) {
  // The same dark glass the line was read on.
  const wall = ctx.createLinearGradient(0, 0, 0, STRIP_H);
  wall.addColorStop(0, "#3b1527");
  wall.addColorStop(1, "#1a0911");
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, STRIP_W, STRIP_H);
  const lamp = ctx.createRadialGradient(800, 760, 40, 800, 760, 820);
  lamp.addColorStop(0, "rgba(255, 176, 160, 0.26)");
  lamp.addColorStop(1, "rgba(255, 176, 160, 0)");
  ctx.fillStyle = lamp;
  ctx.fillRect(0, 0, STRIP_W, STRIP_H);

  const paperW = FRAME + EDGE * 2;
  const paperH = shots.length * (FRAME + EDGE) + EDGE + 34;
  ctx.save();
  ctx.translate(76 + paperW / 2, STRIP_H / 2);
  ctx.rotate(-0.028);
  ctx.translate(-paperW / 2, -paperH / 2);
  ctx.shadowColor = "rgba(8, 2, 5, 0.55)";
  ctx.shadowBlur = 50;
  ctx.shadowOffsetY = 26;
  ctx.fillStyle = "#fff8f1";
  ctx.beginPath();
  ctx.roundRect(0, 0, paperW, paperH, 10);
  ctx.fill();
  ctx.shadowColor = "transparent";
  shots.forEach((shot, i) => {
    ctx.drawImage(shot, EDGE, EDGE + i * (FRAME + EDGE), FRAME, FRAME);
  });
  ctx.restore();

  const x = 76 + paperW + 62;
  const width = STRIP_W - x - 64;
  const text = fit(ctx, line, width, 820);
  const blockH = text.lines.length * text.leading;
  let y = STRIP_H / 2 - blockH / 2;
  ctx.textBaseline = "top";
  ctx.fillStyle = "#ffe6dc";
  for (const row of text.lines) {
    ctx.fillText(row, x, y);
    y += text.leading;
  }

  ctx.font = "600 27px Inter, system-ui, sans-serif";
  ctx.fillStyle = "rgba(255, 224, 214, 0.78)";
  const credit = [from && `from ${from}`, to && `to ${to}`].filter(Boolean);
  credit.forEach((row, i) => ctx.fillText(row, x, y + 34 + i * 38, width));

  ctx.font = "500 25px Inter, system-ui, sans-serif";
  ctx.fillStyle = "rgba(255, 224, 214, 0.6)";
  ctx.fillText("letterlove.fun", x, STRIP_H / 2 + paperH / 2 - 34, width);
}

/** Null if the phone can't make the picture. */
export async function makeStrip(shots: readonly Image[], words: StripWords): Promise<Blob | null> {
  if (!shots.length) return null;
  // Canvas text falls back silently if the face isn't in yet.
  await document.fonts.load("64px valty", words.line).catch(() => {});
  const canvas = document.createElement("canvas");
  canvas.width = STRIP_W;
  canvas.height = STRIP_H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  drawStrip(ctx, shots, words);
  return new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.9));
}
