// Run with Node and FFmpeg from the repository root. All voices are synthesized here.
import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync, readFileSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";

const rate = 48000,
  tau = Math.PI * 2;
const { sin, exp, min, max, round } = Math;
const chords = {
  C: [36, 60, 64, 67, 74],
  F: [41, 60, 65, 69, 72],
  G: [43, 59, 62, 67, 69],
  D: [38, 60, 62, 65, 69],
  A: [45, 60, 64, 67, 69],
  E: [40, 59, 64, 67, 71],
  V: [43, 59, 62, 65, 69],
};
const tree = [
  "60:1.5 60:.5 60",
  "62:1.5 64:.5 64",
  "64:.5 62:.5 64:.5 65:.5 59",
  "62 60 55",
  "60:1.5 60:.5 60",
  "62:1.5 64:.5 64",
  "64:.5 62:.5 64:.5 65:.5 59",
  "62 60 67:.5 67:.5",
  "64 69 67:.5 67:.5",
  "65 65 65:.5 65:.5",
  "62 67 65:.5 65:.5",
  "64 64 55",
  "60:1.5 60:.5 60",
  "62:1.5 64:.5 64",
  "64:.5 62:.5 64:.5 65:.5 59",
  "62 60:2",
];
const verse = [
  "60:1.5 60:.5 60 64",
  "62:1.5 60:.5 62 64",
  "60:1.5 60:.5 64 67",
  "69:3 69",
  "67:1.5 64:.5 64 60",
  "62:1.5 60:.5 62 64",
  "60:1.5 57:.5 57 55",
  "60:3 69",
];
const chorus = [
  "67:1.5 64:.5 64 60",
  "62:1.5 60:.5 62 69",
  "67:1.5 64:.5 64 67",
  "69:3 72",
  ...verse.slice(4, 7),
  "60:4",
];
const jobs = [
  ["city-bed", 96, 3, "CAFGCEFVCAFDCEFGCAFV", 0],
  ["city-rise", 96, 3, "CCVCCCVCCFDCCCVCC", 4],
  ["roof-party-bed", 120, 4, "CAFGCEFG", 0],
  ["roof-frozen-bed", 60, 4, "CAFEADFG", 0],
  ["roof-midnight", 120, 4, "CGCFCGFCCGCFCGFC", 8],
];

