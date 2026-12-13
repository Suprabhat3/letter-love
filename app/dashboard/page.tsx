"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowUpDown, ChevronDown, Eye, Grid2X2, Heart, List, LogOut, Mail, MailOpen,
  PenLine, Plus, Search, Share2, Sprout, Trash2, UserRound,
} from "lucide-react";
import ShareModal from "@/components/ShareModal";
import LetterLoveLogo from "@/components/LetterLoveLogo";
import { useAuth } from "@/lib/auth-context";
import { deleteCard, getUserCards, getShareUrl } from "@/lib/supabase";
import { getTemplateById } from "@/lib/templates";
import type { SharedCard } from "@/lib/types";
import { readCardContent, readCardStyle } from "@/lib/cardStyle";
import { hashString } from "@/lib/rand";
import { readReactionCounts } from "@/lib/reactions";
import { cn, timeAgo } from "@/lib/utils";

const primary = "inline-flex items-center justify-center gap-2 rounded-lg bg-zinc-900 px-4 h-11 text-sm font-medium text-white hover:bg-zinc-700";
const action = "inline-flex items-center justify-center gap-2 rounded-lg h-10 min-w-10 text-sm font-medium text-zinc-600 hover:text-zinc-950 hover:bg-zinc-100";
const filters = ["All", "Unopened", "Opened", "Replied"] as const;
const views = [
  { id: "cards", label: "Card view", icon: Grid2X2 },
  { id: "list", label: "List view", icon: List },
] as const;
type View = typeof views[number]["id"];
const viewKey = "letterlove:dashboard-view";

function savedView(): View {
  try {
    return localStorage.getItem(viewKey) === "list" ? "list" : "cards";
  } catch {
    return "cards";
  }
}

function describe(card: SharedCard) {
  const content = readCardContent(card.data);
  const garden = card.template_id === "wish-garden";
  const template = getTemplateById(card.template_id);
  const name = garden ? content.gardenName : content.recipientName;
  const title = name?.trim() || template?.name || "Untitled letter";
  const excerpt = content.message || content.reason || template?.name;
  // The OG response is cached for an hour. Refresh on visual edits without
  // putting names or the letter body in the URL, or invalidating on opens.
  const { scene, palette, themeId } = readCardStyle(card.data);
  const version = hashString(JSON.stringify([
    card.template_id, name, content.senderName, content.age, content.years, scene, palette, themeId,
  ]));
  return {
    card, garden, title, excerpt, template: template?.name,
    cover: `/share/${card.id}/opengraph-image?v=${version}`,
    paper: template?.colors.secondary,
    search: [title, excerpt, template?.name, content.recipientName].join(" ").toLowerCase(),
  };
}

type Letter = ReturnType<typeof describe>;

export default function DashboardPage() {
  const router = useRouter();
  const { user, loading } = useAuth();
  useEffect(() => {
    if (!loading && !user) router.replace("/auth");
  }, [user, loading, router]);

  if (loading || !user) return <main className="p-16 text-center" role="status">Loading letters…</main>;

  const name = [user.user_metadata.full_name, user.user_metadata.name]
    .find(value => typeof value === "string" && value.trim())?.trim();

  return (
    <main className="min-h-dvh bg-white font-sans text-zinc-900 selection:bg-rose-100 [&_button]:cursor-pointer [&_:focus-visible]:outline-2 [&_:focus-visible]:outline-offset-2 [&_:focus-visible]:outline-rose-700">
      <Collection key={user.id} userId={user.id} name={name} email={user.email} />
    </main>
  );
}

function ProfileMenu({ name, email }: { name?: string; email?: string }) {
  const { signOut } = useAuth();
  const [open, setOpen] = useState(false);
  const container = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;

    function dismissOutside(event: Event) {
      if (event.target instanceof Node && !container.current?.contains(event.target)) {
        setOpen(false);
      }
    }

    document.addEventListener("pointerdown", dismissOutside);
    document.addEventListener("focusin", dismissOutside);
    return () => {
      document.removeEventListener("pointerdown", dismissOutside);
      document.removeEventListener("focusin", dismissOutside);
    };
  }, [open]);

  return (
    <div ref={container} className="relative" onKeyDown={event => {
      if (open && event.key === "Escape") {
        setOpen(false);
        trigger.current?.focus();
      }
    }}>
      <button
        ref={trigger}
        aria-label="Profile"
        aria-expanded={open}
        aria-controls="dashboard-profile"
        onClick={() => setOpen(value => !value)}
        className="grid size-11 place-items-center rounded-full bg-rose-50 text-rose-700 transition-colors hover:bg-rose-100 aria-expanded:bg-rose-100"
      >
        <UserRound size={21} strokeWidth={1.8} />
      </button>
      <div
        id="dashboard-profile"
        hidden={!open}
        className="absolute top-full right-0 z-10 mt-3 w-64 max-w-[calc(100vw-4rem)] rounded-2xl border border-zinc-200 bg-white p-2 text-sm shadow-lg shadow-zinc-900/10"
      >
        <div className="mb-1 border-b border-zinc-100 px-3 py-3 wrap-anywhere">
          <p className="font-semibold">{name || "My account"}</p>
          {email && <p className="mt-1 text-zinc-600">{email}</p>}
        </div>
        <button
          onClick={() => signOut()}
          className="flex h-11 w-full items-center gap-2 rounded-xl px-3 font-medium text-zinc-700 transition-colors hover:bg-rose-50 hover:text-rose-700"
        >
          <LogOut size={16} /> Sign out
        </button>
      </div>
    </div>
  );
}

