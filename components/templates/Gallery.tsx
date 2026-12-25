"use client";

import { Suspense, useEffect, useRef, useState, useSyncExternalStore } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ChevronDown, Search, X } from "lucide-react";
import Navbar from "@/components/Navbar";
import TemplateCard from "@/components/templates/TemplateCard";
import TemplateCover from "@/components/templates/TemplateCover";
import { FALLBACK_FEATURED, currentOccasion, occasionCountdown, upcomingOccasions } from "@/lib/occasions";
import { getTemplateById, templates } from "@/lib/templates";
import { CATEGORIES, type Template } from "@/lib/types";
import { cn } from "@/lib/utils";

// The preview brings the whole card renderer with it, so it loads on first use.
const TemplatePreviewModal = dynamic(() => import("@/components/templates/TemplatePreviewModal"), { ssr: false });

/**
 * What the calendar says, read on the client only: this page is prerendered,
 * so a date read while rendering would be the build date. The snapshot is a
 * JSON string because `getSnapshot` must return a stable value, and "" on the
 * server means "not known yet".
 */
interface Season {
  id: string;
  countdown: string;
  next: { id: string; name: string; when: string }[];
}
const noSubscribe = () => () => {};
const onServer = () => "";
function clientSeason(): string {
  const now = currentOccasion();
  const id = now?.occasion.templateId ?? FALLBACK_FEATURED;
  const season: Season = {
    id,
    countdown: now ? occasionCountdown(now) : "",
    next: upcomingOccasions(new Date(), 4)
      .filter(({ occasion }) => occasion.templateId !== id)
      .slice(0, 3)
      .map((found) => ({
        id: found.occasion.templateId,
        name: found.occasion.name,
        when: occasionCountdown(found).slice(found.occasion.name.length + 1),
      })),
  };
  return JSON.stringify(season);
}

/**
 * The filters live in the URL, so a filtered gallery can be shared and is
 * still there on Back. Read through an external store rather than
 * `useSearchParams`, which would drop the whole page out of prerendering.
 */
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());
function subscribeSearch(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("popstate", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("popstate", listener);
  };
}
const clientSearch = () => window.location.search;

function writeSearch(changes: Record<string, string>) {
  const params = new URLSearchParams(window.location.search);
  for (const [key, value] of Object.entries(changes)) {
    if (value) params.set(key, value);
    else params.delete(key);
  }
  const search = params.toString();
  window.history.replaceState(null, "", window.location.pathname + (search ? `?${search}` : ""));
  notify();
}

/** Tells the store when Next itself changes the URL, e.g. the nav's own link. */
function SearchSync({ onChange }: { onChange: (search: string) => void }) {
  const search = useSearchParams().toString();
  useEffect(() => {
    notify();
    onChange(search);
  }, [search, onChange]);
  return null;
}

const RECIPIENTS = ["Partner", "Friend", "Family", "Spouse"];

const CATEGORY_ORDER = CATEGORIES.map(({ id }) => id);
/** Categories sit together, in the order of the filter chips. */
const ORDERED = [...templates].sort(
  (a, b) => CATEGORY_ORDER.indexOf(a.category) - CATEGORY_ORDER.indexOf(b.category),
);

/**
 * Two cards a row, four on a wide screen. An odd one out leads at double
 * width, so rows end full: in fours it is two rows tall as well, which takes
 * the place of four cards.
 */
function Cards({ letters, half, onPreview }: {
  letters: Template[];
  /** Half the page on a wide screen, so still two a row there. */
  half?: boolean;
  onPreview: (template: Template) => void;
}) {
  const alone = letters.length === 1;
  const odd = letters.length % 2 === 1;
  // Three in a row of four is already as full as it gets.
  const tall = !half && !alone && letters.length % 4 === 1;

  return (
    <ul className={cn("grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-6", !half && "md:grid-cols-4")}>
      {letters.map((template, index) => {
        const lead = odd && index === 0;
        return (
          <TemplateCard key={template.id} template={template} onPreview={onPreview} lead={lead}
            className={cn(lead && "col-span-2", lead && (tall ? "md:row-span-2" : !alone && !half && "md:col-span-1"))}
            // Alone, it is as tall as the smaller cards beside it.
            coverClassName={cn(lead && "aspect-[3/2] sm:aspect-[2/1]",
              lead && (tall ? "md:aspect-auto md:flex-1" : alone ? "md:aspect-[25/9]" : "md:aspect-[4/3]"))} />
        );
      })}
    </ul>
  );
}

