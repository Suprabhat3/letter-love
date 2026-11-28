"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useReducedMotion } from "motion/react";
import { supportsHtmlInCanvas, type DrawableCanvas, type DrawableContext2D } from "@/lib/html-in-canvas";
import type { StationeryId } from "@/lib/scenes";
import styles from "./Stationery.module.css";

export type StationeryProps = {
  scene: StationeryId;
  to: string;
  from: string;
  message: string;
  extra?: string;
  petName?: string;
  bodyFont?: string;
  onRead?: () => void;
  children?: ReactNode;
  showLetter?: boolean;
};

/** Keep the HTML visible until the browser supplies its first usable snapshot. */
function PaperPrint({ children }: { children: ReactNode }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sourceRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!supportsHtmlInCanvas()) return;
    const canvas = canvasRef.current as DrawableCanvas;
    const source = sourceRef.current!;
    const context = canvas.getContext("2d") as DrawableContext2D | null;
    if (!context) return;
    function paint() {
      const width = source.offsetWidth;
      const height = source.offsetHeight;
      if (!width || !height) return;
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.round(width * ratio);
      const h = Math.round(height * ratio);
      if (canvas.width !== w) canvas.width = w;
      if (canvas.height !== h) canvas.height = h;
      try {
        context!.clearRect(0, 0, w, h);
        context!.drawElementImage(source, 0, 0, w, h);
        canvas.dataset.ready = "true";
      } catch {
        delete canvas.dataset.ready;
      }
    }
    canvas.onpaint = paint;
    const observer = new ResizeObserver(() => canvas.requestPaint());
    observer.observe(canvas.parentElement!);
    canvas.requestPaint();
    return () => { observer.disconnect(); canvas.onpaint = null; };
  }, []);
  return (
    <div className={styles.print}>
      <canvas ref={canvasRef} content="drawable" aria-hidden="true">
        <div ref={sourceRef} {...{ drawable: "" }} className={styles.source}>{children}</div>
      </canvas>
      <div>{children}</div>
    </div>
  );
}

export default function Stationery({ scene, to, from, message, extra, petName, bodyFont = "font-lucy", onRead, children, showLetter }: StationeryProps) {
  const reduce = useReducedMotion();
  const [stage, setStage] = useState<"sealed" | "opening" | "read">("sealed");
  const read = showLetter || stage === "read" || Boolean(reduce);
  const notified = useRef(false);
  const openedByHand = useRef(false);
  const page = useRef<HTMLElement>(null);
  useEffect(() => {
    if (stage !== "opening") return;
    const timer = window.setTimeout(() => setStage("read"), 650);
    return () => window.clearTimeout(timer);
  }, [stage]);
  useEffect(() => {
    if (!read || notified.current) return;
    notified.current = true;
    if (openedByHand.current) page.current?.focus({ preventScroll: true });
    onRead?.();
  }, [read, onRead]);

  const address = to.trim() || "you";
  const heading = `My dear ${petName?.trim() || address},`;
  const action = "Untie the ribbon";
  const ink = (
    <div className={`${styles.ink} ${bodyFont}`}>
      <h2>{heading}</h2>
      <p>{message}</p>
      <footer>{from}</footer>
    </div>
  );

  return (
    <section className={styles.scene} data-kind={scene} data-stage={read ? "read" : stage}>
      {read ? (
        <>
          <article ref={page} tabIndex={-1} aria-label="Love letter" className={styles.sheet}>
            {ink}
            {extra?.trim() && <aside className={styles.memory}><small>A memory I keep</small>{extra}</aside>}
            {children}
          </article>
          {!reduce && !showLetter && <button type="button" className={styles.replay} onClick={() => {
            notified.current = false;
            setStage("sealed");
            page.current?.parentElement?.scrollIntoView({ block: "start" });
          }}>Replay opening</button>}
        </>
      ) : (
        <div className={styles.opening}>
          <button className={styles.gesture} type="button" aria-label={action} aria-disabled={stage === "opening"} onClick={event => {
            if (stage !== "sealed") return;
            openedByHand.current = true;
            setStage(event.detail === 0 || !supportsHtmlInCanvas() ? "read" : "opening");
          }}>
            <span className={styles.object}>
              <span className={styles.face}>
                <span className={styles.address}><PaperPrint><span className={bodyFont}>For {address}</span></PaperPrint></span>
              </span>
              <span aria-hidden="true" className={styles.bow} />
            </span>
            <span className={styles.action}>{action}<span aria-hidden="true"> ↗</span></span>
          </button>
          {stage === "opening" && <div aria-hidden="true" className={styles.turningSheet}><PaperPrint>{ink}</PaperPrint></div>}
        </div>
      )}
    </section>
  );
}
