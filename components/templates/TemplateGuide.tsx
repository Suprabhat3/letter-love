import Link from "next/link";
import TemplateCover from "@/components/templates/TemplateCover";
import { scenesForTemplate } from "@/lib/scenes";
import { templateGuide, writingPrompts } from "@/lib/seo";
import { getTemplateById } from "@/lib/templates";
import type { Template } from "@/lib/types";

const h3 = "font-valty text-2xl leading-tight sm:text-[1.75rem]";
const body = "mt-3 max-w-[60ch] leading-[1.65] text-pretty text-(--ll-ink-700)";

/**
 * What this letter is, under the editor. The editor only exists in the browser,
 * so this is the part of the page a search engine can read, and it answers the
 * two questions people have before they write: what will they see, and what do
 * I say?
 *
 * Rendered on the server and kept outside the editor's own <main>, so the
 * editor's sticky action bar lets go before this begins.
 */
export default function TemplateGuide({ template }: { template: Template }) {
  const guide = templateGuide(template.id);
  if (!guide) return null;
  const garden = template.id === "wish-garden";
  const openings = scenesForTemplate(template.id);
  const related = guide.related.flatMap((id) => getTemplateById(id) ?? []);

  return (
    <section aria-labelledby="guide-title" className="ll-workspace border-t border-[#eadde2]">
      <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
        <div className="grid gap-x-16 gap-y-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,27rem)]">
          <div>
            <h2 id="guide-title" className="font-valty text-3xl leading-[1.1] text-balance sm:text-[2.5rem]">
              {guide.heading}
            </h2>
            <p className={body}>{guide.about}</p>
            <h3 className={`mt-9 ${h3}`}>{garden ? "What your friends do" : "How it arrives"}</h3>
            {openings.length > 0 && (
              <>
                <p className={body}>
                  {openings.length > 1 ? "Pick one of these openings" : "Start with this opening"}, or a classic
                  envelope they tap.
                </p>
                <ul className="mt-4 max-w-[60ch] space-y-3 leading-[1.65] text-(--ll-ink-700)">
                  {openings.map(({ id, name, blurb }) => (
                    <li key={id} className="text-pretty">
                      <span className="font-semibold text-(--ll-ink-900)">{name}.</span> {blurb}
                    </li>
                  ))}
                </ul>
              </>
            )}
            <p className={body}>{guide.letter}</p>
            <p className={body}>
              {garden
                ? "The garden opens in the browser. Nobody needs an app or an account to plant."
                : "It opens in the browser from one link, with no app or account. Afterwards they can leave a reaction or write back."}
            </p>
          </div>

          <div>
            <h3 className={h3}>Not sure what to write?</h3>
            <ul className="mt-4 divide-y divide-[#eadde2] rounded-2xl bg-white px-5 sm:px-6">
              {writingPrompts(template.id).map(({ ask, example }) => (
                <li key={ask} className="py-4 sm:py-5">
                  <p className="font-semibold text-pretty">{ask}</p>
                  <p className="mt-1 text-[15px] leading-relaxed text-pretty text-(--ll-ink-700) italic">“{example}”</p>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <h3 className={`mt-14 sm:mt-20 ${h3}`}>You could also send</h3>
        <ul className="mt-5 grid grid-cols-2 gap-x-4 gap-y-7 sm:gap-x-6 lg:grid-cols-4">
          {related.map((other) => (
            <li key={other.id} className="min-w-0">
              <Link href={`/templates/${other.id}`} className="group block rounded-2xl">
                <TemplateCover template={other} sizes="(min-width:1024px) 260px, 46vw" className="aspect-[4/3] rounded-2xl" />
                <span className="mt-3 block font-semibold underline-offset-4 group-hover:underline">{other.name}</span>
                <span className="mt-0.5 block text-sm leading-snug text-pretty text-(--ll-ink-700)">{other.description}</span>
              </Link>
            </li>
          ))}
        </ul>
        <Link href="/templates"
          className="mt-8 inline-flex min-h-11 items-center font-medium text-[#a41f51] underline underline-offset-4">
          See all letters
        </Link>
      </div>
    </section>
  );
}
