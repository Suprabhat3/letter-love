// The front camera, used as the mirror's witness: three stills while the
// recipient reads the line, and nothing else.
//
// Nothing is uploaded. The frames are canvases in this tab's memory; they leave
// the phone only if the person shares or saves the finished picture themselves.
// The stream is stopped the moment the last still is taken.
//
// No flip is needed. The front camera faces the mirror too, and the mirror has
// already turned the backwards writing around, so a raw frame reads correctly.

export const SHOTS = 3;

const SIZE = 900;

export interface MirrorCamera {
  /** Ask for the camera. Call from a tap. Resolves false if there won't be photos. */
  start(): Promise<boolean>;
  shoot(): void;
  stop(): void;
  readonly shots: readonly HTMLCanvasElement[];
}

export function cameraSupported(): boolean {
  // Missing on http:// pages, and in many apps' built-in browsers.
  return typeof navigator !== "undefined" && Boolean(navigator.mediaDevices?.getUserMedia);
}

export function createMirrorCamera(video: HTMLVideoElement): MirrorCamera {
  const shots: HTMLCanvasElement[] = [];
  let stream: MediaStream | null = null;
  let stopped = false;

  const stop = () => {
    stopped = true;
    stream?.getTracks().forEach((track) => track.stop());
    stream = null;
    video.srcObject = null;
  };

  return {
    shots,
    stop,
    async start() {
      if (!cameraSupported()) return false;
      try {
        const opened = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: "user", width: { ideal: 1920 }, height: { ideal: 1080 } },
        });
        // Closed while the permission prompt was still up.
        if (stopped) {
          opened.getTracks().forEach((track) => track.stop());
          return false;
        }
        stream = opened;
        video.srcObject = opened;
        await video.play();
        return true;
      } catch {
        // Said no, no camera, or another app has it. The letter goes on without.
        stop();
        return false;
      }
    },
    shoot() {
      const { videoWidth: w, videoHeight: h } = video;
      if (!stream || !w || !h || shots.length >= SHOTS) return;
      const side = Math.min(w, h);
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = SIZE;
      // The camera sees its own reflection dead centre. Keeping that point low
      // in the square leaves room above it for the face, and the phone stays in.
      const top = Math.min(Math.max(h / 2 - side * 0.64, 0), h - side);
      canvas.getContext("2d")?.drawImage(video, (w - side) / 2, top, side, side, 0, 0, SIZE, SIZE);
      shots.push(canvas);
    },
  };
}
