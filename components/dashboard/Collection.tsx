"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowUpDown, ChevronDown, Grid2X2, List } from "lucide-react";
import ShareModal from "@/components/ShareModal";
import { getShareUrl, getUserCards } from "@/lib/supabase";
import type { SharedCard } from "@/lib/types";
import DeleteDialog from "./DeleteDialog";
import LetterItem from "./LetterItem";
import { changeView, describe, useView, type Letter } from "./letters";
import ProfileMenu from "./ProfileMenu";
import { FirstLetter, OccasionNudge } from "./Prompts";
import Shell, { CollectionSkeleton } from "./Shell";
import { cardGrid, listPanel, quiet } from "./styles";

const filters = ["All", "Unopened", "Opened", "Replied"] as const;
type Filter = typeof filters[number];
const views = [
  { id: "cards", label: "Card view", icon: Grid2X2 },
  { id: "list", label: "List view", icon: List },
] as const;

const count = (n: number, one: string, many = one + "s") => `${n} ${n === 1 ? one : many}`;

function Summary({ letters }: { letters: Letter[] }) {
  const replies = letters.reduce((sum, { card }) => sum + (card.reply_count ?? 0), 0);
  const opens = letters.reduce((sum, { card }) => sum + (card.view_count ?? 0), 0);
  const recipients = new Set(letters.map(letter => letter.recipient).filter(Boolean)).size;
  const weekAgo = new Date();
  weekAgo.setDate(weekAgo.getDate() - 7);
  const recent = letters.filter(({ card }) => new Date(card.created_at) >= weekAgo).length;

  return (
    <p className="mt-1.5 text-sm leading-6 text-(--ll-ink-700) tabular-nums">
      {replies > 0 && <><strong className="font-semibold text-[#91204b]">{count(replies, "reply", "replies")}</strong> · </>}
      {count(opens, "open")} · {count(recipients, "recipient")} · {recent} created in the last 7 days
    </p>
  );
}

export default function Collection({ userId, name, email }: { userId: string; name?: string; email?: string }) {
  const firstName = name?.split(/\s+/)[0];
  const [cards, setCards] = useState<SharedCard[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("All");
  const [sort, setSort] = useState("newest");
  const view = useView();
  const [sharing, setSharing] = useState<Letter | null>(null);
  const [removing, setRemoving] = useState<Letter | null>(null);

  useEffect(() => {
    let active = true;
    getUserCards(userId).then(
      (rows) => { if (active) setCards(rows); },
      () => { if (active) setFailed(true); },
    );
    return () => { active = false; };
  }, [userId, attempt]);

  const letters = useMemo(() => (cards ?? []).map(describe), [cards]);
  const term = query.trim().toLowerCase();
  const matches = letters.filter((letter) => letter.search.includes(term));
  const groups: Record<Filter, Letter[]> = {
    All: matches,
    Unopened: matches.filter(({ card }) => !card.view_count),
    Opened: matches.filter(({ card }) => card.view_count),
    Replied: matches.filter(({ card }) => card.reply_count),
  };
  // Supabase returns the collection newest first.
  const visible = [...groups[filter]];
  if (sort === "oldest") visible.reverse();
  if (sort === "name") visible.sort((a, b) => a.title.localeCompare(b.title));

  const loading = !cards && !failed;

  return (
    <Shell
      greeting={firstName ? `Welcome, ${firstName}!` : "Welcome!"}
      profile={<ProfileMenu name={name} email={email} />}
      search={cards?.length ? { value: query, onSearch: setQuery } : loading ? { value: "" } : undefined}
    >
      {failed ? (
        <div className="py-20 text-center" role="alert">
          <p>We couldn’t load your letters.</p>
          <button type="button" className={quiet + " mt-3 bg-white px-5"} onClick={() => {
            setFailed(false);
            setAttempt(n => n + 1);
          }}>Try again</button>
        </div>
      ) : !cards ? (
        <CollectionSkeleton />
      ) : !cards.length ? (
        <FirstLetter />
      ) : (
        <>
          <Summary letters={letters} />
          <OccasionNudge />
          <div className="mt-5 mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            {/* The padding leaves room for focus rings inside the scroller. */}
            <div role="group" aria-label="Filter letters"
              className="-mx-4 flex max-w-[100vw] grow basis-full gap-1.5 overflow-x-auto px-4 py-1.5 [scrollbar-width:none] md:mx-0 md:-ml-1.5 md:basis-0 md:px-1.5">
              {filters.map(label => (
                <button key={label} type="button" aria-pressed={filter === label} onClick={() => setFilter(label)}
                  className="flex h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-full bg-white px-4 text-sm font-medium text-(--ll-ink-700) transition-colors hover:text-[#a41f51] aria-pressed:bg-(--ll-ink-900) aria-pressed:text-white">
                  {label}<span className="text-[13px] tabular-nums opacity-80">{groups[label].length}</span>
                </button>
              ))}
            </div>
            <div className="flex w-full items-center justify-between gap-3 md:w-auto">
              <label className="relative">
                <ArrowUpDown size={16} aria-hidden className="pointer-events-none absolute top-3.5 left-4 text-(--ll-ink-500)" />
                <select aria-label="Sort letters" value={sort} onChange={event => setSort(event.target.value)}
                  className="h-11 cursor-pointer appearance-none rounded-full bg-white pr-10 pl-10 text-sm font-medium text-(--ll-ink-700)">
                  <option value="newest">Newest</option>
                  <option value="oldest">Oldest</option>
                  <option value="name">Name A–Z</option>
                </select>
                <ChevronDown size={15} aria-hidden className="pointer-events-none absolute top-3.5 right-4 text-(--ll-ink-500)" />
              </label>
              <div role="group" aria-label="Letter view" className="flex rounded-full bg-white">
                {views.map(({ id, label, icon: Icon }) => (
                  <button key={id} type="button" aria-pressed={view === id} aria-label={label} title={label}
                    onClick={() => changeView(id)}
                    className="grid size-11 cursor-pointer place-items-center rounded-full text-(--ll-ink-500) transition-colors hover:text-[#a41f51] aria-pressed:bg-(--ll-rose-100) aria-pressed:text-[#91204b]">
                    <Icon size={18} aria-hidden />
                  </button>
                ))}
              </div>
            </div>
          </div>
          <p role="status" className="sr-only">{count(visible.length, "result")}</p>
          {visible.length ? (
            <ul className={view === "cards" ? cardGrid : listPanel}>
              {visible.map(letter => (
                <LetterItem key={letter.card.id} letter={letter} view={view}
                  onShare={() => setSharing(letter)} onDelete={() => setRemoving(letter)} />
              ))}
            </ul>
          ) : (
            <div className="py-16 text-center">
              <p>No letters match these filters.</p>
              <button type="button" className={quiet + " mt-3 bg-white px-5"}
                onClick={() => { setFilter("All"); setQuery(""); }}>Show all letters</button>
            </div>
          )}
        </>
      )}
      <ShareModal key={sharing?.card.id} isOpen={!!sharing} onClose={() => setSharing(null)}
        shareUrl={sharing ? getShareUrl(sharing.card.id) : ""} garden={sharing?.garden} />
      {removing && (
        <DeleteDialog letter={removing} close={() => setRemoving(null)}
          onDeleted={() => setCards(rows => rows?.filter(row => row.id !== removing.card.id) ?? null)} />
      )}
    </Shell>
  );
}
