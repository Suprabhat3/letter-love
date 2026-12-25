# LetterLove

Write a letter, get a private link, send it on WhatsApp. A letter opens with a small scene the reader plays through, such as a paper boat to guide or a jar of butterflies to open, or in a classic envelope. There are templates for love, birthdays, apologies, friends, family and festivals. Live at [letterlove.fun](https://letterlove.fun).

Built with Next.js (App Router), React, Tailwind CSS and Supabase.

## Run it

You need [pnpm](https://pnpm.io) and a Supabase project.

1. Install the packages: `pnpm install`
2. Copy `.env.example` to `.env` and fill it in. The comments there say what each key is for and which ones are optional.
3. Set up the database (below).
4. Start the site: `pnpm dev`, then open http://localhost:3000.

Before you finish a change, run `npx tsc --noEmit` and `pnpm lint`. `pnpm check:secrets` looks for keys that ended up in the browser bundle.

## Database

Run the SQL in the Supabase SQL editor:

- **New project:** run `supabase/schema.sql`, then the files in `supabase/migrations` in number order, starting at `0002`. The schema already includes `0001`.
- **Existing project:** run only the migrations you haven't run yet, in number order. Read the note at the top of each one first. `0002` has to go out together with the code that needs it.

## Where things live

| What | Where |
| --- | --- |
| Templates and their fields | `lib/templates.ts` |
| How a letter looks once it's open | `lib/theme/themes` |
| Opening scenes: the list, and which template offers which | `lib/scenes.ts` |
| Opening scenes: the drawing code | `components/card/scenes` |
| Cover art for the gallery | `lib/gallery.ts` |
| The editor and the gallery | `components/editor`, `components/templates` |
| The page a recipient opens | `app/share/[id]`, `components/card` |
| Festival dates, checked by hand each year | `lib/occasions.ts` |
| Titles, descriptions and the text under each editor | `lib/seo.ts` |
| Design rules and decisions | `DESIGN.md` |

To add a template, add it to `lib/templates.ts`. It works from there with a default look. A theme, an opening scene and an entry in `lib/seo.ts` make it better.

## Letters are private

Whoever has a letter's link can read it, so treat the id in `/share/<id>` like a password:

- Letters stay out of search through the robots rules in `app/share/[id]/page.tsx` and the headers in `next.config.ts`. Don't block `/share` in `app/robots.ts`: crawlers would no longer see those rules, and link previews could break.
- Everything sent to analytics goes through `lib/umami-config.ts`, which removes ids, names and titles. A new event detail has to be added to `SAFE_PROPS` in `lib/analytics.ts` before it is sent.
