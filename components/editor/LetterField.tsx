import { LoaderCircle, Sparkles } from "lucide-react";
import type { TemplateField } from "@/lib/types";

const control =
  "block w-full rounded-xl border px-4 py-3 text-base leading-relaxed text-(--ll-ink-900) transition-colors hover:border-[#b99aa6]! aria-invalid:border-[#b3123f]!";

/** One labelled field. Long ones carry the AI polish button underneath. */
export default function LetterField({ field, value, invalid, onChange, onPolish, polishing, polishDisabled }: {
  field: TemplateField;
  value: string;
  invalid: boolean;
  onChange: (value: string) => void;
  onPolish: () => void;
  polishing: boolean;
  /** Another field is being polished. */
  polishDisabled: boolean;
}) {
  const id = "field-" + field.name;
  const shared = {
    id,
    required: field.required,
    "aria-invalid": invalid,
    "aria-describedby": invalid ? "editor-error" : undefined,
    placeholder: field.placeholder,
    value,
  };
  // Some labels already say "(optional)".
  const optional = !field.required && !/optional/i.test(field.label);

  return (
    <div>
      <label htmlFor={id} className="mb-2 flex items-baseline justify-between gap-3 text-sm font-medium text-(--ll-ink-900)">
        <span>
          {field.label}
          {field.required && <span aria-hidden className="ml-0.5 text-[#be245a]">*</span>}
        </span>
        {invalid ? <span className="font-normal text-[#b3123f]">Needed</span>
          : optional && <span className="font-normal text-(--ll-ink-700)">Optional</span>}
      </label>
      {field.type === "textarea" ? (
        <>
          <textarea {...shared} rows={4} onChange={(e) => onChange(e.target.value)}
            className={control + " field-sizing-content max-h-[60svh] min-h-32 resize-y"} />
          <div className="mt-1 flex justify-end">
            <button type="button" onClick={onPolish} disabled={polishDisabled || polishing || !value.trim()}
              className="-mr-2 inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-[#a41f51] transition-colors enabled:hover:bg-(--ll-rose-100) disabled:text-(--ll-ink-500)">
              {polishing
                ? <LoaderCircle size={15} aria-hidden className="motion-safe:animate-spin" />
                : <Sparkles size={15} aria-hidden />}
              {polishing ? "Polishing…" : "Polish with AI"}
            </button>
          </div>
        </>
      ) : (
        <input {...shared} type="text" maxLength={field.maxLength} onChange={(e) => onChange(e.target.value)} className={control} />
      )}
    </div>
  );
}
