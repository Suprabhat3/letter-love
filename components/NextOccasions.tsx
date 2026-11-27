"use client";

import Link from "next/link";
import { useSyncExternalStore, type CSSProperties } from "react";
import ArtBand from "@/components/chapters/ArtBand";
import { upcomingOccasions } from "@/lib/occasions";
import { getTemplateById } from "@/lib/templates";

/**
 * Chapter 4, "The next reason to write" (dusk). The next few occasions from
 * lib/occasions.ts hang as envelopes on a clothesline strung between the two
 * posts in the painting. Each one opens its template.
 *
 * The line is tied to the hooks in public/ch4-dusk.webp. Their positions are
 * in art pixels (the art is 1030 px tall), and globals.css turns them into
 * screen positions with --u, one art pixel at the band's current size.
 */

// How many envelopes fit between the posts at each size. Phones get the next
// two, tablets three, desktops four plus "Just because".
const SLOTS = {
  base: [0.27, 0.73],
  sm: [0.18, 0.5, 0.82],
  lg: [0.1, 0.3, 0.5, 0.7, 0.9],
};

const DAY = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });

// The date is read on the client (useSyncExternalStore), so the page can be
// cached: the server's day is used for the first paint, and a visitor whose
// day is different gets the right countdown straight after hydration.
const noSubscribe = () => () => {};
const clientDay = () => new Date().toISOString().slice(0, 10);

function countdown(days: number) {
  if (days === 0) return "today";
  if (days === 1) return "tomorrow";
  return `in ${days} days`;
}

type Card = {
  key: string;
  name: string;
  href: string;
  emoji: string;
  date: string;
  days: number | null;
};

export default function NextOccasions({ today }: { today: string }) {
  const day = useSyncExternalStore(noSubscribe, clientDay, () => today);
  const coming = upcomingOccasions(new Date(`${day}T00:00:00Z`), 4);

  const cards: Card[] = coming.map(({ occasion, daysAway }) => ({
    key: `${occasion.templateId}-${occasion.date}`,
    name: occasion.name,
    href: `/templates/${occasion.templateId}`,
    emoji: getTemplateById(occasion.templateId)?.emoji ?? "💌",
    date: DAY.format(new Date(`${occasion.date}T00:00:00Z`)),
    days: daysAway,
  }));
  // the last envelope on the line needs no date at all
  cards.push({ key: "just-because", name: "Just because", href: "/templates/love-letter", emoji: "💌", date: "any day", days: null });

  const next = coming[0];

  return (
    <section id="occasions" aria-labelledby="occasions-title" className="ll-ch4 relative isolate overflow-clip">
      <div aria-hidden className="ll-ch4-glow absolute inset-0 -z-10" />
      <ArtBand src="/ch4-dusk.webp" className="-z-10" />

      <div className="ll-ch4-content px-4 sm:px-6 pt-20 lg:pt-28">
        <header className="ll-rise mx-auto max-w-[640px] text-center">
          <p className="text-[13px] tracking-[0.2em] uppercase font-semibold text-[var(--ll-ink-700)]">Coming up</p>
          <h2
            id="occasions-title"
            className="font-valty text-[40px] leading-[1.05] md:text-[56px] text-[var(--ll-ink-900)] mt-3 text-balance"
          >
            The next reason <span className="text-[var(--ll-dusk-rose)]">to write.</span>
          </h2>
          <p className="mt-4 text-[17px] md:text-[19px] leading-relaxed italic text-[var(--ll-ink-700)] text-pretty">
            The days that matter are already on their way. Pick one and write it early, not the night before.
          </p>
          {next && (
            <p className="ll-next-up mt-5">
              <span aria-hidden>⏳</span> Next up: <strong>{next.occasion.name}</strong>, {countdown(next.daysAway)}
            </p>
          )}
          <p className="mt-4 text-[15px] text-[var(--ll-ink-700)]">
            <Link href="/templates" className="ll-text-link">
              See every occasion
            </Link>
          </p>
        </header>
      </div>

      {/* the line, tied to the two hooks, and what's pegged to it */}
      <div className="ll-line">
        <svg aria-hidden className="ll-line-cord" viewBox="0 0 100 10" preserveAspectRatio="none">
          <path d="M0 0 Q50 10 100 0" vectorEffect="non-scaling-stroke" />
        </svg>
        <ul className="ll-line-items" aria-label="Upcoming occasions">
          {cards.map((c, i) => (
            <li
              key={c.key}
              className="ll-peg"
              data-from={i < 2 ? "base" : i < 3 ? "sm" : "lg"}
              style={
                {
                  "--t-base": SLOTS.base[i] ?? 0,
                  "--t-sm": SLOTS.sm[i] ?? 0,
                  "--t-lg": SLOTS.lg[i] ?? 0,
                  "--ll-sway-delay": `${-i * 1.3}s`,
                  "--n": i,
                } as CSSProperties
              }
            >
              <span aria-hidden className="ll-pin" />
              <Link href={c.href} className="ll-env-card" data-next={i === 0 && c.days !== null ? "" : undefined}>
                <span aria-hidden className="ll-env-card-stamp">
                  {c.emoji}
                </span>
                {c.days !== null && (
                  <span aria-hidden className="ll-env-card-mark">
                    {c.days <= 1 ? (
                      <b>{countdown(c.days)}</b>
                    ) : (
                      <>
                        <small>in</small>
                        <b>{c.days}</b>
                        <small>days</small>
                      </>
                    )}
                  </span>
                )}
                <span className="ll-env-card-name">{c.name}</span>
                <span className="ll-env-card-date">
                  {c.date}
                  {c.days !== null && <span className="ll-env-card-days"> · {countdown(c.days)}</span>}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
