import { TONES, type ToneId } from "@/lib/tones";

/** The voice every AI call writes in. */
export default function ToneChips({ value, onChange }: { value: ToneId; onChange: (tone: ToneId) => void }) {
  return (
    <fieldset className="min-w-0">
      <legend className="text-sm text-(--ll-ink-700)">Tone for anything AI writes</legend>
      <div className="mt-2 flex flex-wrap gap-2">
        {TONES.map((option) => (
          <label key={option.id} title={option.hint}
            className="relative inline-flex min-h-10 cursor-pointer items-center rounded-full border border-[#dccbd2] bg-white px-3.5 text-sm text-(--ll-ink-700) transition-colors hover:border-[#be245a] has-checked:border-[#be245a] has-checked:bg-[#be245a] has-checked:font-medium has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-[#a41f51] pointer-coarse:min-h-11">
            <input type="radio" name="tone" value={option.id} checked={value === option.id}
              onChange={() => onChange(option.id)} className="sr-only" />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