function render([, bpm, meter, changes, tail]) {
  const beat = 60 / bpm,
    loop = !tail,
    city = meter === 3,
    frozen = bpm === 60;
  const length = round((changes.length * meter + tail) * beat * rate);
  const mix = [new Float32Array(length), new Float32Array(length)];
  let seed = 4711;
  function random() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  function play(at, kind, note, duration, volume, pan = 0) {
    const start = round(at * beat * rate),
      held = duration * beat;
    const hz = 440 * 2 ** ((note - 69) / 12),
      omega = tau * hz;
    const release =
      { pad: 1.6, bell: 2.4, pluck: 0.35, keys: 0.55, horn: 0.45, glass: 3 }[
        kind
      ] ?? 0.12;
    const count = round((held + release) * rate);
    const left = volume * Math.sqrt(1 - pan),
      right = volume * Math.sqrt(1 + pan);
    let low = 0;
    for (let i = 0; i < count; i++) {
      let j = start + i;
      if (j >= length) {
        if (!loop) break;
        j -= length;
      }
      const t = i / rate,
        p = t * omega;
      const end = exp((-7 * max(0, t - held)) / release);
      let v;
      switch (kind) {
        case "bell":
          v =
            (1 - exp(-1000 * t)) *
            (sin(p) * exp(-2 * t) +
              0.42 * sin(2.006 * p) * exp(-4 * t) +
              0.24 * sin(4.08 * p) * exp(-9 * t) +
              0.09 * sin(6.8 * p) * exp(-18 * t));
          break;
        case "glass":
          v =
            (1 - exp(-2 * t)) *
            (0.78 + 0.22 * sin(20 * t)) *
            (sin(p) + 0.37 * sin(p * 1.002) + 0.12 * sin(3.99 * p));
          break;
        case "pad": {
          const a = p + 0.12 * sin(32 * t);
          v =
            (1 - exp(-9 * t)) *
            (sin(a) +
              0.6 * sin(0.996 * p) +
              0.53 * sin(1.004 * p) +
              0.36 * sin(2 * a) +
              0.21 * sin(3 * a) +
              0.13 * sin(4 * a) +
              0.09 * sin(5 * a) +
              0.05 * sin(7 * a));
          break;
        }
        case "horn": {
          const a = p + 0.19 * sin(33 * t) - 0.6 * (1 - exp(-65 * t));
          v =
            (1 - exp(-44 * t)) *
            (sin(a) +
              0.54 * sin(2 * a) +
              0.3 * sin(3 * a) +
              0.13 * sin(4 * a) +
              0.08 * sin(5 * a));
          break;
        }
        case "keys":
          v =
            (1 - exp(-360 * t)) *
            exp(-2 * t) *
            sin(p + (0.38 + 1.3 * exp(-14 * t)) * sin(2 * p));
          break;
        case "pluck":
          v =
            (1 - exp(-550 * t)) *
            exp(-5 * t) *
            (sin(p) +
              0.48 * sin(2 * p) +
              0.32 * sin(3 * p) * exp(-6 * t) +
              0.2 * sin(5 * p) * exp(-18 * t));
          break;
        case "bass":
          v =
            (1 - exp(-300 * t)) *
            exp(-1.8 * t) *
            (sin(p) + 0.5 * sin(2 * p) + 0.2 * sin(3 * p));
          break;
        case "kick":
          v = sin(tau * (54 * t + 2.8 * (1 - exp(-45 * t)))) * exp(-14 * t);
          break;
        default: {
          const noise = random() * 2 - 1;
          low += 0.35 * (noise - low);
          v =
            kind === "snare"
              ? (low + 0.34 * sin(1150 * t)) * exp(-17 * t)
              : kind === "brush"
                ? low * sin(Math.PI * min(1, t / held)) * exp(-3 * t)
                : (noise - low) * exp(-54 * t);
        }
      }
      v *= end * min(1, (count - i) / 140);
      mix[0][j] += v * left;
      mix[1][j] += v * right;
    }
  }
  for (let b = 0; b < changes.length; b++) {
    const pos = b * meter,
      [bass, ...chord] = chords[changes[b]];
    const hit = (offset, ...args) => play(pos + offset, ...args);
    const piano = (offset, voice, dur, vol) =>
      chord.forEach((n, i) =>
        hit(offset + i * 0.008, voice, n, dur, vol, -0.6 + i * 0.4),
      );
    if (frozen) {
      chord.forEach((n, i) =>
        hit(i * 0.19, "glass", n, 3.4, 0.1, i % 2 ? 0.42 : -0.42),
      );
      hit(0, "pad", bass + 12, 3.6, 0.09);
      for (let k = 0; k < 4; k++) {
        hit(k, "bass", 36, 0.11, 0.15);
        hit(k + 0.21, "bass", 43, 0.08, 0.078);
      }
      if (b % 2 === 0) hit(2.5, "bell", chord[2] + 12, 0.8, 0.045, -0.4);
      continue;
    }
    if (city) {
      const swell = loop ? 0.55 : min(1, 0.32 + b * 0.16);
      if (b < 16 || loop) {
        hit(0, "pluck", bass + 12, 0.74, 0.31, -0.15);
        for (const k of [1, 2]) {
          hit(k, "brush", 0, 0.43, 0.068, 0.3);
          chord
            .slice(0, 3)
            .forEach((n, i) =>
              hit(
                k + i * 0.014,
                "pluck",
                n,
                0.32,
                0.081 * swell + 0.03,
                i * 0.35 - 0.35,
              ),
            );
        }
      }
      if (loop) {
        const motif = [
          [67, 72, 72],
          [76, 0, 72],
          [69, 72, 77],
          [74, 0, 71],
          [72, 0, 79],
          [76, 71, 0],
          [69, 77, 72],
          [74, 71, 67],
        ];
        motif[b % 8].forEach((n, i) => {
          if (n)
            hit(
              i + (i === 1 && b % 3 === 1 ? 0.5 : 0),
              "bell",
              n,
              0.75,
              0.145,
              i * 0.22 - 0.22,
            );
        });
        if (b % 4 === 3) hit(2.5, "bell", 67, 0.4, 0.09);
        if (b % 4 < 2) piano(0.1, "pad", 2.4, 0.018);
        continue;
      }
      piano(0, "pad", b === 16 ? 3 : 2.85, 0.067 * swell);
      hit(0, "horn", bass + 12, b === 16 ? 3 : 2.45, 0.12 * swell);
      if (b === 16) {
        hit(0, "bell", 84, 2, 0.18);
        continue;
      }
    } else {
      for (let k = 0; k < 4; k++) {
        hit(k, "kick", 0, 0.45, 0.48);
        if (k % 2) hit(k, "snare", 0, 0.35, 0.31, -0.09);
        hit(k + 0.5, "hat", 0, 0.18, 0.134, 0.38);
        hit(k, "hat", 0, 0.1, 0.054, -0.36);
        hit(
          k + (k % 2 ? 0.5 : 0),
          "bass",
          bass + (k === 2 ? 7 : k === 3 ? 12 : 0),
          k % 2 ? 0.38 : 0.68,
          0.29,
        );
        piano(k + 0.5, "keys", 0.28, 0.081);
      }
      if (loop) {
        const riff = [
          [72, 76, 79, 76],
          [76, 72, 69, 72],
          [77, 81, 84, 81],
          [79, 74, 71, 74],
        ];
        riff[b % 4].forEach((n, i) =>
          hit([0, 0.75, 1.5, 2.5][i], "keys", n, 0.56, 0.235, 0.1),
        );
        hit(3.5, "pluck", chord[1] + 12, 0.36, 0.18, -0.35);
        continue;
      }
      piano(0, "pad", 3.65, b >= 8 ? 0.053 : 0.031);
      if (b === 15) {
        piano(4, "pad", 4, 0.085);
        hit(4, "kick", 0, 0.5, 0.56);
        hit(4, "bass", 36, 3, 0.35);
        hit(4, "horn", 72, 4, 0.24);
        hit(4, "bell", 84, 3, 0.17);
      }
    }
    let time = 0;
    for (const token of (city ? tree[b] : [...verse, ...chorus][b]).split(
      " ",
    )) {
      const [n, d = 1] = token.split(":").map(Number);
      hit(time, "bell", n + 12, d, 0.135, 0.12);
      hit(
        time,
        "horn",
        n,
        d * 0.82,
        city ? min(0.23, 0.075 + b * 0.036) : 0.26,
        -0.09,
      );
      hit(time, "pad", n + 12, d * 0.76, city ? 0.078 : 0.045, 0.15);
      time += d;
    }
  }
  // Circular early reflections preserve tails across a loop boundary.
  const pcm = Buffer.alloc(length * 8);
  for (let c = 0; c < 2; c++) {
    const channel = mix[c];
    const taps = Array.from({ length: 22 }, (_, k) =>
      round(rate * (0.024 + k * 0.023 + random() * 0.017)),
    );
    for (let j = 0; j < length; j++) {
      let v = channel[j];
      for (let k = 0; k < taps.length; k++) {
        let x = j - taps[k];
        if (x < 0) {
          if (!loop) continue;
          x += length;
        }
        v += channel[x] * (k % 2 ? -0.09 : 0.105) * (1 - k / 23);
      }
      pcm.writeFloatLE(Math.tanh(v * 0.86), (j * 2 + c) * 4);
    }
  }
  return pcm;
}

