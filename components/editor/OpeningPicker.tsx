import type { CSSProperties, ReactNode } from "react";
import Image from "next/image";
import { Check, Play } from "lucide-react";
import Envelope from "@/components/card/Envelope";
import { sceneArt } from "@/lib/gallery";
import type { SceneId, SceneOption } from "@/lib/scenes";
import { resolveTheme } from "@/lib/theme";

function Tile({ value, checked, onSelect, name, children }: {
  value: string; checked: boolean; onSelect: () => void; name: string; children: ReactNode;
}) {
  return (
    <label className="group/tile min-w-0 cursor-pointer">
      <input type="radio" name="opening" value={value} checked={checked} onChange={onSelect} className="peer sr-only" />
      <span aria-hidden className="relative block aspect-4/3 overflow-hidden rounded-xl ring-offset-2 ring-offset-white transition-shadow group-hover/tile:ring-2 group-hover/tile:ring-[#dccbd2] peer-checked:ring-2 peer-checked:ring-[#be245a] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-6 peer-focus-visible:outline-[#a41f51]">
        {children}
        {checked && (
          <span className="absolute top-2 right-2 grid size-6 place-items-center rounded-full bg-[#be245a] text-white">
            <Check size={15} strokeWidth={2.5} />
          </span>
        )}
      </span>
      <span className="mt-2 block text-sm leading-snug text-(--ll-ink-700) peer-checked:font-semibold peer-checked:text-(--ll-ink-900)">
        {name}
      </span>
    </label>
  );
}

/** How the letter arrives: one of the template's openings, or an envelope. */
export default function OpeningPicker({ templateId, options, value, onChange, onPreview }: {
  templateId: string;
  options: readonly SceneOption[];
  value: SceneId | "";
  onChange: (scene: SceneId | "") => void;
  onPreview: () => void;
}) {
  const theme = resolveTheme(templateId);
  const selected = options.find((option) => option.id === value);

  return (
    <div>
      <div role="radiogroup" aria-labelledby="opening-title" className="grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-3">
        {options.map((option) => {
          const art = sceneArt(option.id, templateId);
          return (
            <Tile key={option.id} value={option.id} name={option.name}
              checked={value === option.id} onSelect={() => onChange(option.id)}>
              <Image src={art.src} alt="" fill sizes="(min-width:1024px) 170px, (min-width:640px) 30vw, 45vw"
                className="object-cover" style={{ objectPosition: art.position }} />
            </Tile>
          );
        })}
        <Tile value="" name="Classic envelope" checked={value === ""} onSelect={() => onChange("")}>
          {/* The envelope the recipient gets, held still. */}
          <span className="absolute inset-0 grid place-items-center bg-(--ll-blush-50) [&_*]:animate-none!"
            style={{ "--ll-envelope-w": "6.25rem" } as CSSProperties}>
            <Envelope spec={theme.envelope} palette={theme.palette} />
          </span>
        </Tile>
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <p aria-live="polite" className="min-w-0 flex-1 basis-60 text-sm leading-relaxed text-pretty text-(--ll-ink-700)">
          {selected ? selected.blurb : "They tap an envelope, and it opens to your letter."}
        </p>
        {selected && (
          <button type="button" onClick={onPreview}
            className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full border border-[#be245a] px-4 text-sm font-medium text-[#a41f51] transition-colors hover:bg-(--ll-rose-100)">
            <Play size={15} aria-hidden /> Preview the opening
          </button>
        )}
      </div>
    </div>
  );
}
