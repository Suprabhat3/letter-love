// Preview art for "From Where I Stood": the guests looking up at the mirror
// ball in the instant it bursts. Writes public/og/rooftop.jpg (page backdrop
// and gallery), rooftop-link.jpg (link preview, room for names on the left)
// and rooftop-tall.jpg (story). Needs the painted PNGs in
// public/openings/rooftop. Run: node scripts/rooftop-og.mjs

import sharp from "sharp";

const DIR = "public/openings/rooftop/";
let seed = 7;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const n = (v) => v.toFixed(1);

const SHADES = ["#fff6dc", "#ffd98c", "#ffb95e", "#c9b8ff", "#8f86e0", "#5d58b4", "#443e94", "#ff9fb8", "#9fd0ff"];

/**
 * A mirror ball coming apart: tiles leave along the line from its centre. The
 * cord fades in at `cordTop`, so it can stay clear of text above.
 */
function ball(cx, cy, r, reach, cordTop = 0) {
  const flying = [];
  const still = [];
  const ROWS = 13;
  for (let i = 0; i < ROWS; i++) {
    const a = -Math.PI / 2 + (Math.PI * i) / ROWS;
    const b = a + (Math.PI / ROWS) * 0.9;
    const cols = Math.max(4, Math.round(13 * Math.cos((a + b) / 2)));
    for (let j = 0; j < cols; j++) {
      const l = -Math.PI / 2 + (Math.PI * j) / cols;
      const m = l + (Math.PI / cols) * 0.9;
      const pts = [[a, l], [a, m], [b, m], [b, l]].map(([p, q]) => [Math.cos(p) * Math.sin(q) * r, Math.sin(p) * r]);
      const mx = pts.reduce((s, p) => s + p[0], 0) / 4;
      const my = pts.reduce((s, p) => s + p[1], 0) / 4;
      const lit = Math.max(0, rand() * 0.72 + ((mx + my) / r + 0.6) * 0.2);
      const fill = SHADES[Math.floor(lit * SHADES.length) % SHADES.length];
      const gone = rand() < 0.22 + (Math.hypot(mx, my) / r) * 0.3;
      if (!gone) {
        still.push(`<polygon points="${pts.map(([x, y]) => `${n(cx + x)},${n(cy + y)}`).join(" ")}" fill="${fill}"/>`);
        continue;
      }
      still.push(`<polygon points="${pts.map(([x, y]) => `${n(cx + x)},${n(cy + y)}`).join(" ")}" fill="#1c1746"/>`);
      for (let k = 0; k < 3; k++) {
        const angle = Math.atan2(my, mx) + (rand() - 0.5) * 0.7;
        const far = r * 1.1 + Math.pow(rand(), 1.5) * reach;
        const size = r * (0.07 + rand() * 0.1);
        const turn = rand() * 360;
        const x = cx + Math.cos(angle) * far;
        const y = cy + Math.sin(angle) * far * 0.8;
        flying.push(`<g transform="translate(${n(x)} ${n(y)}) rotate(${n(turn)}) skewX(${n(rand() * 34 - 17)}) scale(1 ${n(0.45 + rand() * 0.55)})">
          <rect x="${n(-size)}" y="${n(-size)}" width="${n(size * 2)}" height="${n(size * 2)}" fill="${SHADES[Math.floor(rand() * SHADES.length)]}"/>
          <path d="M${n(-size)} ${n(-size)}h${n(size * 1.5)}L${n(-size)} ${n(size * 0.6)}Z" fill="#fff" opacity=".4"/></g>`);
      }
    }
  }
  const beams = Array.from({ length: 16 }, (_, i) => {
    const a = (i / 16) * Math.PI * 2 + rand() * 0.25;
    const w = 0.025 + rand() * 0.05;
    const R = reach * (1.1 + rand() * 0.7);
    return `<path d="M${n(cx)} ${n(cy)}L${n(cx + Math.cos(a - w) * R)} ${n(cy + Math.sin(a - w) * R)}L${n(cx + Math.cos(a + w) * R)} ${n(cy + Math.sin(a + w) * R)}Z" fill="url(#beam)"/>`;
  }).join("");
  return `<defs>
    <radialGradient id="glow" gradientUnits="userSpaceOnUse" cx="${cx}" cy="${cy}" r="${r * 4}"><stop offset="0" stop-color="#ffdc9a" stop-opacity=".9"/><stop offset=".3" stop-color="#ff9d6e" stop-opacity=".35"/><stop offset="1" stop-color="#ff9d6e" stop-opacity="0"/></radialGradient>
    <radialGradient id="beam" gradientUnits="userSpaceOnUse" cx="${cx}" cy="${cy}" r="${reach * 1.1}"><stop offset="0" stop-color="#ffe9b8" stop-opacity=".5"/><stop offset="1" stop-color="#c9b8ff" stop-opacity="0"/></radialGradient>
    <linearGradient id="cord" x2="0" y2="1"><stop offset="0" stop-color="#2a1c2c" stop-opacity="${cordTop ? 0 : 1}"/><stop offset="1" stop-color="#2a1c2c"/></linearGradient>
    <radialGradient id="round" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff" stop-opacity=".35"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#120c3a" stop-opacity=".6"/></radialGradient>
  </defs>
  <circle cx="${cx}" cy="${cy}" r="${r * 4}" fill="url(#glow)"/>${beams}
  <rect x="${n(cx - r * 0.025)}" y="${cordTop}" width="${n(r * 0.05)}" height="${n(cy - r - cordTop)}" fill="url(#cord)"/>
  <circle cx="${cx}" cy="${cy}" r="${r}" fill="#0f0b30"/>${still.join("")}<circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#round)"/>${flying.join("")}`;
}

