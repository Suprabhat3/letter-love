// Turns the painted PNGs of "The Whole City" (public/openings/city/*.png) into
// what the scene loads:
//
//   <name>.webp        the building with its lights on
//   <name>-dark.webp   the same building in the power cut
//   (and the small things along the street: stall, lamp, tree, dog, family)
//   far.webp           an atlas of small versions for the pull-back
//                      (rows: dark, lit, tree green, trunk brown)
//   street.webp        a row of lit houses along the foot of the letter
//
// Every sprite keeps its full width-to-height ratio, so the pixel anchors in
// anchors.md still apply after scaling. A PNG that is no longer in the folder is
// skipped and its finished webp kept. Run: node scripts/city-art.mjs

import sharp from "sharp";
import { existsSync } from "node:fs";
import { join } from "node:path";

const DIR = "public/openings/city";
const SIGNS = ["cinema", "bakery", "bus-stop", "billboard"];
const HOMES = ["home-a", "home-b", "home-c", "home-d", "home-e"];
/** Street things and their widths. Their dark version is only dimmed: orange fur is not a lamp. */
const PROPS = [["chai-stall", 520], ["lamp", 200], ["tree", 400], ["dog", 300], ["family", 420]];
const src = (name) => join(DIR, `${name}.png`);
const have = (name) => existsSync(src(name));
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

async function pixels(name, width) {
  const { data, info } = await sharp(src(name))
    .resize({ width, withoutEnlargement: true })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return { data, w: info.width, h: info.height };
}

/** 0..1: how much of a pixel is painted lamplight rather than wall. */
function warmth(r, g, b) {
  const yellow = clamp((Math.min(r, g * 1.25) - b - 28) / 75);
  return yellow * clamp((r - 95) / 80) * clamp((g / Math.max(1, r) - 0.42) / 0.16);
}

const GRADES = {
  lit: (r, g, b) => [r, g, b],
  dark(r, g, b) {
    const k = warmth(r, g, b);
    const l = r * 0.3 + g * 0.59 + b * 0.11;
    // Unlit glass is a cold, faint reflection; walls just fall into the night.
    const mix = (wall, glass) => wall * (1 - k) + glass * k;
    return [
      mix((r * 0.72 + l * 0.28) * 0.36, 16 + l * 0.05),
      mix((g * 0.72 + l * 0.28) * 0.39, 20 + l * 0.07),
      mix((b * 0.72 + l * 0.28) * 0.62, 46 + l * 0.12),
    ];
  },
  dusk(r, g, b) {
    const l = r * 0.3 + g * 0.59 + b * 0.11;
    return [(r * 0.7 + l * 0.3) * 0.44, (g * 0.7 + l * 0.3) * 0.46, (b * 0.7 + l * 0.3) * 0.68];
  },
  /** People and the dog are small, so starlight has to lift them off the street. */
  warm: (r, g, b) => [r * 1.32 + 10, g * 1.24 + 6, b * 1.1],
  /** A power cut does not put out an oil lantern or a stove. */
  oil(r, g, b) {
    const flame = clamp((Math.min(r, g * 1.3) - b - 95) / 50) * clamp((r - 205) / 30);
    return GRADES.dusk(r, g, b).map((v, i) => v * (1 - flame) + [r, g, b][i] * flame);
  },
  tree(r, g, b) {
    const k = warmth(r, g, b);
    const l = (r * 0.3 + g * 0.59 + b * 0.11) / 255;
    const wall = [6 + l * 74, 26 + l * 158, 30 + l * 76];
    const lamp = [255, 226, 140];
    return wall.map((v, i) => v * (1 - k) + lamp[i] * k);
  },
  trunk(r, g, b) {
    const k = warmth(r, g, b);
    const l = (r * 0.3 + g * 0.59 + b * 0.11) / 255;
    const wall = [40 + l * 190, 22 + l * 110, 20 + l * 62];
    const lamp = [255, 214, 130];
    return wall.map((v, i) => v * (1 - k) + lamp[i] * k);
  },
};

