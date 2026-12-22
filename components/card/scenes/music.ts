// Recorded music for the scenes that have it (birthday, Christmas, the rooftop). Everything
// else in the scenes is synthesised in sound.ts; these are real tracks, made
// for LetterLove (see LICENCES.md in each folder of public/music).
//
// Each scene has a `-bed` that loops while the recipient plays and a `-reveal`
// that starts on the payoff. Loop points are in seconds of the master; the
// decoder's own padding is measured and skipped at load (see Sound.playMusic),
// so compressed files still loop on the beat.

export interface Track {
  /** Folder under /music. Birthday when absent. */
  dir?: "christmas" | "new-year";
  /** Length of the master, seconds. */
  length: number;
  /** Seamless loop region [start, end), seconds. Absent: plays once. */
  loop?: readonly [number, number];
}

export const TRACKS = {
  "wish-bed": { length: 36.923083, loop: [0, 36.923083] },
  "wish-reveal": { length: 30 },
  "surprise-bed": { length: 32, loop: [0, 32] },
  // A four-bar intro, then bars 5–28 loop for as long as the bunting takes.
  "surprise-reveal": { length: 56, loop: [8, 56] },
  "balloons-bed": { length: 37.5, loop: [0, 37.5] },
  "balloons-reveal": { length: 30 },
  "dandelion-bed": { length: 45, loop: [0, 45] },
  "dandelion-reveal": { length: 30 },
  "card-bed": { length: 70, loop: [0, 70] },
  "city-bed": { dir: "christmas", length: 37.5, loop: [0, 37.5] },
  "city-rise": { dir: "christmas", length: 34.375 },
  "roof-party-bed": { dir: "new-year", length: 16, loop: [0, 16] },
  "roof-frozen-bed": { dir: "new-year", length: 32, loop: [0, 32] },
  "roof-midnight": { dir: "new-year", length: 36 },
} as const satisfies Record<string, Track>;

export type TrackName = keyof typeof TRACKS;

const trackUrl = (name: TrackName, ext: string) =>
  `/music/${(TRACKS[name] as Track).dir ?? "birthday"}/${name}.${ext}`;

let format: "webm" | "m4a" | null = null;

/** Opus where it decodes, AAC everywhere else (older Safari). */
function preferred(): "webm" | "m4a" {
  if (format) return format;
  try {
    const a = document.createElement("audio");
    format = a.canPlayType('audio/webm; codecs="opus"') ? "webm" : "m4a";
  } catch {
    format = "m4a";
  }
  return format;
}

const bytes = new Map<string, Promise<ArrayBuffer | null>>();

function fetchBytes(url: string) {
  let p = bytes.get(url);
  if (!p) {
    p = fetch(url)
      .then((r) => (r.ok ? r.arrayBuffer() : null))
      .catch(() => null);
    bytes.set(url, p);
  }
  return p;
}

/** Start downloading before the AudioContext exists; decoding waits for it. */
export function prefetchTracks(names: readonly TrackName[]) {
  if (typeof window === "undefined") return;
  for (const name of names) void fetchBytes(trackUrl(name, preferred()));
}

/** Decoded buffer plus how much silence the decoder put in front of it. */
export async function decodeTrack(
  ctx: BaseAudioContext,
  name: TrackName,
): Promise<{ buffer: AudioBuffer; offset: number } | null> {
  const order: ("webm" | "m4a")[] = preferred() === "webm" ? ["webm", "m4a"] : ["m4a"];
  for (const ext of order) {
    const data = await fetchBytes(trackUrl(name, ext));
    if (!data) continue;
    try {
      // decodeAudioData detaches its input; keep the cached copy reusable.
      const buffer = await ctx.decodeAudioData(data.slice(0));
      return { buffer, offset: leadingPad(buffer) };
    } catch {
      // Claimed support but could not decode (old Safari and WebM): try AAC.
    }
  }
  return null;
}

/**
 * Every master starts on its first sample, so whatever silence comes before
 * the first audible sample was added by the encoder (AAC priming, mostly).
 */
function leadingPad(buffer: AudioBuffer) {
  const data = buffer.getChannelData(0);
  const limit = Math.min(data.length, Math.round(buffer.sampleRate * 0.2));
  for (let i = 0; i < limit; i++) {
    if (Math.abs(data[i]) > 0.001) return i / buffer.sampleRate;
  }
  return 0;
}
