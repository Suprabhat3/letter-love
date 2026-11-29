// "Make a wish and blow": the microphone as a breath sensor, with a
// press-and-hold fallback that feels the same.
//
// Nothing is recorded or sent anywhere. The mic feeds an AnalyserNode and
// nothing else; we read how loud it is, and the stream is stopped the moment
// the scene no longer needs it.
//
// How a blow is recognised: blowing on a phone's mic is the loudest thing it
// ever hears — wind noise straight onto the capsule, 25–45 dB over a quiet
// room, almost all of it low-frequency rumble. So we measure loudness in dB
// *relative to the room* (every phone's mic gain differs, so absolute levels
// mean nothing), and give low-heavy, noisy sound a bonus over voices.
// Talking loudly at the phone will also lean the flames — which is fine.

export type MicState = "off" | "asking" | "listening" | "denied" | "unavailable";

export interface Breath {
  /** 0–1, smoothed: the mic or the hold, whichever is stronger. */
  readonly level: number;
  /** 0–1, smoothed: the mic alone (0 when not listening). */
  readonly micLevel: number;
  readonly mic: MicState;
  /** Ask for the mic. Resolves true when listening. Call from a gesture (tap). */
  listen(): Promise<boolean>;
  /** The fallback: hold anywhere to blow, harder the longer it is held. */
  press(down: boolean): void;
  update(dt: number): void;
  /** Stop the mic (the indicator goes away) but keep the hold fallback. */
  stop(): void;
}

/** dB over the room's floor where a breath starts to count, and where it is full. */
const START_DB = 9;
const FULL_DB = 30;

export function createBreath(): Breath {
  let level = 0;
  let micLevel = 0;
  let mic: MicState = "off";
  let stream: MediaStream | null = null;
  let ctx: AudioContext | null = null;
  let analyser: AnalyserNode | null = null;
  let source: MediaStreamAudioSourceNode | null = null;
  let spectrum: Float32Array<ArrayBuffer> | null = null;
  let wave: Float32Array<ArrayBuffer> | null = null;
  let floorDb = 0;
  let listenedFor = 0;
  let held = false;
  let heldFor = 0;
  let cancelled = false;

  const stop = () => {
    cancelled = true;
    stream?.getTracks().forEach((t) => t.stop());
    stream = null;
    try {
      source?.disconnect();
    } catch {
      /* Already gone. */
    }
    source = null;
    analyser = null;
    micLevel = 0;
    if (ctx) void ctx.close().catch(() => {});
    ctx = null;
    if (mic === "listening" || mic === "asking") mic = "off";
  };

  const listen = async () => {
    if (mic === "listening") return true;
    if (mic === "asking") return false;
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      // Also what an http:// page (not localhost) gets: the mic needs HTTPS.
      mic = "unavailable";
      return false;
    }
    cancelled = false;
    mic = "asking";
    // Our own context, made *now*, inside the tap, so it is allowed to run.
    // Sharing the music's context breaks on iOS: one created before the mic
    // was granted can hand back silence from it.
    const AC =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) {
      mic = "unavailable";
      return false;
    }
    const own = new AC();
    ctx = own;
    void own.resume().catch(() => {});
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
    } catch (err) {
      void own.close().catch(() => {});
      ctx = null;
      mic = (err as DOMException)?.name === "NotAllowedError" ? "denied" : "unavailable";
      return false;
    }
    if (cancelled || ctx !== own) {
      // The scene moved on (or ended) while the permission prompt was up.
      stream.getTracks().forEach((t) => t.stop());
      stream = null;
      return false;
    }
    if (own.state !== "running") void own.resume().catch(() => {});
    source = own.createMediaStreamSource(stream);
    analyser = own.createAnalyser();
    analyser.fftSize = 2048;
    analyser.smoothingTimeConstant = 0.2;
    // Analysers are not pulled by a destination; nothing is played back.
    source.connect(analyser);
    spectrum = new Float32Array(analyser.frequencyBinCount);
    wave = new Float32Array(analyser.fftSize);
    floorDb = 0;
    listenedFor = 0;
    mic = "listening";
    return true;
  };

  /** One reading: 0–1 of how much this sounds like a blow. */
  const readMic = (dt: number) => {
    if (!analyser || !spectrum || !wave || !ctx) return 0;
    if (ctx.state !== "running") {
      void ctx.resume().catch(() => {});
      return 0;
    }
    analyser.getFloatTimeDomainData(wave);
    let sum = 0;
    for (let i = 0; i < wave.length; i++) sum += wave[i] * wave[i];
    const rms = Math.sqrt(sum / wave.length);
    const db = 20 * Math.log10(rms + 1e-9);

    // The room's own level: follows quiet instantly, rises only ~2 dB/s, so a
    // long blow never becomes the new normal but a noisy room is learned.
    listenedFor += dt;
    if (listenedFor < 0.3 || floorDb === 0) floorDb = floorDb === 0 ? db : Math.min(floorDb, db);
    else floorDb = db < floorDb ? db : floorDb + Math.min(db - floorDb, 2 * dt);
    // A dead-silent (digitally zero) mic must not make every whisper a gale.
    const floor = Math.max(floorDb, -75);
    if (listenedFor < 0.25) return 0;

    // How much of the energy is below 1 kHz: wind on the capsule is nearly all of it.
    analyser.getFloatFrequencyData(spectrum);
    const binHz = ctx.sampleRate / analyser.fftSize;
    const split = Math.max(2, Math.floor(1000 / binHz));
    const top = Math.min(spectrum.length - 1, Math.floor(8000 / binHz));
    let low = 0;
    let all = 0;
    for (let i = 1; i <= top; i++) {
      const p = Math.pow(10, spectrum[i] / 10);
      all += p;
      if (i <= split) low += p;
    }
    const lowShare = all > 0 ? low / all : 0;

    const over = db - floor;
    const loud = Math.min(1, Math.max(0, (over - START_DB) / (FULL_DB - START_DB)));
    // Voices sit around 40–60% low; a blow is 75%+. Bonus, never a gate.
    const breathy = Math.min(1, Math.max(0, (lowShare - 0.45) / 0.35));
    return Math.min(1, loud * (0.75 + 0.45 * breathy));
  };

  return {
    get level() {
      return level;
    },
    get micLevel() {
      return micLevel;
    },
    get mic() {
      return mic;
    },
    listen,
    stop,
    press(down) {
      held = down;
      if (!down) heldFor = 0;
    },
    update(dt) {
      if (mic === "listening") {
        const raw = readMic(dt);
        // Gusts are instant; settling takes a moment, like a flame recovering.
        micLevel = raw > micLevel ? micLevel + (raw - micLevel) * Math.min(1, dt * 25) : micLevel + (raw - micLevel) * Math.min(1, dt * 5);
      } else {
        micLevel = 0;
      }
      if (held) heldFor += dt;
      // A hold swells over about a second, like a deepening breath.
      const hold = held ? Math.min(1, 0.25 + heldFor * 0.75) : 0;
      const target = Math.max(micLevel, hold);
      const k = target > level ? 14 : 3.5;
      level += (target - level) * Math.min(1, dt * k);
      if (level < 0.001) level = 0;
    },
  };
}
