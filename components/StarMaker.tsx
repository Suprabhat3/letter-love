"use client";

import { useRef, useState, type PointerEvent } from "react";
import { addPoint, bigEnough, canAddStroke, readStar, STAR_BOX, type Stroke } from "@/lib/star";

interface Props {
  value?: string;
  change: (value: string) => void;
}

const points = (s: Stroke) => s.reduce((out, n, i) => out + (i ? (i % 2 ? "," : " ") : "") + n, "");

/** Where the sender draws the star that rides on the rickshaw and tops the tree. */
export default function StarMaker({ value, change }: Props) {
  const [strokes, setStrokes] = useState<Stroke[]>(() => readStar(value) ?? []);
  const live = useRef(strokes);
  const pointer = useRef<number | null>(null);
  const [drawing, setDrawing] = useState(false);

  const at = (e: PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    return [((e.clientX - box.left) / box.width) * STAR_BOX, ((e.clientY - box.top) / box.height) * STAR_BOX] as const;
  };
  const show = (next: Stroke[]) => {
    live.current = next;
    setStrokes(next);
  };
  const lift = () => {
    if (pointer.current === null) return;
    pointer.current = null;
    setDrawing(false);
    // A tap leaves a single dot; drop it.
    const kept = live.current.filter((s) => s.length >= 4);
    show(kept);
    change(bigEnough(kept) ? JSON.stringify(kept) : "");
  };
  const small = strokes.length > 0 && !drawing && !bigEnough(strokes);

  return (
    <div className="mt-4 rounded-2xl bg-[#12153f] p-4 text-indigo-50">
      <p className="font-medium">Draw their star</p>
      <p className="mt-1 text-sm text-indigo-100/80" aria-live="polite">
        {small ? "A little bigger, so they can see it from far away."
          : strokes.length ? "This rides on the rickshaw and ends up on top of the tree."
          : "Use your finger. Wobbly is good, they’ll know it’s yours. If you skip this, they get a ready-made one."}
      </p>
      <svg viewBox={`0 0 ${STAR_BOX} ${STAR_BOX}`} role="img" aria-label="Drawing area for the star"
        className="mx-auto mt-3 block aspect-square w-full max-w-72 cursor-crosshair touch-none select-none rounded-xl bg-[#0a0c2a]"
        onPointerDown={(e) => {
          if (!e.isPrimary || !canAddStroke(live.current)) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          pointer.current = e.pointerId;
          setDrawing(true);
          const [x, y] = at(e);
          show([...live.current, [Math.round(x), Math.round(y)]]);
        }}
        onPointerMove={(e) => {
          if (pointer.current === e.pointerId) show(addPoint(live.current, ...at(e)));
        }}
        onPointerUp={lift}
        onPointerCancel={lift}>
        {!strokes.length && (
          <path d="M262 860 496 118 752 846 118 398 884 388Z" fill="none" stroke="#cfd4ff" strokeOpacity=".3"
            strokeWidth="8" strokeDasharray="4 26" strokeLinecap="round" />
        )}
        {strokes.map((s, i) => (
          <g key={i} strokeLinecap="round" strokeLinejoin="round">
            <polyline points={points(s)} fill="#ffb64838" stroke="#ff9a3c" strokeOpacity=".45" strokeWidth="44" />
            <polyline points={points(s)} fill="none" stroke="#fff0bd" strokeWidth="18" />
          </g>
        ))}
      </svg>
      {strokes.length > 0 && (
        <button type="button" className="mt-2 py-2 text-sm underline underline-offset-4"
          onClick={() => { show([]); change(""); }}>
          Draw it again
        </button>
      )}
    </div>
  );
}
