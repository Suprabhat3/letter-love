import type { SceneIO, Stage } from "./engine";
import {
  supportsHtmlInCanvas,
  type DrawableCanvas,
  type DrawableContext2D,
} from "@/lib/html-in-canvas";

export function painting(name: string) {
  const image = new Image();
  image.src = `/openings/${name}.webp`;
  return image;
}

/** Overscan leaves room for the camera to travel on either screen orientation. */
export function backdrop(
  stage: Stage,
  image: HTMLImageElement,
  pan: number,
  tilt: number,
  base: string,
) {
  const { ctx, w, h } = stage;
  if (!image.naturalWidth) {
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, w, h);
    return;
  }
  const scale = Math.max(w / image.width, h / image.height) * 1.18;
  const width = image.width * scale;
  const height = image.height * scale;
  ctx.drawImage(image, (w - width) * pan, (h - height) * tilt, width, height);
}

export function sprite(
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement,
  width: number,
) {
  if (!image.naturalWidth) return;
  const height = (width * image.height) / image.width;
  ctx.drawImage(image, -width / 2, -height / 2, width, height);
}

/** Snapshot once per paint. The same texture travels with the note and its reflection. */
export function addressedPaper(stage: Stage, io: SceneIO) {
  const canvas = document.createElement("canvas") as DrawableCanvas;
  const address = io.to.trim() ? `For ${io.to.trim()}` : "For you";
  const label = document.createElement("div");
  const texture = document.createElement("canvas");
  texture.width = 560;
  texture.height = 144;
  const ink = texture.getContext("2d")!;
  ink.textAlign = "center";
  ink.textBaseline = "middle";
  ink.fillStyle = "#493c39";
  ink.font = "42px lucy, Georgia, serif";
  ink.fillText(address, 280, 72, 510);
  if (supportsHtmlInCanvas()) {
    canvas.width = 560;
    canvas.height = 144;
    canvas.setAttribute("content", "drawable");
    canvas.setAttribute("aria-hidden", "true");
    canvas.style.cssText =
      "position:absolute;left:0;top:0;width:1px;height:1px;pointer-events:none;opacity:0";
    stage.canvas.after(canvas);
    label.setAttribute("drawable", "");
    label.setAttribute("aria-hidden", "true");
    label.style.cssText =
      "width:560px;height:144px;display:grid;place-items:center;text-align:center;color:#493c39;font:40px/1.1 lucy,Georgia,serif;overflow-wrap:anywhere;overflow:hidden";
    label.textContent = address;
    canvas.appendChild(label);
    const ctx = canvas.getContext("2d") as DrawableContext2D;
    let hasSnapshot = false;
    canvas.onpaint = (event) => {
      if (hasSnapshot && !event.changedElements?.includes(label)) return;
      // An early paint can arrive before the element has a snapshot.
      try {
        ctx.clearRect(0, 0, 560, 144);
        ctx.drawElementImage(label, 0, 0, 560, 144);
        ink.clearRect(0, 0, 560, 144);
        ink.drawImage(canvas, 0, 0);
        hasSnapshot = true;
      } catch {
        /* Keep the readable 2D address. */
      }
    };
    canvas.requestPaint();
  }
  return {
    draw(ctx: CanvasRenderingContext2D, width: number) {
      const height = width * 0.62;
      ctx.save();
      ctx.shadowColor = "#30252166";
      ctx.shadowBlur = width * 0.045;
      ctx.shadowOffsetY = width * 0.02;
      const stock = ctx.createLinearGradient(0, -height / 2, 0, height / 2);
      stock.addColorStop(0, "#fffae6");
      stock.addColorStop(0.51, "#f3e5cf");
      stock.addColorStop(0.515, "#e3d2b7");
      stock.addColorStop(1, "#ffefd7");
      ctx.fillStyle = stock;
      ctx.fillRect(-width / 2, -height / 2, width, height);
      ctx.shadowColor = "transparent";
      ctx.fillStyle = "#bc737a";
      ctx.beginPath();
      ctx.moveTo(width * 0.5, height * 0.5);
      ctx.lineTo(width * 0.29, height * 0.5);
      ctx.lineTo(width * 0.5, height * 0.18);
      ctx.fill();
      ctx.drawImage(
        texture,
        -width * 0.46,
        -height * 0.32,
        width * 0.92,
        width * 0.24,
      );
      ctx.restore();
    },
    destroy() {
      if (label.parentElement === canvas) {
        canvas.onpaint = null;
        canvas.remove();
      }
    },
  };
}