function Collection({ userId, name, email }: { userId: string; name?: string; email?: string }) {
  const firstName = name?.split(/\s+/)[0];
  const [cards, setCards] = useState<SharedCard[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<typeof filters[number]>("All");
  const [sort, setSort] = useState("newest");
  const [view, setView] = useState<View>(savedView);
  const [sharing, setSharing] = useState<Letter | null>(null);
  const [removing, setRemoving] = useState<Letter | null>(null);

  function changeView(next: View) {
    setView(next);
    try {
      localStorage.setItem(viewKey, next);
    } catch {
      // The switch still works when browser storage is disabled.
    }
  }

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
    <section className="mx-auto max-w-6xl px-4 pt-3 pb-8 sm:px-8 sm:pt-4">
      <header className="relative z-20 mb-5 sm:-mx-4 sm:mb-6">
        <nav aria-label="Dashboard" className="glass-panel grid grid-cols-[1fr_auto] items-center gap-2 rounded-2xl px-3 py-2 min-[26rem]:grid-cols-[auto_minmax(0,1fr)_auto] sm:grid-cols-[1fr_minmax(0,2fr)_1fr] sm:gap-4 sm:px-5 sm:py-3">
          <div className="justify-self-start">
            <LetterLoveLogo />
          </div>
          {!!cards?.length && (
            <label className="relative col-span-full row-start-2 w-full max-w-md justify-self-center min-[26rem]:col-span-1 min-[26rem]:col-start-2 min-[26rem]:row-start-1">
              <Search size={17} className="pointer-events-none absolute top-3 left-3 text-zinc-500" />
              <input type="search" aria-label="Search letters by name, message or template"
                placeholder="Search letters" value={query} onChange={e => setQuery(e.target.value)}
                className="h-10 w-full rounded-xl border border-zinc-200 bg-zinc-50 pr-3 pl-10 text-base placeholder:text-zinc-500 focus:bg-white sm:text-sm" />
            </label>
          )}
          <div className="col-start-2 row-start-1 justify-self-end min-[26rem]:col-start-3">
            <ProfileMenu name={name} email={email} />
          </div>
        </nav>
      </header>
      <p className="truncate text-sm text-zinc-600">
        {firstName ? `Welcome, ${firstName}!` : "Welcome!"}
      </p>
      <div className="flex items-center justify-between gap-2">
        <h1 className="font-valty text-4xl leading-tight text-[var(--ll-ink-900)] sm:text-5xl">
          My <span className="text-[var(--ll-rose-600)]">letters</span>
        </h1>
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
          <h2 className="mt-5 font-valty text-3xl text-[var(--ll-ink-900)]">Write your first letter</h2>
          <p className="mt-2 mb-6 text-sm text-zinc-600">Choose a template, add your message and share a link.</p>
          <Link href="/templates" className={primary}>Browse templates</Link>
        </div>
      ) : (
        <>
          <p className="mt-1 text-sm leading-5 text-zinc-600 tabular-nums">
            {opens} {opens === 1 ? "open" : "opens"} · {recipients} {recipients === 1 ? "recipient" : "recipients"} · {recent} created in the last 7 days
          </p>
          <div className="mt-3 flex items-center gap-2 border-b border-zinc-200 sm:gap-3">
            <div role="group" aria-label="Filter letters" className="mr-auto hidden gap-3 min-[26rem]:flex sm:gap-5 md:gap-7">
              {filters.map(label => (
                <button key={label} aria-pressed={filter === label} onClick={() => setFilter(label)}
                  className="flex min-h-13 items-center gap-1.5 border-b-2 border-transparent text-xs font-medium text-zinc-600 hover:text-zinc-950 aria-pressed:border-rose-600 aria-pressed:text-rose-700 sm:text-sm">
                  {label}<span className={label === "All" ? "tabular-nums" : "hidden tabular-nums md:inline"}>{groups[label].length}</span>
                </button>
              ))}
            </div>
            <select aria-label="Filter letters" value={filter}
              onChange={e => setFilter(e.target.value as typeof filter)}
              className="mr-auto h-10 min-w-0 bg-white text-sm font-medium text-rose-700 min-[26rem]:hidden">
              {filters.map(label => (
                <option key={label} value={label}>{label} ({groups[label].length})</option>
              ))}
            </select>
            <label className="relative my-1.5 flex">
              <ArrowUpDown size={16} className="pointer-events-none absolute top-3 left-3" />
              <select aria-label="Sort letters" value={sort} onChange={e => setSort(e.target.value)}
                className="h-10 w-10 cursor-pointer appearance-none rounded-lg border border-zinc-300 bg-white pl-10 text-sm hover:border-zinc-400 sm:w-auto sm:pr-8 sm:pl-9">
                <option value="newest">Newest</option>
                <option value="oldest">Oldest</option>
                <option value="name">Name A–Z</option>
              </select>
              <ChevronDown size={15} className="pointer-events-none absolute top-3 right-2 hidden sm:block" />
            </label>
            <div role="group" aria-label="Letter view" className="flex rounded-lg bg-zinc-100 p-0.5">
              {views.map(({ id, label, icon: Icon }) => (
                <button key={id} aria-pressed={view === id} aria-label={label} title={label}
                  onClick={() => changeView(id)}
                  className="grid h-9 w-10 place-items-center rounded-md text-zinc-600 transition-colors hover:text-zinc-950 aria-pressed:bg-white aria-pressed:text-rose-700 aria-pressed:shadow-sm">
                  <Icon size={18} />
                </button>
              ))}
            </div>
          </div>
          <p role="status" className="sr-only">{visible.length} results</p>
          {visible.length ? (
            <ul className={view === "cards"
              ? "mt-4 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:gap-6"
              : "divide-y divide-zinc-200 border-b border-zinc-200"}>
              {visible.map(letter => (
                <LetterItem key={letter.card.id} letter={letter} view={view}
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

function LetterCover({ letter }: { letter: Letter }) {
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  const Icon = letter.garden ? Sprout : Mail;

  return (
    <div className="relative aspect-[1200/630] overflow-hidden rounded-t-[15px] bg-zinc-100">
      {state !== "ready" && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-zinc-700"
          style={{ backgroundColor: letter.paper && letter.paper + "55" }}>
          <Icon size={34} strokeWidth={1.4} className={state === "loading" ? "motion-safe:animate-pulse" : ""} />
          {state === "failed" && <span className="text-sm font-medium">{letter.template || "Letter"}</span>}
        </div>
      )}
      {state !== "failed" && (
        <Image unoptimized loading="lazy" alt="" src={letter.cover} width={1200} height={630}
          onLoad={() => setState("ready")} onError={() => setState("failed")}
          className="relative h-full w-full object-contain opacity-0 motion-safe:transition-opacity motion-safe:duration-200 data-[ready=true]:opacity-100"
          data-ready={state === "ready"} />
      )}
    </div>
  );
}

function LetterItem({ letter, view, onShare, onDelete }: {
  letter: Letter;
  view: View;
  onShare: () => void;
  onDelete: () => void;
}) {
  const { card, title, garden, excerpt } = letter;
  const isCard = view === "cards";
  const href = "/share/" + card.id;
  const date = new Date(card.created_at);
  const created = (
    <time dateTime={card.created_at} title={date.toLocaleString()}
      className="shrink-0 text-right text-xs text-zinc-600 tabular-nums lg:col-start-3 lg:row-start-1">
      {date.toLocaleDateString(undefined, { month: "short", day: "numeric",
        year: date.getFullYear() === new Date().getFullYear() ? undefined : "numeric" })}
    </time>
  );
  const Icon = garden ? Sprout : card.view_count ? MailOpen : Mail;

  return (
    <li className={isCard
      ? "flex min-w-0 flex-col rounded-2xl border border-zinc-200 bg-white transition-colors hover:border-zinc-300 focus-within:border-zinc-400"
      : "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 py-4 lg:grid-cols-[minmax(0,1fr)_11rem_5rem_auto] lg:py-5"}>
      {isCard ? (
        <Link href={href} target="_blank" rel="noopener" aria-label={"Preview " + title}
          className="group rounded-t-2xl">
          <LetterCover key={letter.cover} letter={letter} />
          <div className="flex items-baseline justify-between gap-3 px-4 pt-4">
            <h2 title={title} className="truncate font-sans! text-lg font-semibold tracking-tight group-hover:text-rose-700">
              {title}
            </h2>
            {created}
          </div>
          <p className="truncate px-4 text-sm text-zinc-600">
            {letter.template !== title && letter.template ? letter.template : garden ? "Wish Garden" : "Letter"}
          </p>
        </Link>
      ) : (
        <>
          <Link href={href} target="_blank" rel="noopener" aria-label={"Preview " + title}
            className="group flex min-w-0 items-center gap-3 rounded-md">
            <Icon size={23} strokeWidth={1.6} className={garden ? "shrink-0 text-emerald-700" : card.view_count ? "shrink-0 text-zinc-500" : "shrink-0 text-rose-600"} />
            <div className="min-w-0">
              <p className="truncate text-[15px] font-semibold group-hover:underline underline-offset-4">{title}{letter.template && letter.template !== title && <span className="ml-2 text-xs font-normal text-zinc-600">{letter.template}</span>}</p>
              {excerpt && excerpt !== title && <p className="mt-1 truncate text-sm text-zinc-600">{excerpt}</p>}
            </div>
          </Link>
          {created}
        </>
      )}
      <div className={isCard ? "flex-1 px-4 pt-2 pb-3" : "col-span-2 lg:col-span-1 lg:col-start-2 lg:row-start-1"}>
        <LetterActivity letter={letter} />
      </div>
      <div className={isCard
        ? "flex items-center border-t border-zinc-100 px-2 py-2 lg:gap-1"
        : "col-span-2 flex items-center gap-1 lg:col-span-1 lg:col-start-4 lg:row-start-1"}>
        <Link href={href} target="_blank" rel="noopener" className={action + " px-2"}>
          <Eye size={16} /> Preview
        </Link>
        <button onClick={onShare} aria-label={"Share " + title} className={cn(action, isCard
          ? "bg-rose-50 px-2 text-rose-700 hover:bg-rose-100 hover:text-rose-800 lg:px-3"
          : "border border-zinc-300 px-3 text-zinc-900")}>
          <Share2 size={15} /> Share
        </button>
        <Link href={"/templates/" + card.template_id + "?editId=" + card.id}
          className={action + " ml-auto"} title="Edit" aria-label={"Edit " + title}><PenLine size={16} /></Link>
        <button onClick={onDelete} className={cn(action, "hover:bg-red-50 hover:text-red-700")}
          title="Delete" aria-label={"Delete " + title}><Trash2 size={16} /></button>
      </div>
    </li>
  );
}

function LetterActivity({ letter }: { letter: Letter }) {
  const { card, title, garden } = letter;
  const opens = card.view_count ?? 0;
  const people = card.unique_view_count ?? 0;
  const replies = card.reply_count ?? 0;
  const reactions = Object.entries(readReactionCounts(card.reaction_counts))
    .filter(([, count]) => (count ?? 0) > 0);
  const reminder = garden ? "Come plant a wish in my New Year garden 🌱 " : "Maine tumhare liye kuch likha hai 💌 ";

  return (
      <div className="flex min-h-8 flex-wrap items-center gap-x-2 gap-y-1 text-xs text-zinc-600">
        {opens ? (
          <>
            <span className="inline-flex items-center gap-1.5 font-medium text-emerald-800">
              <MailOpen size={14} />{opens} {opens === 1 ? "open" : "opens"}{people > 1 && " · " + people + " people"}
            </span>
            {card.last_viewed_at && <span>Last opened {timeAgo(card.last_viewed_at)}</span>}
          </>
        ) : (
          <>
            <span className="inline-flex items-center gap-1.5 font-medium"><Mail size={14} />Unopened</span>
            <a href={"https://wa.me/?text=" + encodeURIComponent(reminder + getShareUrl(card.id))}
              target="_blank" rel="noopener noreferrer" className="py-2 font-medium underline underline-offset-4 hover:text-zinc-950"
              aria-label={"Remind via WhatsApp for " + title}>Remind</a>
          </>
        )}
        {replies > 0 && <span className="font-medium text-rose-700">{replies} {replies === 1 ? "reply" : "replies"}</span>}
        {reactions.map(([emoji, count]) => <span key={emoji}>{emoji} {count}</span>)}
      </div>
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
      <h2 id="delete-title" className="font-sans! text-lg font-semibold break-words">Delete “{letter.title}”?</h2>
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
