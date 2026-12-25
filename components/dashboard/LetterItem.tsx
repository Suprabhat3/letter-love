"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Eye, Mail, MailOpen, MessageCircleHeart, PenLine, Share2, Trash2 } from "lucide-react";
import TemplateCover from "@/components/templates/TemplateCover";
import { readReactionCounts } from "@/lib/reactions";
import { getShareUrl } from "@/lib/supabase";
import { cn, timeAgo } from "@/lib/utils";
import type { Letter, View } from "./letters";
import { quiet } from "./styles";

/** The template's own cover, or a plain one for a template that no longer exists. */
function PlainCover({ letter, sizes, className }: { letter: Letter; sizes: string; className?: string }) {
  if (letter.template) {
    // A letter saved without a scene arrives in an envelope, whatever its template opens with now.
    return <TemplateCover template={letter.template} scene={letter.scene ?? ""} sizes={sizes} className={className} />;
  }
  return (
    <div aria-hidden className={cn("grid place-items-center bg-(--ll-rose-100) text-[#91204b]", className)}>
      <Mail className="size-1/4 max-h-9 max-w-9" strokeWidth={1.4} />
    </div>
  );
}

/** The personalized share image, over the template's cover until it arrives. */
function ShareCover({ letter }: { letter: Letter }) {
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");

  return (
    <div className="relative aspect-[1200/630] overflow-hidden rounded-t-2xl">
      {state !== "ready" && (
        <PlainCover letter={letter} sizes="(min-width: 1024px) 350px, (min-width: 660px) 50vw, 100vw" className="absolute inset-0" />
      )}
      {state !== "failed" && (
        <Image unoptimized loading="lazy" alt="" src={letter.cover} width={1200} height={630}
          onLoad={() => setState("ready")} onError={() => setState("failed")}
          data-ready={state === "ready"}
          className="relative h-full w-full object-contain opacity-0 data-[ready=true]:opacity-100 motion-safe:transition-opacity motion-safe:duration-200" />
      )}
    </div>
  );
}

function Activity({ letter }: { letter: Letter }) {
  const { card, title, garden } = letter;
  const opens = card.view_count ?? 0;
  const people = card.unique_view_count ?? 0;
  const replies = card.reply_count ?? 0;
  const reactions = Object.entries(readReactionCounts(card.reaction_counts))
    .filter(([, count]) => (count ?? 0) > 0);
  const reminder = garden ? "Come plant a wish in my New Year garden 🌱 " : "Maine tumhare liye kuch likha hai 💌 ";

  return (
    <div className="flex min-h-11 flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-(--ll-ink-700)">
      {replies > 0 && (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#be245a] px-3 py-1.5 font-semibold text-white">
          <MessageCircleHeart size={15} aria-hidden />{replies} {replies === 1 ? "reply" : "replies"}
        </span>
      )}
      {opens ? (
        <span>
          <span className="inline-flex items-center gap-1.5 font-semibold text-(--ll-ink-900)">
            <MailOpen size={15} aria-hidden />Opened {opens === 1 ? "once" : `${opens} times`}
          </span>
          {people > 1 && ` by ${people} people`}
          {card.last_viewed_at && <span className="whitespace-nowrap"> · last {timeAgo(card.last_viewed_at)}</span>}
        </span>
      ) : (
        <>
          <span className="inline-flex items-center gap-1.5 font-semibold text-[#91204b]">
            <Mail size={15} aria-hidden />Unopened
          </span>
          <a href={"https://wa.me/?text=" + encodeURIComponent(reminder + getShareUrl(card.id))}
            target="_blank" rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center font-medium underline decoration-(--ll-rose-300) underline-offset-4 hover:text-(--ll-ink-900)"
            aria-label={"Remind via WhatsApp for " + title}>Remind</a>
        </>
      )}
      {reactions.length > 0 && (
        <span className="flex gap-2 tabular-nums">
          {reactions.map(([emoji, count]) => <span key={emoji}>{emoji} {count}</span>)}
        </span>
      )}
    </div>
  );
}

