import { FONTS, type FontId } from "@/lib/fonts";
import { cn } from "@/lib/utils";

/** Each lettering style, shown on the name it will be written for. */
export default function FontPicker({ value, onChange, name }: {
  value: FontId; onChange: (font: FontId) => void; name?: string;
}) {
  const sample = name?.trim() || "Dear you";
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      {FONTS.map((option) => (
        <label key={option.id}
          className="relative min-w-0 cursor-pointer rounded-xl border border-[#dccbd2] bg-white px-3 pt-4 pb-3 text-center transition-colors hover:border-[#be245a] has-checked:border-[#be245a] has-checked:bg-(--ll-blush-50) has-checked:ring-1 has-checked:ring-[#be245a] has-focus-visible:outline-2 has-focus-visible:outline-offset-3 has-focus-visible:outline-[#a41f51]">
          <input type="radio" name="lettering" value={option.id} checked={value === option.id}
            onChange={() => onChange(option.id)} className="sr-only" />
          <span aria-hidden className={cn("block truncate py-1 text-2xl leading-snug text-(--ll-ink-900)", option.headerClass)}>
            {sample}
          </span>
          <span className="mt-1 block text-sm text-(--ll-ink-700)">{option.name}</span>
        </label>
      ))}
    </div>
  );
}
