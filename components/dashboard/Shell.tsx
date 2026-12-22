import type { ReactNode } from "react";
import Link from "next/link";
import { Plus, Search } from "lucide-react";
import LetterLoveLogo from "@/components/LetterLoveLogo";
import { cardGrid, listPanel, primary } from "./styles";
import { useView } from "./letters";

interface ShellProps {
  greeting: string;
  profile?: ReactNode;
  /** Absent when there is nothing to search; without `onSearch` it is a placeholder. */
  search?: { value: string; onSearch?: (value: string) => void };
  children: ReactNode;
}

/** The dashboard's frame. Loading and loaded states share it, so nothing jumps. */
export default function Shell({ greeting, profile, search, children }: ShellProps) {
  return (
    <section className="mx-auto max-w-6xl px-4 pt-3 pb-16 sm:px-8 sm:pt-4">
      <header className="relative z-20 mb-7 sm:-mx-4 sm:mb-9">
        <nav aria-label="Dashboard" className="glass-panel grid grid-cols-[1fr_auto] items-center gap-2 rounded-2xl px-3 py-2 min-[30rem]:grid-cols-[auto_minmax(0,1fr)_auto] sm:gap-3 sm:px-5 sm:py-3">
          <div className="justify-self-start">
            <LetterLoveLogo />
          </div>
          {search && (
            <label className="relative col-span-full row-start-2 w-full justify-self-end min-[30rem]:col-span-1 min-[30rem]:max-w-xs min-[30rem]:col-start-2 min-[30rem]:row-start-1">
              <Search size={17} aria-hidden className="pointer-events-none absolute top-3.5 left-4 text-(--ll-ink-500)" />
              <input type="search" aria-label="Search letters by name, message or template"
                placeholder="Search letters" value={search.value} disabled={!search.onSearch}
                onChange={event => search.onSearch?.(event.target.value)}
                className="h-11 w-full rounded-full border pr-4 pl-11 text-base sm:text-sm" />
            </label>
          )}
          <div className="col-start-2 row-start-1 min-h-11 min-w-11 justify-self-end min-[30rem]:col-start-3">
            {profile}
          </div>
        </nav>
      </header>
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
        <div className="min-w-0">
          <p className="truncate text-(--ll-ink-700)">{greeting}</p>
          <h1 className="font-valty text-4xl leading-tight sm:text-5xl">
            My <span className="text-(--ll-rose-600)">letters</span>
          </h1>
        </div>
        <Link className={primary} href="/templates"><Plus size={17} aria-hidden />New letter</Link>
      </div>
      {children}
    </section>
  );
}

const bar = "rounded-full bg-(--ll-rose-100)";

export function CollectionSkeleton() {
  const view = useView();
  return (
    <>
      <p role="status" className="sr-only">Loading your letters</p>
      <div aria-hidden className="motion-safe:animate-pulse">
        <div className={bar + " mt-3 h-4 w-60 max-w-full"} />
        <div className="mt-6 mb-5 flex flex-wrap justify-between gap-3">
          <div className={bar + " h-11 w-full sm:w-80"} />
          <div className={bar + " h-11 w-full sm:w-56"} />
        </div>
        {view === "cards" ? (
          <div className={cardGrid}>
            {Array.from({ length: 6 }, (_, i) => (
              <div key={i} className="overflow-hidden rounded-2xl bg-white shadow-(--ll-shadow-sm)">
                <div className="aspect-[1200/630] bg-(--ll-rose-100)" />
                <div className="p-4">
                  <div className={bar + " h-5 w-2/5"} />
                  <div className={bar + " mt-3 h-3.5 w-3/5"} />
                  <div className={bar + " mt-10 h-9 w-full"} />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className={listPanel}>
            {Array.from({ length: 5 }, (_, i) => (
              <div key={i} className="flex items-center gap-4 py-4">
                <div className="aspect-[1200/630] w-24 shrink-0 rounded-lg bg-(--ll-rose-100)" />
                <div className="flex-1">
                  <div className={bar + " h-4 w-2/5 max-w-40"} />
                  <div className={bar + " mt-2.5 h-3.5 w-4/5 max-w-72"} />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
