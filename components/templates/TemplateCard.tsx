"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Eye } from "lucide-react";
import TemplateCover from "@/components/templates/TemplateCover";
import { sceneArt } from "@/lib/gallery";
import { defaultSceneFor, scenesForTemplate, type SceneId } from "@/lib/scenes";
import type { Template } from "@/lib/types";
import { cn } from "@/lib/utils";

/**
 * The title is the link, and its ::after covers the whole card. Buttons sit
 * above it as siblings, never inside it.
 */
const stretched =
  "rounded-sm after:absolute after:inset-0 after:rounded-2xl focus-visible:outline-none! focus-visible:after:outline-2 focus-visible:after:outline-offset-4 focus-visible:after:outline-[#a41f51]";

/**
 * One letter in the gallery. Small, so many fit on a screen: nearly all of
 * them open with a painting now, and thirty large ones are a very long scroll.
 */
export default function TemplateCard({ template, onPreview, lead, className, coverClassName }: {
  template: Template;
  onPreview: (template: Template) => void;
  /** Twice as wide, for the first of an odd number. */
  lead?: boolean;
  className?: string;
  coverClassName?: string;
}) {
  const [picked, setPicked] = useState<SceneId>();
  const scenes = scenesForTemplate(template.id);
  const shown = picked ?? defaultSceneFor(template.id);
  const pickedName = scenes.find(({ id }) => id === picked)?.name;

  return (
    <li className={cn("group relative flex min-w-0 flex-col", className)}>
      <div className={cn("relative aspect-[4/3]", coverClassName)}>
        <TemplateCover
          template={template}
          scene={picked}
          sizes={lead ? "(min-width:1024px) 560px, (min-width:768px) 48vw, 94vw" : "(min-width:1024px) 270px, (min-width:768px) 23vw, 46vw"}
          className="absolute! inset-0 rounded-2xl transition-shadow duration-300 group-hover:shadow-(--ll-shadow-md)"
        />
        {/* A shortcut for a mouse: point at a cover to try its other openings.
            Everyone gets the same choice in the editor, so these stay out of
            the way of touch, and of the Tab key on a page with thirty cards. */}
        {scenes.length > 1 && (
          <div role="group" aria-label={`Openings for ${template.name}`}
            className="invisible absolute inset-x-2.5 bottom-2.5 z-10 hidden flex-wrap gap-1.5 opacity-0 transition-[opacity,visibility] duration-200 group-hover:visible group-hover:opacity-100 pointer-fine:flex">
            {scenes.map(({ id, name }) => {
              const art = sceneArt(id, template.id);
              return (
                <button
                  key={id}
                  type="button"
                  tabIndex={-1}
                  title={name}
                  aria-label={name}
                  aria-pressed={shown === id}
                  onClick={() => setPicked(id)}
                  className="relative size-10 cursor-pointer overflow-hidden rounded-lg border-2 border-white/70 opacity-85 transition-[opacity,border-color] duration-200 hover:opacity-100 aria-pressed:border-white aria-pressed:opacity-100 aria-pressed:outline-2 aria-pressed:outline-[#be245a]"
                >
                  <Image src={art.src} alt="" fill sizes="40px" className="object-cover" style={{ objectPosition: art.position }} />
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div className="mt-2 flex items-start justify-between">
        <div className="min-w-0 pt-1">
          <h3 className={lead
            ? "font-valty text-2xl leading-tight text-(--ll-ink-900) sm:text-[1.75rem]"
            : "font-sans! text-[15px] leading-snug font-semibold text-(--ll-ink-900) sm:text-base"}>
            <Link href={`/templates/${template.id}${picked ? `?scene=${picked}` : ""}`} className={stretched}>
              {template.name}
            </Link>
          </h3>
          <p title={template.description}
            className={cn("mt-0.5 text-[#6b6065]", lead ? "text-[15px] leading-relaxed text-pretty" : "line-clamp-2 text-[13px] leading-snug sm:text-sm")}>
            {pickedName ? `Opens with ${pickedName}` : template.description}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onPreview(template)}
          aria-label={`Preview ${template.name}`}
          title="Preview"
          className="relative z-10 -mr-2 grid size-11 shrink-0 cursor-pointer place-items-center rounded-full text-[#6b6065] transition-colors duration-200 hover:bg-white hover:text-[#a41f51]"
        >
          <Eye size={18} aria-hidden />
        </button>
      </div>
    </li>
  );
}
