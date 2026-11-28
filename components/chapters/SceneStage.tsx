"use client";

import Stationery from "@/components/card/scenes/Stationery";
import { isStationery, type SceneId } from "@/lib/scenes";
import { useScene, type SceneIO } from "@/components/card/scenes/engine";
import { FACTORIES } from "@/components/card/scenes/factories";

/**
 * One opening scene on a canvas that fills its parent. Loaded on demand
 * (next/dynamic) by chapter 3, so the scene code only downloads once the
 * chapter is near the screen. Mounted once per scene; key it to restart.
 */
export default function SceneStage({ scene, io, label }: { scene: SceneId; io: SceneIO; label: string }) {
  if (isStationery(scene)) {
    return <div className="absolute inset-0 overflow-auto [--scene-height:100cqh] [container-type:size]">
      <Stationery scene={scene} to={io.to} from={io.from}
        message="I still think about that afternoon we spent by the window."
        onRead={io.finale} />
    </div>;
  }
  return <CanvasStage scene={scene} io={io} label={label} />;
}

function CanvasStage({ scene, io, label }: { scene: keyof typeof FACTORIES; io: SceneIO; label: string }) {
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
