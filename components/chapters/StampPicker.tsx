"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useReducedMotion } from "motion/react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { SCENES, type SceneFamily, type SceneId } from "@/lib/scenes";
import { lookOf } from "@/components/card/scenes/families";

export const FAMILY_ORDER: SceneFamily[] = ["love", "confession", "birthday", "christmas", "new-year", "diwali"];
export const FAMILY_LABEL: Record<SceneFamily, string> = { love: "Love", confession: "Confession", birthday: "Birthday", christmas: "Christmas", "new-year": "New Year", diwali: "Diwali" };
/** Poster for the bright (daylight) scenes; the night ones use their family's backdrop. */
export const DAYLIGHT_POSTER = "linear-gradient(180deg, #fde7ef 0%, #f9cddb 100%)";

export const posterFor = (id: SceneId) => {
  if (id === "between-us") return "url(/openings/bridge-sky.webp) center / cover";
  if (id === "midnight" || id === "first-light") return `url(/og/${id}.jpg) center / cover`;
  const s = SCENES.find((x) => x.id === id)!;
  return s.daylight ? DAYLIGHT_POSTER : (lookOf(s.id).poster ?? lookOf(s.id).backdrop);
};

/** A slight, fixed tilt per stamp, so the row looks laid down by hand. */
const TILTS = [-2, 1.5, -1, 2.2, -1.6, 1];

type Filter = SceneFamily | "all";

/**
 * Chapter 3's picker: every opening as a postage stamp, in a row that
 * scrolls when there are more than fit, with family tabs above it. It grows
 * with the catalogue: a new scene is one more stamp, a new family one more
 * tab. Both are native radio groups.
 */
export default function StampPicker({ scene, onPick }: { scene: SceneId; onPick: (id: SceneId) => void }) {
  const reduce = useReducedMotion() ?? false;
  const rowRef = useRef<HTMLDivElement>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [more, setMore] = useState({ start: false, end: false });

  const shown = filter === "all" ? SCENES : SCENES.filter((s) => s.family === filter);

  // Which edges have more stamps beyond them: drives the arrows, and the
  // edge fades in browsers without scroll-driven animations.
  useEffect(() => {
    const el = rowRef.current;
    if (!el) return;
    const update = () => {
      const max = el.scrollWidth - el.clientWidth;
      setMore({ start: el.scrollLeft > 2, end: el.scrollLeft < max - 2 });
    };
    update();
    el.addEventListener("scroll", update, { passive: true });
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => {
      el.removeEventListener("scroll", update);
      ro.disconnect();
    };
  }, [filter]);

  const pickFilter = (f: Filter) => {
    setFilter(f);
    rowRef.current?.scrollTo({ left: 0 });
    // keep the window showing something from the chosen family
    const current = SCENES.find((s) => s.id === scene)!;
    if (f !== "all" && current.family !== f) onPick(SCENES.find((s) => s.family === f)!.id);
  };

  const page = (dir: -1 | 1) => {
    const el = rowRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * el.clientWidth * 0.8, behavior: reduce ? "auto" : "smooth" });
  };

  return (
    <div className="mx-auto max-w-[1000px] min-w-0">
      <fieldset className="flex justify-center">
        <legend className="sr-only">Show openings for</legend>
        <div className="ll-seg">
          {(["all", ...FAMILY_ORDER] as Filter[]).map((f) => (
            <label key={f}>
              <input
                type="radio"
                name="ll-scene-family"
                value={f}
                checked={filter === f}
                onChange={() => pickFilter(f)}
                className="sr-only"
              />
              {f === "all" ? "All" : FAMILY_LABEL[f]}
              <small aria-hidden>{f === "all" ? SCENES.length : SCENES.filter((s) => s.family === f).length}</small>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="ll-stamps-wrap relative mt-3 min-w-0">
        <legend className="sr-only">Choose an opening</legend>
        <div
          ref={rowRef}
          className={`ll-stamps ${more.start ? "ll-more-start" : ""} ${more.end ? "ll-more-end" : ""}`}
        >
          {shown.map((s, i) => (
            <label
              key={s.id}
              className="ll-stamp"
              style={{ "--ll-tilt": `${TILTS[i % TILTS.length]}deg` } as CSSProperties}
            >
              <input
                type="radio"
                name="ll-scene"
                value={s.id}
                checked={scene === s.id}
                onChange={() => onPick(s.id)}
                className="sr-only"
              />
              <span className="ll-stamp-face">
                <span className="ll-stamp-pic" style={{ background: posterFor(s.id) }}>
                  <span className={`ll-stamp-tag ${s.daylight ? "text-[#9b2450]" : "text-white/75"}`}>
                    {FAMILY_LABEL[s.family]}
                  </span>
                  <span aria-hidden className="text-[34px] leading-none">
                    {s.emoji}
                  </span>
                </span>
                <span className="ll-stamp-name">{s.name}</span>
              </span>
            </label>
          ))}
        </div>
        {/* mouse users get arrows; touch users swipe */}
        <button
          type="button"
          onClick={() => page(-1)}
          aria-label="Earlier openings"
          className="ll-stamps-arrow left-0"
          data-show={more.start || undefined}
        >
          <ChevronLeft className="w-5 h-5" aria-hidden />
        </button>
        <button
          type="button"
          onClick={() => page(1)}
          aria-label="More openings"
          className="ll-stamps-arrow right-0"
          data-show={more.end || undefined}
        >
          <ChevronRight className="w-5 h-5" aria-hidden />
        </button>
      </fieldset>
    </div>
  );
}
