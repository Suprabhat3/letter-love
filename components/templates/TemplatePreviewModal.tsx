"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { X } from "lucide-react";
import type { Template } from "@/lib/types";
import CardPreview, { demoContent } from "@/components/card/CardPreview";
import styles from "./TemplatePreviewModal.module.css";

export interface TemplatePreviewModalProps {
  template: Template;
  onClose: () => void;
}

/**
 * The gallery's quick view. A native modal dialog, so the browser keeps focus
 * inside, handles Escape and gives focus back to the button that opened it.
 * Mount it to open; it calls `onClose` once it has faded out.
 */
export default function TemplatePreviewModal({ template, onClose }: TemplatePreviewModalProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [closing, setClosing] = useState(false);

  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-label={`Preview of the ${template.name} template`}
      data-closing={closing || undefined}
      onCancel={(event) => {
        event.preventDefault();
        setClosing(true);
      }}
      // Animations inside the card bubble up here too.
      onAnimationEnd={(event) => {
        if (closing && event.target === event.currentTarget) dialog.current?.close();
      }}
      // Strict Mode closes and reopens on mount; only a real close counts.
      onClose={(event) => {
        if (event.target === event.currentTarget && !event.currentTarget.open) onClose();
      }}
      className={`ll-dialog ${styles.dialog} m-0 h-dvh max-h-none w-full max-w-none bg-(--ll-blush-50) text-(--ll-ink-900)`}
    >
      <div className="flex h-full flex-col">
        <button
          type="button"
          autoFocus
          onClick={() => setClosing(true)}
          aria-label="Close preview"
          className="absolute top-4 right-4 z-20 grid size-12 cursor-pointer place-items-center rounded-full bg-white text-(--ll-ink-900) shadow-[0_4px_16px_rgb(42_35_38/0.35)] transition-colors duration-200 hover:bg-(--ll-rose-100)"
        >
          <X size={22} aria-hidden />
        </button>

        {/* The real renderer, so this is what the recipient gets. Interactive:
            the yes/no game and the candles can be played here. */}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <CardPreview
            templateId={template.id}
            content={demoContent(template)}
            variant="page"
            interactive
            seed={template.id}
          />
        </div>

        <div className="flex items-center justify-between gap-4 bg-white px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-8">
          <p className="min-w-0 truncate font-valty text-xl sm:text-2xl">{template.name}</p>
          <Link href={`/templates/${template.id}`} className="ll-btn ll-btn-primary shrink-0 px-6! py-3.5! text-base! shadow-none!">
            Use template
          </Link>
        </div>
      </div>
    </dialog>
  );
}
