"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowUpDown, ChevronDown, Eye, LogOut, Mail, Heart, MailOpen,
  PenLine, Plus, Search, Share2, Sprout, Trash2,
} from "lucide-react";
import ShareModal from "@/components/ShareModal";
import { useAuth } from "@/lib/auth-context";
import { deleteCard, getUserCards, getShareUrl } from "@/lib/supabase";
import { getTemplateById } from "@/lib/templates";
import type { SharedCard } from "@/lib/types";
import { readCardContent } from "@/lib/cardStyle";
import { readReactionCounts } from "@/lib/reactions";
import { timeAgo } from "@/lib/utils";

const primary = "inline-flex items-center justify-center gap-2 rounded-lg bg-zinc-900 px-4 h-11 text-sm font-medium text-white hover:bg-zinc-700";
const action = "inline-flex items-center justify-center gap-2 rounded-lg h-10 min-w-10 text-sm font-medium text-zinc-600 hover:text-zinc-950 hover:bg-zinc-100";
const filters = ["All", "Unopened", "Opened", "Replied"] as const;

function describe(card: SharedCard) {
  const content = readCardContent(card.data);
  const garden = card.template_id === "wish-garden";
  const template = getTemplateById(card.template_id);
  const name = garden ? content.gardenName : content.recipientName;
  const title = name?.trim() || template?.name || "Untitled letter";
  const excerpt = content.message || content.reason || template?.name;
  return {
    card, garden, title, excerpt, template: template?.name,
    search: [title, excerpt, template?.name, content.recipientName].join(" ").toLowerCase(),
  };
}

type Letter = ReturnType<typeof describe>;

export default function DashboardPage() {
  const router = useRouter();
  const { user, loading, signOut } = useAuth();
  useEffect(() => {
    if (!loading && !user) router.replace("/auth");
  }, [user, loading, router]);

  if (loading || !user) return <main className="p-16 text-center" role="status">Loading letters…</main>;

  return (
    <main className="min-h-dvh bg-white font-sans text-zinc-900 selection:bg-rose-100 [&_button]:cursor-pointer [&_:focus-visible]:outline-2 [&_:focus-visible]:outline-offset-2 [&_:focus-visible]:outline-rose-700">
      <header className="border-b border-zinc-200">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4 sm:px-8">
          <Link href="/" className="flex items-center gap-2 text-lg font-semibold tracking-tight">
            <Heart className="text-rose-600" />LetterLove
          </Link>
          <span className="ml-auto hidden truncate text-sm text-zinc-600 sm:block">
            {user.user_metadata.full_name || user.email}
          </span>
          <button className={action + " ml-auto px-2 sm:ml-0"} onClick={() => signOut()}>
            <LogOut size={16} /> Sign out
          </button>
        </div>
      </header>
      <Collection key={user.id} userId={user.id} />
    </main>
  );
}

