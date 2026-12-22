import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import Footer from "@/components/Footer";
import Navbar from "@/components/Navbar";
import ArtBand from "@/components/chapters/ArtBand";
import { SAMPLE_LETTERS, SAMPLE_MEMORY } from "@/components/how/sampleLetters";
import { sceneArt } from "@/lib/gallery";
import { REACTIONS } from "@/lib/reactions";
import type { SceneId } from "@/lib/scenes";
import { cn } from "@/lib/utils";
import styles from "./about.module.css";

export const metadata: Metadata = {
  title: "About LetterLove",
  description:
    "LetterLove helps you say the things that are hard to say out loud. Meet Suprabhat, who builds it, and see how a letter comes together.",
};

const h2 = "font-valty text-4xl leading-[1.05] text-balance text-(--ll-ink-900) md:text-[56px]";
const h3 = "font-valty text-[26px] leading-[1.15] text-balance text-(--ll-ink-900) md:text-[32px]";
const body = "mt-4 max-w-[46ch] text-base leading-[1.65] text-pretty text-(--ll-ink-700) md:text-[17px]";
const link =
  "font-semibold text-(--ll-ink-900) underline decoration-(--ll-rose-300) decoration-2 underline-offset-4 transition-colors hover:decoration-(--ll-rose-600) focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-(--ll-rose-600)";

// Real openings, each linked to a letter that starts with it.
const OPENINGS: { scene: SceneId; name: string; href: string }[] = [
  { scene: "lanterns", name: "Sky Lanterns", href: "/templates/diwali?scene=lanterns" },
  { scene: "petal-rain", name: "Petal Rain", href: "/templates/love-letter?scene=petal-rain" },
  { scene: "paper-boat", name: "The Paper Boat", href: "/templates/love-letter?scene=paper-boat" },
];

export default function AboutPage() {
  return (
    <div className="min-h-screen bg-(--ll-blush-50) font-sans">
      <Navbar />
      <main>
        <section className={styles.meadow}>
          <ArtBand src="/hero-background.webp" className={styles.band} />
          <div className={styles.intro}>
            <h1 className="font-valty text-[44px] leading-none text-balance text-(--ll-ink-900) md:text-6xl xl:text-[76px]">
              Some things are hard to <span className="text-(--ll-rose-600)">say out loud.</span>
            </h1>
            <p className="mt-5 max-w-[42ch] text-[17px] leading-[1.6] text-pretty text-(--ll-ink-700) italic md:text-xl">
              LetterLove helps you write them down, and hand them over beautifully.
            </p>
          </div>
        </section>

        <section aria-labelledby="founder-title" className="relative px-4 sm:px-6">
          <article className={styles.letter}>
            <figure className={styles.photo}>
              <Image src="/founder.webp" alt="Suprabhat, the developer who makes LetterLove" width={960} height={1104}
                sizes="(min-width: 768px) 300px, 220px" />
            </figure>
            <h2 id="founder-title" className={styles.hello}>Hi, I&apos;m Suprabhat!</h2>
            <p className={styles.opening}>
              I built LetterLove with a simple belief: everyone deserves to feel special, but not everyone finds it
              easy to put their feelings into words.
            </p>
            <p>
              As a developer and a romantic at heart, I wanted to combine technology with emotion. I realized that in
              our fast-paced digital world, the art of letter writing was fading. LetterLove is my attempt to bring it
              back, modernized, accessible, and just as touching.
            </p>
            <p>
              When I&apos;m not coding, you&apos;ll find me exploring new coffee shops, reading, or dreaming up new
              ways to make the internet a friendlier, warmer place.
            </p>
            <p className={styles.signature}>Suprabhat</p>
            <ul className={styles.contact}>
              <li><Link className={link} href="/contact">Write to me</Link></li>
              <li><a className={link} href="https://x.com/suprabhat_3" target="_blank" rel="noopener noreferrer">Follow on X</a></li>
              <li><a className={link} href="https://www.linkedin.com/in/suprabhatt/" target="_blank" rel="noopener noreferrer">Connect on LinkedIn</a></li>
            </ul>
          </article>
        </section>

        <section aria-labelledby="how-title" className="mx-auto max-w-[1200px] px-6 pt-24 pb-20 md:pt-36 md:pb-32">
          <h2 id="how-title" className={h2}>
            You bring the memory. <span className="text-(--ll-rose-600)">We help with the rest.</span>
          </h2>

          <div className="mt-14 grid items-center gap-10 md:mt-20 lg:grid-cols-[5fr_7fr] lg:gap-20">
            <div>
              <h3 className={h3}>One small memory becomes a letter</h3>
              <p className={body}>
                Eugene, our AI, asks a few questions only you can answer, then writes in the tone you choose. Answer in
                English or Hinglish and the letter comes back the way you talk. Every word stays yours to change.
              </p>
            </div>
            <div className={styles.pair}>
              <figure className={styles.note}>
                <figcaption>You tell us</figcaption>
                <p lang="hi-Latn">{SAMPLE_MEMORY}</p>
              </figure>
              <figure className={styles.result}>
                <figcaption>We write</figcaption>
                <p>{SAMPLE_LETTERS.romantic.body}</p>
              </figure>
            </div>
          </div>

          <div className="mt-20 grid items-center gap-10 md:mt-32 lg:grid-cols-[7fr_5fr] lg:gap-20">
            <ul className={cn(styles.prints, "max-lg:order-2")}>
              {OPENINGS.map(({ scene, name, href }) => {
                const art = sceneArt(scene);
                return (
                  <li key={scene}>
                    <Link href={href} className={styles.print}>
                      <span className={styles.picture}>
                        <Image src={art.src} alt="" fill sizes="(min-width: 1024px) 260px, 40vw"
                          className="object-cover" style={{ objectPosition: art.position }} />
                      </span>
                      {name}
                    </Link>
                  </li>
                );
              })}
            </ul>
            <div>
              <h3 className={h3}>Opening it is part of the gift</h3>
              <p className={body}>
                Some letters arrive in a sealed envelope. Others begin with a scene to play through: lanterns to
                release, petals to stir, a paper boat to follow. Then your words appear.
              </p>
            </div>
          </div>

          <div className="mt-20 grid items-center gap-10 md:mt-32 lg:grid-cols-[5fr_7fr] lg:gap-20">
            <div>
              <h3 className={h3}>They can answer you</h3>
              <p className={body}>
                You share one link, and they don&apos;t need an account to open it. They can leave a reaction or write
                a letter back, and you&apos;ll see it with your letters.
              </p>
            </div>
            <ul aria-label="Reactions they can leave" className={styles.reactions}>
              {REACTIONS.map(({ emoji, label }) => (
                <li key={emoji}><span aria-hidden>{emoji}</span>{label}</li>
              ))}
            </ul>
          </div>
        </section>

        <section aria-labelledby="start-title" className={styles.sunset}>
          <ArtBand src="/ch3-sunset.webp" className="-z-10" />
          <div className="mx-auto max-w-[640px] px-6 text-center">
            <h2 id="start-title" className={h2}>Someone just came to mind.</h2>
            <p className="mt-4 text-[17px] leading-[1.6] text-(--ll-ink-900) md:text-xl">Start with one thing you never told them.</p>
            <Link href="/templates" className="ll-btn ll-btn-primary mt-8">Write them a letter</Link>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
