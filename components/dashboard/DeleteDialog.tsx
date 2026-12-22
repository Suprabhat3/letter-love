"use client";

import { useEffect, useRef, useState } from "react";
import { deleteCard } from "@/lib/cards-client";
import type { Letter } from "./letters";
import { quiet } from "./styles";

export default function DeleteDialog({ letter, close, onDeleted }: {
  letter: Letter;
  close: () => void;
  onDeleted: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);

  async function confirm() {
    setBusy(true);
    setFailed(false);
    try {
      if (await deleteCard(letter.card.id)) {
        onDeleted();
        close();
        return;
      }
    } catch {
      // Show the same recovery action for network and database errors.
    }
    setFailed(true);
    setBusy(false);
  }

  return (
    <dialog ref={dialog} aria-labelledby="delete-title" aria-describedby="delete-description"
      onCancel={event => {
        event.preventDefault();
        if (!busy) close();
      }}
      className="ll-dialog m-auto w-[calc(100%-2rem)] max-w-sm rounded-2xl bg-white p-6 text-(--ll-ink-900) shadow-(--ll-shadow-md) backdrop:bg-[#2a2326]/45">
      <h2 id="delete-title" className="font-sans! text-lg font-semibold text-balance wrap-anywhere">Delete “{letter.title}”?</h2>
      <p id="delete-description" className="mt-2 text-sm leading-6 text-(--ll-ink-700)">
        The shared link will stop working. You can’t undo this.
      </p>
      {failed && <p role="alert" className="mt-3 text-sm text-red-700">Couldn’t delete this item. Please try again.</p>}
      <div className="mt-6 flex justify-end gap-2">
        <button type="button" disabled={busy} onClick={close} className={quiet + " px-4"}>Cancel</button>
        <button type="button" disabled={busy} onClick={confirm}
          className="h-11 cursor-pointer rounded-full bg-red-700 px-5 text-sm font-semibold text-white transition-colors hover:bg-red-800 disabled:cursor-default disabled:opacity-60">
          {busy ? "Deleting…" : "Delete"}
        </button>
      </div>
    </dialog>
  );
}