/** `view` is the part of the plate to keep, in its own pixels: [x, y, width]. */
async function make(out, w, h, plate, view, people, b, quality = 82) {
  const scale = w / view[2];
  const cut = (file) =>
    sharp(DIR + file).extract({ left: view[0], top: view[1], width: view[2], height: Math.min(Math.round(h / scale), 9e9) }).resize(w, h).png().toBuffer();
  const layers = [{ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${ball(...b)}</svg>`) }];
  layers.push({ input: await cut(`terrace-${plate}.png`) });
  const shadow = people.map(([, height, x, feet]) =>
    `<ellipse cx="${x + height * 0.39}" cy="${feet}" rx="${height * 0.36}" ry="${height * 0.022}" fill="#1a0f3a" opacity=".5" filter="url(#s)"/>`).join("");
  layers.push({ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><filter id="s" x="-20%" y="-200%" width="140%" height="500%"><feGaussianBlur stdDeviation="${w / 160}"/></filter>${shadow}</svg>`) });
  for (const [file, height, x, feet] of people) {
    const input = await sharp(DIR + file).resize({ height }).png().toBuffer();
    layers.push({ input, left: x, top: Math.round(feet - (height * 1726) / 1800) });
  }
  const img = sharp(await cut(`skyline-${plate}.png`)).composite(layers).jpeg({ quality, mozjpeg: true });
  const info = await img.toFile(`public/og/${out}.jpg`);
  console.log(out, info.width, info.height, Math.round(info.size / 1024) + " KB");
}

await make("rooftop", 1600, 900, "wide", [0, 0, 2880], [["friends-left.png", 560, 330, 862], ["friends-right.png", 560, 850, 862]], [800, 215, 88, 520]);
await make("rooftop-link", 1200, 630, "wide", [160, 170, 2620], [["friends-left.png", 372, 610, 600], ["friends-right.png", 372, 890, 600]], [900, 150, 62, 330]);
await make("rooftop-tall", 1080, 1920, "tall", [0, 0, 1620], [["friends-left.png", 660, 30, 1800], ["friends-right.png", 660, 540, 1800]], [540, 985, 112, 400, 690]);
