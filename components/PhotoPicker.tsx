"use client";

import { useEffect, useRef, useState } from "react";
import { ImagePlus } from "lucide-react";
import { uploadPhoto } from "@/lib/photos-client";
import type { UploadedPhoto } from "@/lib/photos";
import { ROOF_FIELDS, ROOF_LINE_MAX } from "@/lib/rooftop";

export type PhotoSlots = (UploadedPhoto | null)[];
interface SlotState {
  busy?: boolean;
  error?: string;
}

/** Exactly `count` slots, whatever a draft or an older card had. */
export const photoSlots = (count: number, saved: readonly (UploadedPhoto | null | undefined)[] = []): PhotoSlots =>
  Array.from({ length: count }, (_, i) => saved[i] ?? null);

/**
 * The photos being added to a letter. It lives in the editor rather than in
 * the picker, so an upload survives the picker being hidden halfway.
 */
export function usePhotoSlots(initial: PhotoSlots) {
  const [photos, setPhotos] = useState(initial);
  const [states, setStates] = useState<SlotState[]>(() => initial.map(() => ({})));
  // The newest action on each slot; an upload it has overtaken is ignored.
  const turn = useRef<number[]>(initial.map(() => 0));
  const mark = (slot: number, state: SlotState) =>
    setStates((all) => all.map((old, i) => (i === slot ? state : old)));
  const put = (slot: number, photo: UploadedPhoto | null) =>
    setPhotos((all) => all.map((old, i) => (i === slot ? photo : old)));

  return {
    photos,
    states,
    busy: states.some((s) => s.busy),
    async pick(slot: number, file: File) {
      const mine = ++turn.current[slot];
      mark(slot, { busy: true });
      const result = await uploadPhoto(file);
      if (mine !== turn.current[slot]) return;
      if ("error" in result) return mark(slot, { error: result.error });
      put(slot, result);
      mark(slot, {});
    },
    remove(slot: number) {
      turn.current[slot]++;
      put(slot, null);
      mark(slot, {});
    },
    /** A saved photo that no longer loads, most often from an old draft. */
    broken(slot: number) {
      mark(slot, { error: "This photo won’t load. It may have expired, so add it again." });
    },
  };
}

interface Props {
  slots: ReturnType<typeof usePhotoSlots>;
  lines: Record<string, string | undefined>;
  onLine: (field: string, value: string) => void;
}

const NAMES = ["First", "Second", "Third"];
const PROMPTS = [
  "You, asleep on the 7 a.m. train",
  "The night the lights went out and nobody left",
  "This is the day I’d keep",
];

/** Three moments for the mirror ball: a photo, a line, or both. */
export default function PhotoPicker({ slots, lines, onLine }: Props) {
  return (
    <fieldset className="mt-4 rounded-2xl bg-[#1d1547] p-4 text-violet-50">
      <legend className="sr-only">Three moments from the year</legend>
      <p aria-hidden className="font-medium">Three moments from the year</p>
      <p className="mt-1 text-sm text-violet-100/80">
        The mirror pieces line up into each one. Photos are optional: leave one out and your words line up instead.
      </p>
      <ol className="mt-4 space-y-3">
        {slots.photos.map((photo, i) => (
          <Slot key={i} index={i} photo={photo} state={slots.states[i]}
            line={lines[ROOF_FIELDS[i]] ?? ""} onLine={(v) => onLine(ROOF_FIELDS[i], v)}
            pick={(file) => void slots.pick(i, file)} remove={() => slots.remove(i)} broken={() => slots.broken(i)} />
        ))}
      </ol>
      <p className="mt-3 text-xs text-violet-100/70">Anyone with the letter’s link can see its photos.</p>
    </fieldset>
  );
}

function Slot({ index, photo, state, line, onLine, pick, remove, broken }: {
  index: number; photo: UploadedPhoto | null; state: SlotState; line: string; onLine: (value: string) => void;
  pick: (file: File) => void; remove: () => void; broken: () => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const image = useRef<HTMLImageElement>(null);
  const id = `moment-photo-${index}`;
  const name = `${NAMES[index] ?? "Next"} moment`;

  // An image that failed before hydration never fires onError.
  useEffect(() => {
    if (image.current?.complete && image.current.naturalWidth === 0) broken();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per photo
  }, [photo?.url]);

  return (
    <li className="flex gap-3 rounded-xl bg-white/8 p-3" aria-busy={state.busy || undefined}>
      <div className="w-24 shrink-0">
        <input ref={input} id={id} type="file" accept="image/*" className="peer sr-only"
          aria-label={`${name}: ${photo ? "change photo" : "add a photo"}`}
          aria-describedby={state.error ? id + "-error" : undefined}
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = ""; // so the same file can be tried again
            if (file) pick(file);
          }} />
        <label htmlFor={id}
          className="relative grid aspect-square cursor-pointer place-items-center overflow-hidden rounded-lg border border-dashed border-violet-200/50 bg-[#120c33] text-center text-xs hover:border-amber-200 peer-focus-visible:ring-2 peer-focus-visible:ring-amber-200">
          {photo && (
            // eslint-disable-next-line @next/next/no-img-element -- the host is the owner's ImageKit account
            <img ref={image} src={photo.url} alt="" onError={broken} className="absolute inset-0 size-full object-cover" />
          )}
          {state.busy ? (
            <span className="absolute inset-0 grid animate-pulse place-items-center bg-[#120c33]/85 motion-reduce:animate-none">Adding…</span>
          ) : photo ? (
            <span className="absolute inset-x-0 bottom-0 bg-[#120c33]/80 py-1">Change</span>
          ) : (
            <span className="grid justify-items-center gap-1"><ImagePlus size={20} aria-hidden />Add photo</span>
          )}
        </label>
        {(photo || state.busy) && (
          <button type="button" aria-label={`${name}: ${state.busy ? "cancel this photo" : "remove photo"}`}
            className="w-full py-2 text-xs underline underline-offset-4"
            onClick={() => { remove(); input.current?.focus(); }}>
            {state.busy ? "Cancel" : "Remove"}
          </button>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <label htmlFor={"field-" + ROOF_FIELDS[index]} className="text-sm font-medium">{name}</label>
        <textarea id={"field-" + ROOF_FIELDS[index]} rows={3} maxLength={ROOF_LINE_MAX} value={line}
          placeholder={PROMPTS[index]}
          onChange={(e) => onLine(e.target.value.replace(/\n/g, " "))}
          className="mt-1.5 block w-full resize-none rounded-lg border border-violet-200/25 bg-[#120c33] px-3 py-2 text-base placeholder:text-violet-200/50 focus:outline-none focus:ring-2 focus:ring-amber-200" />
        <p role="status" className="sr-only">{state.busy ? `${name}: adding your photo` : photo ? `${name}: photo added` : ""}</p>
        {state.error && <p id={id + "-error"} role="alert" className="mt-1.5 text-sm text-[#ffc9b8]">{state.error}</p>}
      </div>
    </li>
  );
}
