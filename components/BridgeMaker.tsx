"use client";

import { useRef, useState, type PointerEvent } from "react";
import { appendPoint, coatIndex, coats, example, readPath, type Point } from "@/lib/bridge";

interface Props {
  data: Record<string, string>;
  change: (key: string, value: string) => void;
}

export default function BridgeMaker({ data, change }: Props) {
  const saved = readPath(data.bridgePath);
  const [stroke, setStroke] = useState<Point[]>([]);
  const pointer = useRef<number | null>(null);
  const start = useRef(0);
  const path = saved ?? stroke;
  const coat = coatIndex(data.bridgeCoat);

  function draw(e: PointerEvent<SVGSVGElement>) {
    if (pointer.current !== e.pointerId || saved) return;
    const box = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - box.left) / box.width * 360 - 74) / 244;
    const y = ((e.clientY - box.top) / box.height * 200 - 104) / 164;
    const next: Point[] = stroke.length ? [...stroke] : [[0, 0, 0]];
    if (appendPoint(next, x * 1000, y * 1000, performance.now() - start.current)) {
      pointer.current = null;
      change("bridgePath", JSON.stringify(next));
    }
    setStroke(next);
  }

  return (
    <div className="mt-4 overflow-hidden rounded-2xl bg-[#101637] text-amber-50">
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 pt-4">
        <span className="text-sm">Your coat · {coats[coat].name}</span>
        <div className="flex gap-1">
          {coats.map(({ name, color }, i) => (
            <button key={name} type="button" aria-label={name + " coat"} aria-pressed={i === coat}
              onClick={() => change("bridgeCoat", String(i))}
              className="grid size-10 place-items-center rounded-full aria-pressed:ring-2">
              <span className="size-7 rounded-full" style={{ background: color }} />
            </button>
          ))}
        </div>
      </div>
      <p className="px-4 pt-3 text-sm" aria-live="polite">
        {saved ? "Your half is ready. They'll see your pen strokes play back." :
          stroke.length ? "Continue from the glowing dot to the star." :
          "Draw from your island to the star. They'll draw the rest."}
      </p>
      <svg viewBox="0 0 360 200" className="mt-3 w-full touch-none select-none bg-cover"
        style={{ backgroundImage: "url(/openings/bridge-sky.webp)" }}
        aria-label="Draw your bridge here, or use the ready-made path below."
        onPointerDown={e => {
          if (saved || !e.isPrimary) return;
          const box = e.currentTarget.getBoundingClientRect();
          const [x, y] = stroke.at(-1) ?? [0, 0];
          const dx = (e.clientX - box.left) / box.width * 360 - 74 - x * .244;
          const dy = (e.clientY - box.top) / box.height * 200 - 104 - y * .164;
          if (Math.hypot(dx, dy) > 48) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          pointer.current = e.pointerId;
          start.current = performance.now() - (stroke.at(-1)?.[2] ?? 0);
          setStroke(stroke.length ? stroke : [[0, 0, 0]]);
        }}
        onPointerMove={draw}
        onPointerUp={e => { draw(e); pointer.current = null; }}
        onPointerCancel={() => { pointer.current = null; }}>
        <image href="/openings/bridge-island.webp" x="-36" y="47" width="122" height="122" />
        <path d="M53 103l4-15h8l4 15Z" fill={coats[coat].color} />
        <circle cx="61" cy="84" r="7" fill="#ffcca4" />
        <path d="M53 84q5-18 16-2l-2 4-5-5-9 6Z" fill="#382337" />
        <path d="M74 104H318" stroke="#ffe8af" strokeDasharray="2 6" opacity=".5" />
        <polyline points={path.map(([x,y]) => [74+x*.244,104+y*.164].join(",")).join(" ")}
          fill="none" stroke="#ffdf85" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="74" cy="104" r="5" fill="#ffe59b" />
        {!saved && stroke.length > 0 && (
          <circle cx={74 + stroke.at(-1)![0] * .244} cy={104 + stroke.at(-1)![1] * .164}
            r="6" fill="#fff8d3" stroke="#ffa544" strokeWidth="3" />
        )}
        <circle cx="318" cy="104" r="18" fill="#ffcf5040" stroke="#ffe59b" />
        <path d="M318 89l4 11 11 4-11 4-4 11-4-11-11-4 11-4Z" fill="#fff2b7" />
      </svg>
      <div className="flex justify-between gap-2 px-4 py-2 text-sm">
        <button type="button" className="py-3 underline" onClick={() => {
          setStroke([]);
          change("bridgePath", "");
        }}>Start over</button>
        {!saved && <button type="button" className="py-3 underline"
          onClick={() => change("bridgePath", JSON.stringify(example))}>Use a ready-made path</button>}
      </div>
    </div>
  );
}