function ff(args, input) {
  const result = spawnSync("ffmpeg", ["-hide_banner", "-nostats", ...args], {
    input,
    maxBuffer: 32 * 1024 * 1024,
  });
  if (result.status !== 0)
    throw Error(result.stderr?.toString() || result.error);
  return result.stderr.toString();
}
const raw = ["-f", "f32le", "-ar", String(rate), "-ac", "2", "-i", "pipe:0"];
function measure(args, input) {
  const log = ff(
    [...args, "-af", "ebur128=peak=true:framelog=verbose", "-f", "null", "-"],
    input,
  );
  return [
    +log.match(/I:\s+([-\d.]+) LUFS/)[1],
    +log.match(/Peak:\s+([-\d.]+) dBFS/)[1],
  ];
}
for (const season of ["christmas", "new-year"]) {
  const dir = "public/music/" + season + "/";
  mkdirSync(dir, { recursive: true });
  const notes = [
    "# Holiday music generation record",
    "",
    "[Score and synthesizer](../../../scripts/holiday-music.mjs) · Node.js and FFmpeg · stereo 48 kHz 24-bit FLAC",
    "",
    "All instruments and percussion are synthesized directly from oscillators and seeded noise for LetterLove. No third-party recordings, samples, paid music services or sound libraries were used. The traditional public-domain melody of " +
      (season === "christmas" ? "O Christmas Tree" : "Auld Lang Syne") +
      " is arranged here from scratch. No third-party recording licence or attribution is involved. These renders were not submitted to Content ID. External matches have not been tested.",
    "",
    "All tracks use C major. The hashes identify the exact audio files from this render.",
    "",
    "| File | BPM | Meter | Bar (s) | Duration (s) | LUFS | dBTP | SHA-256 |",
    "|---|---|---|---|---|---|---|---|",
  ];
  for (const job of jobs.filter(
    (j) => (j[2] === 3) === (season === "christmas"),
  )) {
    const [name, bpm, meter, , tail] = job;
    const file = dir + name + ".flac";
    if (existsSync(file) && !process.argv.includes("--replace"))
      throw Error("Already exists " + file);
    const pcm = render(job);
    // Remove only the local DC offset around the loop seam, preserving the attack.
    if (!tail)
      for (let c = 0; c < 2; c++) {
        const offset = pcm.readFloatLE(c * 4);
        for (let i = -350; i <= 350; i++) {
          const p = (pcm.length + 8 * i + c * 4) % pcm.length;
          pcm.writeFloatLE(
            pcm.readFloatLE(p) -
              offset * 0.5 * (1 + Math.cos((Math.PI * i) / 350)),
            p,
          );
        }
      }
    const [level, peak] = measure(raw, pcm);
    const gain = Math.min(-16 - level, -1.3 - peak);
    ff(
      [
        "-y",
        ...raw,
        "-af",
        "volume=" + gain + "dB",
        "-sample_fmt",
        "s32",
        "-bits_per_raw_sample",
        "24",
        file,
      ],
      pcm,
    );
    const values = measure(["-i", file]);
    const row = [
      name + ".flac",
      bpm,
      meter + "/4",
      (meter * 60) / bpm,
      pcm.length / 8 / rate,
      ...values,
      createHash("sha256").update(readFileSync(file)).digest("hex"),
    ];
    console.log(row.slice(0, 7));
    notes.push("| " + row.join(" | ") + " |");
  }
  writeFileSync(dir + "LICENCES.md", notes.join("\n") + "\n");
}
