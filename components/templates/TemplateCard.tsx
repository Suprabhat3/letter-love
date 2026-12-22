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

interface CardProps {
  template: Template;
  onPreview: (template: Template) => void;
  className?: string;
}

/**
 * Both cards share one structure: the title is the link, and its ::after
 * covers the whole card. Buttons sit above it as siblings, never inside it.
 */
const stretched =
  "rounded-sm after:absolute after:inset-0 after:rounded-2xl focus-visible:outline-none! focus-visible:after:outline-2 focus-visible:after:outline-offset-4 focus-visible:after:outline-[#a41f51]";

/** A letter that plays an opening first: the painting leads. */
export function OpeningCard({ template, onPreview, className, wide }: CardProps & {
  /** Half a row rather than a third, so the picture is flatter. */
  wide?: boolean;
}) {
  const [picked, setPicked] = useState<SceneId>();
  const scenes = scenesForTemplate(template.id);
  const count = scenes.length;
  const shown = picked ?? defaultSceneFor(template.id);
  const pickedName = scenes.find(({ id }) => id === picked)?.name;

  return (
    <li className={cn("group relative", className)}>
      <div className="relative">
        <TemplateCover
          template={template}
          scene={picked}
          sizes={wide ? "(min-width:1024px) 560px, (min-width:640px) 50vw, 94vw" : "(min-width:1024px) 370px, (min-width:640px) 50vw, 94vw"}
          className={cn("aspect-[3/2] rounded-2xl transition-shadow duration-300 group-hover:shadow-(--ll-shadow-md)", wide && "lg:aspect-[16/9]")}
        />
        {scenes.length > 1 && (
          <div role="group" aria-label={`Openings for ${template.name}`} className="absolute bottom-3 left-3 z-10 flex gap-2">
            {scenes.map(({ id, name }) => (
              <button
                key={id}
                type="button"
                title={name}
                aria-label={name}
                aria-pressed={shown === id}
                onClick={() => setPicked(id)}
                className="relative size-11 cursor-pointer overflow-hidden rounded-lg border-2 border-white/70 opacity-85 transition-[opacity,border-color] duration-200 hover:opacity-100 aria-pressed:border-white aria-pressed:opacity-100 aria-pressed:outline-2 aria-pressed:outline-[#be245a]"
              >
                <Image src={sceneArt(id).src} alt="" fill sizes="44px" className="object-cover" style={{ objectPosition: sceneArt(id).position }} />
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="mt-4 flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h3 className="font-valty text-2xl leading-tight text-(--ll-ink-900) sm:text-[1.75rem]">
            <Link href={`/templates/${template.id}${picked ? `?scene=${picked}` : ""}`} className={stretched}>
              {template.name}
            </Link>
          </h3>
          <p className="mt-1 text-[15px] leading-relaxed text-pretty text-(--ll-ink-700)">{template.description}</p>
          <p className="mt-1 text-[13px] text-[#6b6065]">
            {pickedName ? `Opens with ${pickedName}` : count > 1 ? `Choose from ${count} openings` : null}
            {count > 1 && template.estimatedTime && ", "}
            {template.estimatedTime && `${template.estimatedTime} to write`}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onPreview(template)}
          aria-label={`Preview ${template.name}`}
          className="relative z-10 -mt-1.5 inline-flex h-11 shrink-0 cursor-pointer items-center gap-2 rounded-full bg-white px-4 text-sm font-medium text-[#a41f51] transition-colors duration-200 hover:bg-(--ll-rose-100)"
        >
          <Eye size={16} aria-hidden /> Preview
        </button>
      </div>
    </li>
  );
}

/** A letter that arrives in an envelope: small, so many fit on a screen. */
export function EnvelopeCard({ template, onPreview, className }: CardProps) {
  return (
    <li className={cn("group relative min-w-0", className)}>
      <TemplateCover
        template={template}
        sizes="1px"
        className="aspect-[4/3] rounded-2xl transition-shadow duration-300 group-hover:shadow-(--ll-shadow-md)"
      />
      <div className="mt-2 flex items-start justify-between">
        <div className="min-w-0 pt-1">
          <h3 className="font-sans! text-[15px] leading-snug font-semibold text-(--ll-ink-900) sm:text-base">
            <Link href={`/templates/${template.id}`} className={stretched}>{template.name}</Link>
          </h3>
          <p title={template.description} className="mt-0.5 line-clamp-2 text-[13px] leading-snug text-[#6b6065] sm:text-sm">
            {template.description}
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