export default function Gallery() {
  const [preview, setPreview] = useState<Template | null>(null);
  const results = useRef<HTMLDivElement>(null);

  const search = useSyncExternalStore(subscribeSearch, clientSearch, onServer);
  const params = new URLSearchParams(search);
  const category = CATEGORIES.find(({ id }) => id === params.get("category"))?.id ?? "";
  const recipient = RECIPIENTS.find((name) => name === params.get("for")) ?? "";
  // What is being typed, ahead of the URL. Null until the visitor types.
  const [typed, setTyped] = useState<string | null>(null);
  const query = typed ?? params.get("q") ?? "";

  useEffect(() => {
    if (typed === null) return;
    // Browsers limit how often the URL may be rewritten, so not on every key.
    const timer = setTimeout(() => writeSearch({ q: typed.trim() }), 300);
    return () => clearTimeout(timer);
  }, [typed]);

  // Stable, so the sync effect only runs when the URL really changes.
  const [syncTyped] = useState(() => (next: string) => {
    if (!next) setTyped(null);
  });

  const term = query.trim().toLowerCase();
  const isFiltered = Boolean(term || category || recipient);
  const matches = ORDERED.filter((template) =>
    (!category || template.category === category) &&
    (!recipient || template.tags?.includes(recipient)) &&
    (!term || [template.name, template.description, ...(template.tags ?? [])].some((text) => text.toLowerCase().includes(term))));

  const seasonKey = useSyncExternalStore(noSubscribe, clientSeason, onServer);
  const season = seasonKey ? (JSON.parse(seasonKey) as Season) : null;
  const featured = getTemplateById(season?.id ?? FALLBACK_FEATURED);

  const shown = isFiltered ? matches : matches.filter(({ id }) => id !== featured?.id);
  // By feeling, which also keeps apart letters that share an opening.
  const feelings = CATEGORIES
    .map(({ id, name, description }) => ({ id, name, description, letters: shown.filter((template) => template.category === id) }))
    .filter(({ letters }) => letters.length);

  /** Set a filter, and bring the results back into view if they moved away. */
  function choose(changes: Record<string, string>) {
    writeSearch(changes);
    requestAnimationFrame(() => {
      if (results.current && results.current.getBoundingClientRect().top < 0) {
        results.current.scrollIntoView({ block: "start" });
      }
    });
  }
  function clearFilters() {
    setTyped(null);
    choose({ q: "", category: "", for: "" });
  }

  return (
    <main className="ll-workspace relative min-h-screen">
      <Navbar />
      <Suspense fallback={null}><SearchSync onChange={syncTyped} /></Suspense>
      {preview && <TemplatePreviewModal template={preview} onClose={() => setPreview(null)} />}

      <div className="mx-auto max-w-[1200px] px-4 pt-24 pb-20 sm:px-8 md:pt-32">
        <h1 className="font-valty text-4xl leading-[1.05] text-balance sm:text-6xl">
          Find the perfect <span className="text-(--ll-rose-600)">words</span>
        </h1>
        <p className="mt-2 max-w-xl text-[17px] leading-relaxed text-(--ll-ink-700)">
          Pick a letter, make it yours, and send it as a link. It opens with a small scene they play before they read your words.
        </p>

        {featured && !isFiltered && (
          <section aria-labelledby="featured-title" className="mt-7 md:mt-9">
            <div className="grid overflow-hidden rounded-2xl bg-white lg:grid-cols-[3fr_2fr]">
              {season
                ? <TemplateCover template={featured} priority sizes="(min-width:1024px) 690px, 94vw" className="aspect-[3/2] sm:aspect-[2/1] lg:aspect-[16/10]" />
                : <div className="aspect-[3/2] bg-(--ll-rose-100) sm:aspect-[2/1] lg:aspect-[16/10]" />}
              {/* Until the date is known this only holds its space. */}
              <div className={cn("flex flex-col justify-center p-6 sm:p-9 lg:p-10", !season && "invisible")}>
                <h2 id="featured-title" className="font-valty text-4xl leading-[1.05] text-balance sm:text-5xl">{featured.name}</h2>
                {season?.countdown && <p className="mt-3 font-semibold text-[#a41f51]">{season.countdown}</p>}
                <p className="mt-2 text-[17px] leading-relaxed text-pretty text-(--ll-ink-700)">{featured.description}</p>
                <div className="mt-6 flex flex-wrap items-center gap-3">
                  <Link href={`/templates/${featured.id}`} className="ll-btn ll-btn-primary">Use template</Link>
                  <button type="button" onClick={() => setPreview(featured)}
                    className="h-12 cursor-pointer rounded-full px-5 font-medium text-[#a41f51] transition-colors duration-200 hover:bg-(--ll-rose-100)">
                    Preview
                  </button>
                </div>
              </div>
            </div>
            <div className="mt-3 flex min-h-11 flex-wrap items-center gap-x-7 text-[15px]">
              {!!season?.next.length && <>
                <h3 className="font-sans! w-full pt-1 font-semibold sm:w-auto sm:pt-0">Coming up</h3>
                {season.next.map(({ id, name, when }) => (
                  <Link key={id} href={`/templates/${id}`} className="group inline-flex min-h-11 items-center gap-1.5 text-(--ll-ink-700)">
                    <span className="font-medium text-[#a41f51] underline-offset-4 group-hover:underline">{name}</span> {when}
                  </Link>
                ))}
              </>}
            </div>
          </section>
        )}

        {/* One sticky row on desktop. Below that only the chips stick, so the
            filters never take more than a strip of a phone screen. */}
        <div className="mt-6 flex-wrap items-center gap-3 max-xl:contents xl:sticky xl:top-21 xl:z-30 xl:-mx-3 xl:flex xl:flex-nowrap xl:bg-(--ll-blush-50) xl:px-3 xl:py-3 xl:shadow-[0_-0.75rem_0_var(--ll-blush-50)]">
          <div className="flex min-w-0 items-center gap-2 max-xl:mt-6 xl:contents">
            <div className="relative min-w-0 flex-1 xl:max-w-72">
              <Search size={18} aria-hidden className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-[#6b6065]" />
              <input
                type="text"
                inputMode="search"
                enterKeyHint="search"
                aria-label="Search templates"
                placeholder="Search templates"
                value={query}
                onChange={(event) => setTyped(event.target.value)}
                className="h-11 w-full rounded-full border pr-11 pl-11 text-base"
              />
              {query && (
                <button type="button" aria-label="Clear search" onClick={() => setTyped("")}
                  className="absolute top-0 right-0 grid size-11 cursor-pointer place-items-center rounded-full text-[#6b6065] hover:text-(--ll-ink-900)">
                  <X size={16} aria-hidden />
                </button>
              )}
            </div>
            <div className="relative shrink-0 xl:order-last">
              <select aria-label="Who is it for?" value={recipient} onChange={(event) => choose({ for: event.target.value })}
                className="h-11 cursor-pointer appearance-none rounded-full border border-[#dccbd2] bg-white pr-9 pl-4 text-base font-medium sm:text-sm">
                <option value="">For anyone</option>
                {RECIPIENTS.map((name) => <option key={name} value={name}>{name}</option>)}
              </select>
              <ChevronDown size={16} aria-hidden className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-[#6b6065]" />
            </div>
          </div>
          <div role="group" aria-label="Filter by feeling"
            className="flex min-w-0 gap-1 [scrollbar-width:none] max-xl:sticky max-xl:top-18 max-xl:z-30 max-xl:-mx-4 max-xl:mt-3 max-xl:shadow-[0_-0.75rem_0_var(--ll-blush-50)] max-xl:overflow-x-auto max-xl:overscroll-x-contain max-xl:bg-(--ll-blush-50) max-xl:px-4 max-xl:py-2 sm:max-xl:-mx-8 sm:max-xl:px-8 md:max-xl:top-21 xl:flex-1 xl:justify-center">
            {[{ id: "", name: "All" }, ...CATEGORIES].map(({ id, name }) => (
              <button key={id} type="button" aria-pressed={category === id} onClick={() => choose({ category: id })}
                className="h-11 shrink-0 cursor-pointer rounded-full px-3.5 text-sm font-medium text-(--ll-ink-700) transition-colors duration-200 hover:text-[#a41f51] focus-visible:outline-offset-[-2px]! aria-pressed:bg-white aria-pressed:font-semibold aria-pressed:text-[#be245a] aria-pressed:shadow-(--ll-shadow-sm)">
                {name}
              </button>
            ))}
          </div>
        </div>

        <div ref={results} className="scroll-mt-34 md:scroll-mt-40">
          <div className={cn("flex items-center gap-3 text-[15px] text-(--ll-ink-700)", isFiltered && "mt-3")}>
            <p role="status" className={isFiltered ? undefined : "sr-only"}>
              {matches.length} {matches.length === 1 ? "template" : "templates"}
            </p>
            {isFiltered && matches.length > 0 && (
              <button type="button" onClick={clearFilters}
                className="h-11 cursor-pointer px-1 font-medium text-[#a41f51] underline underline-offset-4">Clear filters</button>
            )}
          </div>

          {isFiltered && matches.length > 0 && (
            <section aria-labelledby="results-title" className="mt-4">
              <h2 id="results-title" className="sr-only">Matching letters</h2>
              <Cards letters={matches} onPreview={setPreview} />
            </section>
          )}

          {/* The feelings with only a letter or two share a row on a wide screen. */}
          {!isFiltered && (
            <div className="mt-8 grid grid-cols-1 gap-x-6 gap-y-14 md:mt-10 md:grid-cols-2">
              {feelings.map(({ id, name, description, letters }) => {
                const half = letters.length <= 2;
                return (
                  <section key={id} aria-labelledby={`feeling-${id}`} className={cn("min-w-0", !half && "md:col-span-2")}>
                    <h2 id={`feeling-${id}`} className="font-valty text-3xl leading-tight sm:text-4xl">{name}</h2>
                    <p className="mt-1 mb-5 text-[17px] leading-relaxed text-(--ll-ink-700)">{description}</p>
                    <Cards letters={letters} half={half} onPreview={setPreview} />
                  </section>
                );
              })}
            </div>
          )}

          {!matches.length && (
            <div className="py-20 text-center">
              <h2 className="font-valty text-3xl">No letter for that yet</h2>
              <p className="mx-auto mt-2 max-w-md text-(--ll-ink-700)">
                Try another word or feeling, or start from Love Letter and make it your own.
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                <button type="button" onClick={clearFilters} className="ll-btn ll-btn-primary cursor-pointer">Clear filters</button>
                <Link href="/templates/love-letter" className="ll-btn ll-btn-secondary">Open Love Letter</Link>
              </div>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
