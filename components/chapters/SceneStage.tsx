"use client";

import type { SceneId } from "@/lib/scenes";
import { useScene, type SceneIO } from "@/components/card/scenes/engine";
import { FACTORIES } from "@/components/card/scenes/factories";

/**
 * One opening scene on a canvas that fills its parent. Loaded on demand
 * (next/dynamic) by chapter 3, so the scene code only downloads once the
 * chapter is near the screen. Mounted once per scene; key it to restart.
 */
export default function SceneStage({ scene, io, label }: { scene: SceneId; io: SceneIO; label: string }) {
  const { ref, onKeyDown } = useScene(FACTORIES[scene], io);
  return (
    <canvas
      ref={ref}
      tabIndex={0}
      aria-label={label}
      onKeyDown={onKeyDown}
      // pan-y, not none: a framed scene in a scrolling page must still let a
      // vertical swipe scroll. Every scene can be played with taps.
      className="absolute inset-0 h-full w-full touch-pan-y select-none outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--ll-rose-500)]"
    />
  );
}