function grade({ data, w, h }, how) {
  const out = Buffer.from(data);
  for (let i = 0; i < out.length; i += 4) {
    if (!out[i + 3]) continue;
    const c = GRADES[how](out[i], out[i + 1], out[i + 2]);
    for (let j = 0; j < 3; j++) out[i + j] = clamp(Math.round(c[j]), 0, 255);
  }
  return sharp(out, { raw: { width: w, height: h, channels: 4 } });
}

const webp = { quality: 82, alphaQuality: 90, effort: 6 };

await Promise.all(
  [...SIGNS.map((n) => [n, 1000]), ...HOMES.map((n) => [n, 640]), ["tower", 640]].filter(([n]) => have(n)).map(async ([name, width]) => {
    const px = await pixels(name, width);
    await grade(px, "lit").webp(webp).toFile(join(DIR, `${name}.webp`));
    await grade(px, "dark").webp({ ...webp, quality: 76 }).toFile(join(DIR, `${name}-dark.webp`));
  }),
);
await Promise.all(
  PROPS.filter(([n]) => have(n)).map(async ([name, width]) => {
    const px = await pixels(name, width);
    // A lamp's glass goes cold like a window; everything else just loses the light.
    const how = name === "lamp" ? "dark" : name === "chai-stall" ? "oil" : "dusk";
    await grade(px, name === "family" || name === "dog" ? "warm" : "lit").webp(webp).toFile(join(DIR, `${name}.webp`));
    await grade(px, how).webp({ ...webp, quality: 76 }).toFile(join(DIR, `${name}-dark.webp`));
  }),
);
if (have("auto")) await sharp(src("auto")).webp(webp).toFile(join(DIR, "auto.webp"));
if (have("snow")) await sharp(src("snow")).resize(512).webp({ quality: 80 }).toFile(join(DIR, "snow.webp"));

// The atlas: 128 px wide cells, tall enough for the tower's 2:3 sheet.
const CELL = [128, 192];
const FAR = ["home-a", "home-b", "home-c", ...SIGNS, "tower", "home-d", "home-e"];
const atlas = join(DIR, "far.webp");
const old = existsSync(atlas) ? await sharp(atlas).ensureAlpha().png().toBuffer() : null;
const oldWidth = old ? (await sharp(old).metadata()).width : 0;
const cells = [];
for (const [col, name] of FAR.entries()) {
  if (!have(name)) {
    if ((col + 1) * CELL[0] > oldWidth) throw new Error(`${name}: no PNG, and no column in far.webp`);
    const kept = await sharp(old).extract({ left: col * CELL[0], top: 0, width: CELL[0], height: CELL[1] * 4 }).png().toBuffer();
    cells.push({ input: kept, left: col * CELL[0], top: 0 });
    continue;
  }
  const px = await pixels(name, CELL[0]);
  for (const [row, how] of ["dark", "lit", "tree", "trunk"].entries()) {
    cells.push({ input: await grade(px, how).png().toBuffer(), left: col * CELL[0], top: row * CELL[1] });
  }
}
await sharp({ create: { width: FAR.length * CELL[0], height: 4 * CELL[1], channels: 4, background: "#0000" } })
  .composite(cells)
  .webp({ quality: 88, alphaQuality: 95 })
  .toFile(atlas);

// The letter's street. [sheet, width, centre x]; feet share one line.
const [W, H] = [1200, 420];
const row = [];
const houses = [
  ["home-c", 250, 110], ["home-b", 215, 285], ["bakery", 245, 455], ["home-a", 225, 620],
  ["cinema", 265, 775], ["home-b", 205, 935], ["billboard", 255, 1085],
];
for (const [name, width, x] of houses.every(([n]) => have(n)) ? houses : []) {
  const art = await sharp(src(name)).resize({ width }).png().toBuffer({ resolveWithObject: true });
  row.push({ input: art.data, left: Math.round(x - width / 2), top: Math.round(H - art.info.height * 0.95) });
}
if (row.length) {
  const street = await sharp({ create: { width: W, height: H, channels: 4, background: "#0000" } }).composite(row).png().toBuffer();
  await sharp(street).webp({ quality: 80, alphaQuality: 88 }).toFile(join(DIR, "street.webp"));
}
