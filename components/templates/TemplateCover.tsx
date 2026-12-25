import Image from "next/image";
import type { CSSProperties } from "react";
import { coverArt } from "@/lib/gallery";
import type { SceneId } from "@/lib/scenes";
import type { Template } from "@/lib/types";
import { cn } from "@/lib/utils";
import styles from "./TemplateCover.module.css";

export interface TemplateCoverProps {
  template: Pick<Template, "id" | "emoji" | "colors" | "previewText">;
  /** Show one particular opening instead of the template's first, or "" for the envelope. */
  scene?: SceneId | "";
  /** `sizes` for next/image. */
  sizes: string;
  /** Load straight away: only for a cover in the first screen. */
  priority?: boolean;
  /** Size and shape come from here, e.g. "aspect-[4/3] rounded-2xl". */
  className?: string;
}

/**
 * A template's cover: its painted opening, or an open envelope with the first
 * line of the letter showing. Decorative, so name the template next to it.
 *
 * Inside a `.group`, hovering lifts the letter out a little further.
 */
export default function TemplateCover({ template, scene, sizes, priority, className }: TemplateCoverProps) {
  const art = coverArt(template.id, scene);

  if (art) {
    return (
      <div aria-hidden className={cn("relative overflow-hidden bg-[#2b2748]", className)}>
        <Image src={art.src} alt="" fill sizes={sizes} preload={priority}
          className="object-cover" style={{ objectPosition: art.position }} />
      </div>
    );
  }

  return (
    <div aria-hidden className={cn("relative overflow-hidden", styles.ground, className)}
      style={{ "--c1": template.colors.primary, "--c2": template.colors.secondary, "--c3": template.colors.accent } as CSSProperties}>
      <div className={styles.flap} />
      <div className={styles.letter}>
        <p>{template.previewText}</p>
      </div>
      <div className={styles.pocket} />
      <span className={styles.stamp}>{template.emoji}</span>
    </div>
  );
}
