"use client";

import {
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { templates } from "@/lib/templates";
import {
  FALLBACK_FEATURED,
  currentOccasion,
  occasionCountdown,
} from "@/lib/occasions";
import { CATEGORIES, TemplateCategory, Template } from "@/lib/types";
import TemplateCard, { illustrationFor } from "@/components/templates/TemplateCard";
import TemplatePreviewModal from "@/components/templates/TemplatePreviewModal";
import Navbar from "@/components/Navbar";
import { Search, X } from "lucide-react";
import Image from "next/image";

/**
 * The upcoming occasion, read on the client only.
 *
 * `useSyncExternalStore` rather than a plain call, for two reasons. This page
 * is prerendered, so a `new Date()` evaluated during render would be the build
 * date — the banner would be permanently stuck on whatever was coming up the
 * day we deployed. And a value that differs between the server HTML and the
 * first client render is a hydration mismatch; the server snapshot returning
 * "" makes the banner render generic first and swap in on the client, which is
 * the one shape React guarantees is safe.
 *
 * The snapshot is a plain string (`"diwali|Diwali in 3 days"`) because
 * `getSnapshot` must return a stable value — handing back a fresh object each
 * call is the classic infinite-loop bug with this hook. It carries the badge
 * copy too, so nothing downstream has to read the clock a second time and
 * risk disagreeing with it.
 */
const NO_SUBSCRIBE = () => () => {};
const serverOccasion = () => "";
function clientOccasion(): string {
  const found = currentOccasion();
  return found
    ? `${found.occasion.templateId}|${occasionCountdown(found)}`
    : "";
}

/** easeOutExpo (easings.net), as the tuple Motion takes. */
const EASE_OUT = [0.16, 1, 0.3, 1] as const;

const RECIPIENTS = [
  { id: "all", label: "Anyone" },
  { id: "Partner", label: "Partner" },
  { id: "Friend", label: "Friend" },
  { id: "Family", label: "Family" },
  { id: "Spouse", label: "Spouse" },
];

/**
 * A filter chip whose active state is one shared, sliding pill.
 *
 * The old chips each animated their own background and a `scale-105`, so
 * changing filter read as one thing shrinking and an unrelated thing growing.
 * A `layoutId` makes it a single element moving between them — which is also
 * the only version of this that survives the chip row wrapping onto two lines,
 * where a measured sliding underline would not.
 */
function FilterChip({
  active,
  onClick,
  layoutId,
  animate,
  children,
  className = "",
  activeTextClassName,
  pillClassName,
  idleClassName,
}: {
  active: boolean;
  onClick: () => void;
  layoutId: string;
  /** False under reduced motion: the pill still moves, just without the tween. */
  animate: boolean;
  children: ReactNode;
  className?: string;
  /** Colour the label takes when selected. The background is the pill's job. */
  activeTextClassName: string;
  /** The travelling background. Deliberately separate from the label colour —
   *  if the button painted its own background too, the pill would have nothing
   *  left to reveal and the slide would be invisible. */
  pillClassName: string;
  idleClassName: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      // `isolate` keeps the pill's negative z-index inside this button rather
      // than letting it fall behind the toolbar's own background.
      className={`relative isolate cursor-pointer rounded-full transition-colors duration-300 ease-out-soft active:scale-[0.96] active:duration-150 ${
        active ? activeTextClassName : idleClassName
      } ${className}`}
    >
      {active &&
        (animate ? (
          <motion.span
            aria-hidden
            layoutId={layoutId}
            className={`absolute inset-0 -z-10 rounded-full ${pillClassName}`}
            transition={{ duration: 0.4, ease: EASE_OUT }}
          />
        ) : (
          <span
            aria-hidden
            className={`absolute inset-0 -z-10 rounded-full ${pillClassName}`}
          />
        ))}
      <span className="relative">{children}</span>
    </button>
  );
}

export default function TemplatesPage() {
  const [activeCategory, setActiveCategory] = useState<
    TemplateCategory | "all"
  >("all");
  const [activeRecipient, setActiveRecipient] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [previewTemplate, setPreviewTemplate] = useState<Template | null>(null);

  const reduceMotion = useReducedMotion();

  const occasionKey = useSyncExternalStore(
    NO_SUBSCRIBE,
    clientOccasion,
    serverOccasion,
  );

  // "Featured This Week" was pinned to `birthday-wish` in JSX, so the gallery
  // said the same thing in the week before Diwali as it did in March.
  const featured = useMemo(() => {
    const [templateId = "", badge = ""] = occasionKey.split("|");
    const template = templates.find(
      (t) => t.id === (templateId || FALLBACK_FEATURED),
    );
    if (!template) return null;
    return { template, badge: badge || "Featured This Week" };
  }, [occasionKey]);

  const filteredTemplates = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return templates.filter((template) => {
      // 1. Filter by Category
      const matchesCategory =
        activeCategory === "all" || template.category === activeCategory;

      // 2. Filter by Recipient (via tags)
      const matchesRecipient =
        activeRecipient === "all" || template.tags?.includes(activeRecipient);

      // 3. Filter by Search Query
      const matchesSearch =
        !query ||
        template.name.toLowerCase().includes(query) ||
        template.description.toLowerCase().includes(query) ||
        template.tags?.some((tag) => tag.toLowerCase().includes(query));

      return matchesCategory && matchesRecipient && matchesSearch;
    });
  }, [activeCategory, activeRecipient, searchQuery]);

  const isFiltered =
    Boolean(searchQuery.trim()) ||
    activeCategory !== "all" ||
    activeRecipient !== "all";

  const gridTemplates = featured && !isFiltered
    ? filteredTemplates.filter(template => template.id !== featured.template.id)
    : filteredTemplates;

  const clearFilters = () => {
    setSearchQuery("");
    setActiveCategory("all");
    setActiveRecipient("all");
  };

  return (
    <main className="ll-workspace relative min-h-screen">
      <Navbar />

      <TemplatePreviewModal
        template={previewTemplate}
        onClose={() => setPreviewTemplate(null)}
      />

      <div className="mx-auto max-w-6xl px-4 pt-26 pb-14 md:px-8 md:pt-30">
        <h1 className="font-valty mb-5 text-center text-4xl leading-tight sm:text-6xl">
          Find the perfect <span className="text-[var(--ll-rose-600)]">words</span>
        </h1>
        <div className="mb-5 space-y-3 bg-[var(--ll-blush-50)] py-2 md:sticky md:top-21 md:z-30">
          <div className="mx-auto flex max-w-2xl items-center gap-2">
            {/* Search */}
            <div className="group relative min-w-0 flex-1">
              <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-5 text-muted-foreground transition-colors group-focus-within:text-primary">
                <Search size={20} />
              </div>
              <input
                type="text"
                aria-label="Search templates"
                placeholder="Search templates"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full rounded-full border border-white/60 bg-white/70 py-3 pr-10 pl-12 text-base font-medium text-foreground transition-[border-color,box-shadow] duration-200 placeholder:text-muted-foreground/60 focus:border-pink-300 focus:ring-4 focus:ring-pink-500/10 focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  aria-label="Clear search"
                  className="absolute top-1/2 right-3 -translate-y-1/2 rounded-full p-2 text-muted-foreground transition-[background-color,transform] duration-200 ease-out-strong hover:bg-black/5 active:scale-[0.94] active:duration-100"
                >
                  <X size={16} />
                </button>
              )}
            </div>

            <select aria-label="Filter by recipient" value={activeRecipient}
              onChange={e => setActiveRecipient(e.target.value)}
              className="h-12 rounded-full border border-[#dccbd2] bg-white px-3 text-sm font-medium">
              {RECIPIENTS.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
            </select>
          </div>

          {/* Primary: category */}
          <div className="flex flex-wrap justify-center gap-1">
            <FilterChip
              active={activeCategory === "all"}
              onClick={() => setActiveCategory("all")}
              layoutId="category-pill"
              animate={!reduceMotion}
              className="px-3 py-2 text-sm font-medium"
              activeTextClassName="text-background"
              pillClassName="bg-foreground shadow-sm"
              idleClassName="bg-white/60 text-foreground/70 hover:bg-white"
            >
              All
            </FilterChip>
            {CATEGORIES.map((category) => (
              <FilterChip
                key={category.id}
                active={activeCategory === category.id}
                onClick={() => setActiveCategory(category.id)}
                layoutId="category-pill"
                animate={!reduceMotion}
                className="flex items-center gap-1.5 px-3 py-2 text-sm font-medium"
                activeTextClassName="text-background"
                pillClassName="bg-foreground shadow-md"
                idleClassName="bg-white/60 text-foreground/70 hover:bg-white"
              >
                {category.name}
              </FilterChip>
            ))}
          </div>
        </div>

        {featured && !isFiltered && (
          <section className="mb-6 grid items-center overflow-hidden rounded-2xl bg-white sm:grid-cols-[40%_1fr]">
            <div className="relative h-32 sm:h-full sm:min-h-52">
              <Image src={illustrationFor(featured.template.id)} alt="" fill priority sizes="(max-width:640px) 100vw, 440px" className="object-cover" />
            </div>
            <div className="p-5 sm:px-9 sm:py-6">
              <h2 className="font-valty text-3xl sm:text-4xl">{featured.template.name}</h2>
              <p className="mt-1 text-sm leading-relaxed text-[var(--ll-ink-700)]">
                {occasionKey && featured.badge + " · "}{featured.template.description}
              </p>
              <div className="mt-4 flex flex-wrap items-center gap-5">
                <Link href={`/templates/${featured.template.id}`} className="ll-btn ll-btn-primary">Use template</Link>
                <button type="button" className="py-2 font-medium text-[#a41f51] underline-offset-4 hover:underline"
                  onClick={() => setPreviewTemplate(featured.template)}>Preview</button>
              </div>
            </div>
          </section>
        )}

        {/* What the filters actually did. Announced, because for a screen
            reader the grid silently reshuffling is the whole feedback. */}
        <div
          aria-live="polite"
          className="mb-4 flex items-center gap-3 text-sm text-muted-foreground"
        >
          <span>
            {gridTemplates.length}{" "}
            {featured && !isFiltered && "more "}{gridTemplates.length === 1 ? "template" : "templates"}
          </span>
          {isFiltered && (
            <button
              type="button"
              onClick={clearFilters}
              className="rounded-full px-2 py-0.5 font-medium text-primary underline decoration-primary/30 underline-offset-4 transition-colors hover:decoration-primary"
            >
              Clear filters
            </button>
          )}
        </div>

        {/* The grid.
            `AnimatePresence` + each card's `layout` is what turns a filter
            change from a teleport into a rearrangement — the cards that survive
            the filter slide to their new slots while the rest fade out. */}
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          <AnimatePresence mode="popLayout" initial={false}>
            {gridTemplates.map((template, index) => (
              <TemplateCard
                key={template.id}
                template={template}
                index={index}
                onQuickView={setPreviewTemplate}
              />
            ))}
          </AnimatePresence>
        </div>

        {/* Empty state */}
        {filteredTemplates.length === 0 && (
          <div className="ll-rise-in rounded-3xl border border-white/30 bg-white/20 py-20 text-center backdrop-blur-sm">
            <Search className="mx-auto mb-4" />
            <h3 className="mb-2 text-xl font-bold text-foreground">
              No templates found
            </h3>
            <p className="text-muted-foreground">
              Try adjusting your search or category filter.
            </p>
            <button
              type="button"
              onClick={clearFilters}
              className="mt-6 font-medium text-primary hover:underline"
            >
              Clear all filters
            </button>
          </div>
        )}

      </div>
    </main>
  );
}
