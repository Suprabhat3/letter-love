// Turns the painted PNGs of "From Where I Stood" (public/openings/rooftop/*.png)
// into the WebP files the scene loads. Every file keeps its full proportions,
// so the anchors in anchors.md still hold as fractions of the image.
// Run: node scripts/rooftop-art.mjs

import sharp from "sharp";
import { existsSync } from "node:fs";
import { join } from "node:path";

const DIR = "public/openings/rooftop";
const SIZES = {
  "skyline-wide": 1920, "skyline-tall": 1080, "terrace-wide": 1920, "terrace-tall": 1200,
  "friends-left": 820, "friends-right": 820, cat: 520, glass: 520, cake: 520, popper: 520, sleeper: 520,
};

// The painted plate runs off the edge of its sheet, so only the slice and its
// crumbs are used: everything below this line (in 1000 px units) is cleared.
const CAKE = "M0 0H1000V1000L760 770 600 650 490 602 420 572 250 505 0 480Z";

/**
 * The painted bulbs have boxy haze around them. Keep the solid glass and cord;
 * the scene draws a round glow over each bulb itself.
 */
async function clearHaze(file) {
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const [x0, x1, y1] = [info.width * 0.055, info.width * 0.945, info.height * 0.22];
  for (let y = 0; y < y1; y++) {
    for (let x = Math.ceil(x0); x < x1; x++) {
      const a = (y * info.width + x) * 4 + 3;
      const k = Math.max(0, Math.min(1, (data[a] - 216) / 22));
      data[a] = Math.round(data[a] * k * k * (3 - 2 * k));
    }
  }
  return sharp(data, { raw: info });
}

await Promise.all(Object.entries(SIZES).map(async ([name, width]) => {
  const file = join(DIR, `${name}.png`);
  if (!existsSync(file)) return console.log("skipped, no source:", name);
  let art = sharp(file);
  if (name === "cake") {
    const mask = Buffer.from(`<svg width="1000" height="1000"><path d="${CAKE}"/></svg>`);
    art = sharp(await art.composite([{ input: mask, blend: "dest-in" }]).png().toBuffer());
  }
  if (name.startsWith("terrace")) art = await clearHaze(file);
  await art.resize({ width }).webp({ quality: 82, alphaQuality: 90, effort: 6 }).toFile(join(DIR, `${name}.webp`));
}));
