// HTML-in-Canvas (WICG): typings and feature detection, for the 2D context.
//
// The API went default-on in Chrome 157 (Nov 2026):
//
//   <canvas content="drawable">           opt-in (Chromium 147–156: `layoutsubtree`)
//     <div drawable>…</div>               every element we draw needs `drawable`
//   </canvas>
//
//   ctx.drawElementImage(el, dx, dy, dw, dh)   draw the latest snapshot; it obeys
//                                              the current transform and updates
//                                              the element's hit-test geometry
//   canvas.onpaint / requestPaint()            a snapshot changed
//
// It throws before the first snapshot exists, so callers wait for one paint
// event. TypeScript's DOM lib doesn't know any of this yet, hence these types.

export interface CanvasPaintEvent extends Event {
  readonly changedElements: ReadonlyArray<Element>;
}

export interface DrawableCanvas extends HTMLCanvasElement {
  content: string;
  onpaint: ((ev: CanvasPaintEvent) => void) | null;
  requestPaint(): void;
}

export interface DrawableContext2D extends CanvasRenderingContext2D {
  drawElementImage(element: Element, dx: number, dy: number, dw?: number, dh?: number): void;
}

let cached: boolean | null = null;

/**
 * True when this browser can draw live DOM into a 2D canvas.
 *
 * It checks the API rather than the browser version, because Chromium forks
 * follow Chrome's defaults on their own schedule.
 */
export function supportsHtmlInCanvas(): boolean {
  if (cached !== null) return cached;
  if (typeof document === "undefined" || typeof CanvasRenderingContext2D === "undefined") {
    return false;
  }
  try {
    const c = document.createElement("canvas") as Partial<DrawableCanvas> & HTMLCanvasElement;
    c.setAttribute("content", "drawable");
    cached =
      c.content === "drawable" &&
      typeof c.requestPaint === "function" &&
      "drawElementImage" in CanvasRenderingContext2D.prototype;
  } catch {
    cached = false;
  }
  return cached;
}
