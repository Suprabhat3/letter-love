"use client";

import { useState } from "react";
import { MIRROR_LEAD_IN, MIRROR_LINES, mirrorLine } from "@/lib/mirror";
import MirrorDialog from "./MirrorDialog";

const pill =
  "min-h-11 rounded-full border border-[#dccbd2] px-4 text-left text-sm transition-colors hover:bg-(--ll-rose-100) aria-pressed:border-[#be245a] aria-pressed:bg-(--ll-rose-100) aria-pressed:text-[#a41f51]";

/** Under the mirror line's box: what comes before it, and some lines to start from. */
export function MirrorLineIdeas({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return (
    <div className="mt-3">
      <p className="mb-2 text-sm text-(--ll-ink-700)">
        The mirror first tells them “{MIRROR_LEAD_IN}” Your line comes right after it.
      </p>
      <div className="flex flex-wrap gap-2">
        {MIRROR_LINES.map((line) => (
          <button key={line} type="button" aria-pressed={value.trim() === line} onClick={() => onChange(line)} className={pill}>
            {line}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Lets the sender hold their own letter up to a mirror before sending it. */
export function MirrorTry({ content }: { content: Record<string, string> }) {
  const [trying, setTrying] = useState(false);
  const close = () => setTrying(false);

  return (
    <section className="py-6 sm:py-8">
      <h2 className="font-valty text-2xl sm:text-3xl">How it opens</h2>
      <p className="mt-1 mb-4 text-sm leading-relaxed text-(--ll-ink-700)">
        Your line arrives written backwards, so they have to stand in front of a mirror to read it. They can
        let the phone take three photos while they do. The photos stay with them, unless they send them to you.
      </p>
      <button type="button" onClick={() => setTrying(true)}
        className="min-h-11 rounded-full border border-[#be245a] px-5 text-sm font-medium text-[#a41f51] transition-colors hover:bg-(--ll-rose-100)">
        Try it in a mirror
      </button>
      {trying && (
        <MirrorDialog
          to={content.recipientName?.trim() ?? ""}
          line={mirrorLine(content)}
          photos={false}
          doneLabel="Back to editing"
          onDone={close}
          onCancel={close}
        />
      )}
    </section>
  );
}