export default function LetterItem({ letter, view, onShare, onDelete }: {
  letter: Letter;
  view: View;
  onShare: () => void;
  onDelete: () => void;
}) {
  const { card, title, template, garden, excerpt } = letter;
  const href = "/share/" + card.id;
  const date = new Date(card.created_at);
  const kind = template && template.name !== title ? template.name : garden ? "Wish Garden" : "Letter";

  const created = (
    <time dateTime={card.created_at} title={date.toLocaleString()}
      className="shrink-0 whitespace-nowrap text-[13px] text-(--ll-ink-700) tabular-nums lg:text-right">
      {date.toLocaleDateString(undefined, { month: "short", day: "numeric",
        year: date.getFullYear() === new Date().getFullYear() ? undefined : "numeric" })}
    </time>
  );

  const actions = (
    <>
      <Link href={href} target="_blank" rel="noopener" aria-label={"Preview " + title} className={cn(quiet, "px-2")}>
        <Eye size={16} aria-hidden /> Preview
      </Link>
      <button type="button" onClick={onShare} aria-label={"Share " + title}
        className={cn(quiet, "bg-(--ll-rose-100) px-3 text-[#91204b] hover:bg-[#f9d3e0] hover:text-[#7a1a3f]")}>
        <Share2 size={15} aria-hidden /> Share
      </button>
      <Link href={"/templates/" + card.template_id + "?editId=" + card.id} title="Edit" aria-label={"Edit " + title}
        className={cn(quiet, "ml-auto text-(--ll-ink-500)")}><PenLine size={16} aria-hidden /></Link>
      <button type="button" onClick={onDelete} title="Delete" aria-label={"Delete " + title}
        className={cn(quiet, "text-(--ll-ink-500) hover:bg-red-50 hover:text-red-700")}><Trash2 size={16} aria-hidden /></button>
    </>
  );

  if (view === "cards") {
    return (
      <li className="flex min-w-0 flex-col rounded-2xl bg-white shadow-(--ll-shadow-sm) transition-shadow duration-200 hover:shadow-(--ll-shadow-md)">
        <Link href={href} target="_blank" rel="noopener" aria-label={"Preview " + title} className="group rounded-t-2xl">
          <ShareCover key={letter.cover} letter={letter} />
          <div className="flex items-baseline justify-between gap-3 px-4 pt-4">
            <h2 title={title} className="truncate font-sans! text-lg font-semibold tracking-tight group-hover:text-[#a41f51]">{title}</h2>
            {created}
          </div>
          <p className="truncate px-4 text-sm text-(--ll-ink-700)">{kind}</p>
        </Link>
        <div className="flex-1 px-4 pt-1 pb-2"><Activity letter={letter} /></div>
        <div className="mx-2 flex items-center border-t border-(--ll-rose-100) py-1.5">{actions}</div>
      </li>
    );
  }

  return (
    <li className="grid items-center gap-x-5 py-3 lg:grid-cols-[minmax(0,1fr)_15rem_4.5rem_auto]">
      <Link href={href} target="_blank" rel="noopener" aria-label={"Preview " + title}
        className="group flex min-w-0 items-center gap-3 rounded-lg sm:gap-4">
        <PlainCover letter={letter} sizes="112px" className="aspect-[1200/630] w-24 shrink-0 rounded-lg sm:w-28" />
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-3">
            <h2 title={title} className="truncate font-sans! text-base font-semibold group-hover:text-[#a41f51]">{title}</h2>
            <span className="lg:hidden">{created}</span>
          </div>
          <p className="truncate text-[13px] text-(--ll-ink-700)">{kind}</p>
          {excerpt && excerpt !== title && excerpt !== template?.name && (
            <p className="truncate text-sm text-(--ll-ink-700)">{excerpt}</p>
          )}
        </div>
      </Link>
      <Activity letter={letter} />
      <span className="hidden lg:block">{created}</span>
      <div className="-mx-1 flex items-center lg:mx-0">{actions}</div>
    </li>
  );
}