function Collection({ userId }: { userId: string }) {
  const [cards, setCards] = useState<SharedCard[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<typeof filters[number]>("All");
  const [sort, setSort] = useState("newest");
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
  const groups = {
    All: matches,
    Unopened: matches.filter(({ card }) => !card.view_count),
    Opened: matches.filter(({ card }) => card.view_count),
    Replied: matches.filter(({ card }) => card.reply_count),
  };
  // Supabase returns the collection newest first.
  const visible = [...groups[filter]];
  if (sort === "oldest") visible.reverse();
  if (sort === "name") visible.sort((a, b) => a.title.localeCompare(b.title));

  const opens = letters.reduce((sum, { card }) => sum + (card.view_count ?? 0), 0);
  const recipients = new Set(letters.filter(l => !l.garden)
    .map(l => readCardContent(l.card.data).recipientName?.trim()).filter(Boolean)).size;
  const weekAgo = new Date();
  weekAgo.setDate(weekAgo.getDate() - 7);
  const recent = letters.filter(l => new Date(l.card.created_at) >= weekAgo).length;

  return (
    <section className="mx-auto max-w-6xl px-4 py-8 sm:px-8 sm:py-12">
      <div className="flex items-center justify-between gap-2">
        <h1 className="font-sans text-2xl font-semibold tracking-tight sm:text-3xl">My letters</h1>
        <Link className={primary} href="/templates"><Plus size={17} />New letter</Link>
      </div>
      {failed ? (
        <div className="py-20 text-center" role="alert">
          <p>We couldn’t load your letters.</p>
          <button className={action + " mt-3 px-4"} onClick={() => {
            setFailed(false);
            setAttempt(n => n + 1);
          }}>Try again</button>
        </div>
      ) : !cards ? (
        <p role="status" className="py-16 text-center text-zinc-600">Loading letters…</p>
      ) : !cards.length ? (
        <div className="py-24 text-center">
          <Heart size={44} strokeWidth={1.4} className="mx-auto text-rose-600" />
          <h2 className="mt-5 font-sans text-xl font-semibold">Write your first letter</h2>
          <p className="mt-2 mb-6 text-sm text-zinc-600">Choose a template, add your message and share a link.</p>
          <Link href="/templates" className={primary}>Browse templates</Link>
        </div>
      ) : (
        <>
          <p className="mt-2 text-sm leading-6 text-zinc-600 tabular-nums">
            {opens} {opens === 1 ? "open" : "opens"} · {recipients} {recipients === 1 ? "recipient" : "recipients"} · {recent} created in the last 7 days
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-x-3 gap-y-4 border-b border-zinc-200 lg:flex-nowrap">
            <label className="relative min-w-0 flex-1 lg:order-2 lg:mb-3 lg:max-w-80">
              <Search size={17} className="absolute top-3 left-3 text-zinc-500" />
              <input type="search" aria-label="Search letters by name, message or template"
                placeholder="Search letters" value={query} onChange={e => setQuery(e.target.value)}
                className="h-10 w-full rounded-lg border border-zinc-300 pr-3 pl-10 text-base placeholder:text-zinc-500 sm:text-sm" />
            </label>
            <label className="relative lg:order-3 lg:mb-3">
              <ArrowUpDown size={15} className="pointer-events-none absolute top-3 left-3" />
              <select aria-label="Sort letters" value={sort} onChange={e => setSort(e.target.value)}
                className="h-10 cursor-pointer appearance-none rounded-lg border border-zinc-300 bg-white pr-8 pl-9 text-sm">
                <option value="newest">Newest</option>
                <option value="oldest">Oldest</option>
                <option value="name">Name A–Z</option>
              </select>
              <ChevronDown size={15} className="pointer-events-none absolute top-3 right-2" />
            </label>
            <div role="group" aria-label="Filter letters" className="flex w-full justify-between gap-1 sm:justify-start sm:gap-7 lg:order-1 lg:mr-auto lg:w-auto">
              {filters.map(label => (
                <button key={label} aria-pressed={filter === label} onClick={() => setFilter(label)}
                  className="flex min-h-12 items-center gap-1.5 border-b-2 border-transparent text-xs font-medium text-zinc-600 hover:text-zinc-950 aria-pressed:border-rose-600 aria-pressed:text-rose-700 sm:text-sm">
                  {label}<span className={label === "All" ? "tabular-nums" : "hidden tabular-nums sm:inline"}>{groups[label].length}</span>
                </button>
              ))}
            </div>
          </div>
          <p role="status" className="sr-only">{visible.length} results</p>
          {visible.length ? (
            <ul className="divide-y divide-zinc-200 border-b border-zinc-200">
              {visible.map(letter => (
                <LetterRow key={letter.card.id} letter={letter}
                  onShare={() => setSharing(letter)} onDelete={() => setRemoving(letter)} />
              ))}
            </ul>
          ) : (
            <div className="py-16 text-center">
              <p>No letters match these filters.</p>
              <button className={action + " mt-2 px-3 underline underline-offset-4"}
                onClick={() => { setFilter("All"); setQuery(""); }}>Show all letters</button>
            </div>
          )}
        </>
      )}
      <ShareModal key={sharing?.card.id} isOpen={!!sharing} onClose={() => setSharing(null)}
        shareUrl={sharing ? getShareUrl(sharing.card.id) : ""} garden={sharing?.garden} />
      {removing && (
        <DeleteDialog letter={removing} userId={userId} close={() => setRemoving(null)}
          onDeleted={() => setCards(rows => rows?.filter(row => row.id !== removing.card.id) ?? null)} />
      )}
    </section>
  );
}

function LetterRow({ letter, onShare, onDelete }: {
  letter: Letter;
  onShare: () => void;
  onDelete: () => void;
}) {
  const { card, title, garden, excerpt } = letter;
  const href = "/share/" + card.id;
  const opens = card.view_count ?? 0;
  const people = card.unique_view_count ?? 0;
  const replies = card.reply_count ?? 0;
  const reactions = Object.entries(readReactionCounts(card.reaction_counts))
    .filter(([, count]) => (count ?? 0) > 0);
  const Icon = garden ? Sprout : opens ? MailOpen : Mail;
  const reminder = garden ? "Come plant a wish in my New Year garden 🌱 " : "Maine tumhare liye kuch likha hai 💌 ";
  const date = new Date(card.created_at);

  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 py-4 md:grid-cols-[minmax(0,1fr)_11rem_5rem_auto] md:py-5">
      <Link href={href} target="_blank" rel="noopener" aria-label={"Preview " + title}
        className="group flex min-w-0 items-center gap-3 rounded-md">
        <Icon size={23} strokeWidth={1.6} className={garden ? "shrink-0 text-emerald-700" : opens ? "shrink-0 text-zinc-500" : "shrink-0 text-rose-600"} />
        <div className="min-w-0">
          <p className="truncate text-[15px] font-semibold group-hover:underline underline-offset-4">{title}{letter.template && letter.template !== title && <span className="ml-2 text-xs font-normal text-zinc-600">{letter.template}</span>}</p>
          {excerpt && excerpt !== title && <p className="mt-1 truncate text-sm text-zinc-600">{excerpt}</p>}
        </div>
      </Link>
      <time dateTime={card.created_at} title={date.toLocaleString()} className="text-right text-xs text-zinc-600 tabular-nums md:col-start-3 md:row-start-1">
        {date.toLocaleDateString(undefined, { month: "short", day: "numeric",
          year: date.getFullYear() === new Date().getFullYear() ? undefined : "numeric" })}
      </time>
      <div className="col-span-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-zinc-600 md:col-span-1 md:col-start-2 md:row-start-1">
        {opens ? (
          <>
            <span>{opens} {opens === 1 ? "open" : "opens"}{people > 1 && " · " + people + " people"}</span>
            {card.last_viewed_at && <span>Last {timeAgo(card.last_viewed_at)}</span>}
          </>
        ) : (
          <>
            <span>Unopened</span>
            <a href={"https://wa.me/?text=" + encodeURIComponent(reminder + getShareUrl(card.id))}
              target="_blank" rel="noopener noreferrer" className="py-2 font-medium underline underline-offset-4 hover:text-zinc-950"
              aria-label={"Remind via WhatsApp for " + title}>Remind</a>
          </>
        )}
        {replies > 0 && <span className="font-medium text-rose-700">{replies} {replies === 1 ? "reply" : "replies"}</span>}
        {reactions.map(([emoji, count]) => <span key={emoji}>{emoji} {count}</span>)}
      </div>
      <div className="col-span-2 flex items-center gap-1 md:col-span-1 md:col-start-4 md:row-start-1">
        <Link href={href} target="_blank" rel="noopener" className={action + " px-2"}>
          <Eye size={16} /> Preview
        </Link>
        <button onClick={onShare} className={action + " border border-zinc-300 px-3 text-zinc-900"}>
          <Share2 size={15} /> Share
        </button>
        <Link href={"/templates/" + card.template_id + "?editId=" + card.id}
          className={action + " ml-auto"} title="Edit" aria-label={"Edit " + title}><PenLine size={16} /></Link>
        <button onClick={onDelete} className={action + " hover:bg-red-50 hover:text-red-700"}
          title="Delete" aria-label={"Delete " + title}><Trash2 size={16} /></button>
      </div>
    </li>
  );
}

function DeleteDialog({ letter, userId, close, onDeleted }: {
  letter: Letter;
  userId: string;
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
      if (await deleteCard(letter.card.id, userId)) {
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
      onCancel={event => busy ? event.preventDefault() : close()}
      className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-2xl bg-white p-6 text-zinc-900 shadow-xl backdrop:bg-zinc-950/40">
      <h2 id="delete-title" className="font-sans text-lg font-semibold break-words">Delete “{letter.title}”?</h2>
      <p id="delete-description" className="mt-2 text-sm leading-6 text-zinc-600">
        The shared link will stop working. You can’t undo this.
      </p>
      {failed && <p role="alert" className="mt-3 text-sm text-red-700">Couldn’t delete this item. Please try again.</p>}
      <div className="mt-6 flex justify-end gap-3">
        <button disabled={busy} onClick={close} className={action + " px-3"}>Cancel</button>
        <button disabled={busy} onClick={confirm}
          className="rounded-lg bg-red-700 px-4 text-sm font-medium text-white hover:bg-red-800 disabled:opacity-60">
          {busy ? "Deleting…" : "Delete"}
        </button>
      </div>
    </dialog>
  );
}
