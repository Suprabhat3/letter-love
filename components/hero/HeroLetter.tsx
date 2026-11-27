import Link from "next/link";
import type { CSSProperties, Ref } from "react";

/** The size the letter is laid out at, in CSS px. The scene scales it from here. */
export const LETTER_SIZE = { w: 420, h: 540 } as const;

export const LETTER_BODY =
  "Some feelings are too big for small words. Tell us about your person — a memory, a quirk, the way they laugh — and we'll help you find the words you've been carrying.";

interface HeroLetterProps {
  ref?: Ref<HTMLDivElement>;
  /** How many characters of the body have been "written" so far. */
  typed: number;
  /** Rendered as a `drawable` child of the scene canvas (HTML-in-Canvas). */
  drawable?: boolean;
  className?: string;
  style?: CSSProperties;
}

/**
 * The letter that comes out of the mailbox envelope.
 *
 * This is real DOM (real text and a real link) because with HTML-in-Canvas it
 * is drawn into the scene *as itself* and stays selectable and clickable. In
 * other browsers the same markup sits over the canvas.
 *
 * Use same-origin fonts and CSS only: HTML-in-Canvas won't paint
 * cross-origin images.
 */
export default function HeroLetter({ ref, typed, drawable, className, style }: HeroLetterProps) {
  const shown = LETTER_BODY.slice(0, typed);
  const done = typed >= LETTER_BODY.length;

  return (
    <div
      ref={ref}
      {...(drawable ? { drawable: "" } : {})}
      className={className}
      style={{
        width: LETTER_SIZE.w,
        height: LETTER_SIZE.h,
        boxSizing: "border-box",
        padding: "40px 42px 36px",
        display: "flex",
        flexDirection: "column",
        borderRadius: 6,
        // ruled paper, ruled in pencil
        background:
          "repeating-linear-gradient(to bottom, transparent 0 33px, rgb(91 84 87 / 0.13) 33px 34px), linear-gradient(170deg, #fffdf8 0%, #fdf6ef 100%)",
        // In phase with the body text: it starts at 174px (padding 40 + stamp
        // row 64 + 4 + "Dear you," 46 + 20), so a rule sits at the top of
        // every 34px line, the same as chapter 2's letter. Keep in step with
        // those sizes.
        backgroundPosition: "0 108px, 0 0",
        color: "var(--ll-ink-700)",
        ...style,
      }}
    >
      <div className="flex items-start justify-between">
        <p className="text-[13px] tracking-[0.2em] uppercase text-[var(--ll-ink-500)] font-medium">For you</p>
        {/* the stamp */}
        <div className="grid place-items-center w-[56px] h-[64px] border-2 border-dashed border-[var(--ll-rose-300)] rounded-[5px] bg-[var(--ll-rose-100)] rotate-[4deg]">
          <span className="text-[28px] leading-none text-[var(--ll-rose-600)]">♥</span>
        </div>
      </div>

      <p className="font-valty text-[46px] leading-none text-[var(--ll-rose-600)] mt-1">Dear you,</p>

      <p className="font-lucy text-[24px] leading-[34px] mt-5 min-h-[170px] text-[var(--ll-ink-900)]">
        <span className="sr-only">{LETTER_BODY}</span>
        <span aria-hidden>{shown}</span>
        {!done && (
          <span aria-hidden className="inline-block w-[2px] h-[22px] align-[-3px] ml-[2px] bg-[var(--ll-rose-500)]" />
        )}
      </p>

      <div className="mt-auto flex items-end justify-between gap-4">
        <div className="transition-opacity duration-700" style={{ opacity: done ? 1 : 0 }}>
          <p className="font-lucy text-[22px] leading-none text-[var(--ll-ink-500)]">With love,</p>
          <p className="font-valty text-[34px] leading-tight text-[var(--ll-rose-600)]">LetterLove</p>
        </div>
        <Link href="/templates" className="ll-btn ll-btn-primary shrink-0 !px-6 !py-3 !text-[16px]">
          Write yours
        </Link>
      </div>
    </div>
  );
}
