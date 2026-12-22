"use client";

import Link from "next/link";
import { ArrowRight, CalendarHeart } from "lucide-react";
import TemplateCover from "@/components/templates/TemplateCover";
import { currentOccasion, occasionCountdown } from "@/lib/occasions";
import { getTemplateById } from "@/lib/templates";
import { cn } from "@/lib/utils";
import { primary } from "./styles";

// Both read the visitor's clock while rendering. That is safe only because
// they appear after the letters have loaded, never in the prerendered page.

/** One line about the next occasion, only while it is close enough to matter. */
export function OccasionNudge() {
  const next = currentOccasion();
  const template = next && getTemplateById(next.occasion.templateId);
  if (!next || !template) return null;
  return (
    <Link href={"/templates/" + template.id}
      className="group mt-5 flex min-h-11 items-center gap-3 rounded-2xl bg-(--ll-rose-100) px-4 py-2.5 text-sm transition-colors hover:bg-[#f9d3e0]">
      <CalendarHeart size={18} aria-hidden className="shrink-0 text-[#91204b]" />
      <span className="min-w-0 flex-1">
        <strong className="font-semibold">{occasionCountdown(next)}.</strong>{" "}
        <span className="text-(--ll-ink-700)">Write one with {template.name}</span>
      </span>
      <ArrowRight size={17} aria-hidden className="shrink-0 text-[#91204b] transition-transform motion-safe:group-hover:translate-x-1" />
    </Link>
  );
}

/** Nothing written yet: three good places to start. */
export function FirstLetter() {
  const ids = [currentOccasion()?.occasion.templateId, "birthday-wish", "love-letter", "sorry-card"];
  const starters = [...new Set(ids)]
    .flatMap(id => (id && getTemplateById(id)) || [])
    .slice(0, 3);

  return (
    <div className="pt-10 pb-6 text-center sm:pt-14">
      <h2 className="font-valty text-3xl text-balance sm:text-4xl">Write your first letter</h2>
      <p className="mx-auto mt-2 max-w-md text-(--ll-ink-700)">Choose a template, add your message and share a link.</p>
      <ul className="mt-8 grid grid-cols-2 gap-4 text-left sm:grid-cols-3 sm:gap-5">
        {starters.map((template, index) => (
          <li key={template.id} className={index ? "" : "col-span-2 sm:col-span-1"}>
            <Link href={"/templates/" + template.id} className="group block rounded-2xl">
              <TemplateCover template={template} sizes="(min-width: 640px) 350px, 100vw"
                className={cn("rounded-2xl sm:aspect-[4/3]", index ? "aspect-[4/3]" : "aspect-[16/9]")} />
              <h3 className="mt-3 font-sans! font-semibold group-hover:text-[#a41f51]">{template.name}</h3>
              <p className="text-sm text-(--ll-ink-700)">{template.description}</p>
            </Link>
          </li>
        ))}
      </ul>
      <Link href="/templates" className={primary + " mt-9"}>Browse templates</Link>
    </div>
  );
}
