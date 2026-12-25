"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import dynamic from "next/dynamic";
import type { Phase } from "@/lib/theme";
import { resolveTheme } from "@/lib/theme";
import type { PublicCard } from "@/lib/types";
import type { ReactionEmoji } from "@/lib/reactions";
import { reportOpen } from "@/lib/engagement-client";
import CardStage from "./CardStage";
import CardRenderer from "./CardRenderer";
import EnvelopeGate from "./EnvelopeGate";
import SceneGate from "./scenes/SceneGate";
import Stationery from "./scenes/Stationery";
import { track } from "@/lib/analytics";
import { isStationery, sceneFamily, sceneLoan, scenesForTemplate } from "@/lib/scenes";
import { citySigns } from "@/lib/city";
import { ROOF_FIELDS, roofMoments } from "@/lib/rooftop";
import { lookOf } from "./scenes/families";
import { getFontClasses } from "@/lib/fonts";
import ReactionBar from "./ReactionBar";
import ReplyCta from "./ReplyCta";
import StoryShareButton from "./StoryShareButton";
import MadeWith from "./MadeWith";
import { MIRROR_TEMPLATE, mirrorLine } from "@/lib/mirror";

// Only one template is read in a mirror; the rest shouldn't download it.
const MirrorGate = dynamic(() => import("@/components/mirror/MirrorGate"));

/** Feeds `.ll-rise-in`'s per-node delay without a style object per call site. */
const delay = (ms: number) => ({ "--ll-delay": `${ms}ms` }) as CSSProperties;

/**
 * A whole shared card, from a stored row.
 *
 * Owns the interaction phase because both the decor (in the stage) and the
 * blocks (in the renderer) switch on it — that is what makes "rain until
 * you're forgiven, then hearts" a two-line theme config.
 *
 * It also owns `revealed`, which the envelope flips: the paced body reveal is
 * the second half of the unwrap, and starting it while the letter is still
 * sealed would waste it behind an opacity-0 layer. Since Phase 4 that same
 * flag is what releases the reaction bar, the reply button, and the view
 * beacon — nothing below the letter exists until the letter does.
 */
export default function CardView({ card }: { card: PublicCard }) {
  const { content, style } = card;
  const theme = useMemo(
    () => resolveTheme(card.templateId, style),
    [card.templateId, style],
  );

  const [phase, setPhase] = useState<Phase>(
    theme.interaction.kind === "none" ? "post" : "pre",
  );

  // A full-screen opening scene, when the card was saved with one and its
  // template still offers it. Cards from before scenes have no `scene` and
  // keep their envelope.
  const scene = scenesForTemplate(card.templateId).some((s) => s.id === style.scene)
    ? style.scene
    : undefined;
  // A borrowed scene is only the way in. What follows is the template's own
  // letter on its own page, so nothing below takes the scene family's look.
  const borrowed = Boolean(sceneLoan(card.templateId, scene));
  const family = scene && !borrowed ? sceneFamily(scene) : undefined;
  const look = scene && !borrowed ? lookOf(scene) : undefined;

  // A card with no envelope is revealed from the start — which is every card
  // written before the envelope shipped. See readCardStyle: a link someone has
  // already sent must not change behaviour underneath them.
  const mirrored = card.templateId === MIRROR_TEMPLATE;
  const sealed = mirrored || Boolean(scene) || theme.envelope.enabled;
  const [revealed, setRevealed] = useState(!sealed);
  // A home scene's letter writes itself out; nothing below it should start
  // asking for reactions until the reader has reached the signature. Behind a
  // borrowed scene the letter behaves as it does out of its envelope.
  const [read, setRead] = useState(!look);

  const [counts, setCounts] = useState(card.reactionCounts);
  const [mine, setMine] = useState<readonly ReactionEmoji[]>([]);
  // Bumped when the beacon answers. The bar takes its counts as *initial*
  // state so a tap is instant, so the way to hand it the server's truth is to
  // key it — resetting from an effect inside the bar would fight the
  // optimistic update it exists to provide.
  const [sync, setSync] = useState(0);

  /**
   * Count the open exactly once, and only after a human has actually seen the
   * letter.
   *
   * The beacon lives here rather than in a `useEffect` on mount because every
   * major messenger fetches the share URL to build its link preview. Firing on
   * mount would make each card read as opened the instant the sender pasted
   * it — which turns the whole receipt feature into a lie the sender can see
   * through immediately.
   */
  // A ref, not state: it is a latch that must never be re-entered, and nothing
  // renders differently because of it. As state it would also be a synchronous
  // setState inside an effect, which React 19 rightly flags.
  const reported = useRef(false);
  const report = useCallback(() => {
    if (reported.current) return;
    reported.current = true;
    reportOpen(card.id).then((result) => {
      if (!result) return;
      setCounts(result.reactionCounts);
      setMine(result.mine);
      setSync((n) => n + 1);
    });
  }, [card.id]);

  // An unsealed card has no unwrap to wait for, so its "open" is the render.
  useEffect(() => {
    if (revealed) report();
  }, [revealed, report]);

  // The theme's ambient blobs are tuned for its light wash; over the night
  // backdrop at full strength they mix into a muddy olive. Dimmed, they read
  // as warm glow on the horizon instead.
  // A family that brings its own ambience (the birthday balloons) replaces
  // the old template's decor and blobs rather than piling on top of them.
  const stageTheme = useMemo(
    () =>
      look?.Ambience
        ? { ...theme, ambient: { ...theme.ambient, enabled: false }, decor: [] }
        : look
        ? {
            ...theme,
            ambient: {
              ...theme.ambient,
              blobs: theme.ambient.blobs.map((b) => ({ ...b, opacity: b.opacity * 0.4 })),
            },
          }
        : theme,
    [theme, look],
  );

  const letter = (
    <CardRenderer
      theme={theme}
      content={content}
      font={style.font}
      seed={card.id}
      paced={revealed}
      phase={phase}
      onPhaseChange={setPhase}
    />
  );

  const painted = isStationery(scene);
  useEffect(() => {
    if (!painted) return;
    let returning = false;
    try {
      returning = localStorage.getItem(`ll.opened.${card.id}`) !== null;
    } catch { /* Private browsing. */ }
    track("card_opened", { card: card.id, returning, scene });
  }, [card.id, painted, scene]);
  const actions = (
    <div
      className={`relative flex w-full max-w-md flex-col items-center gap-6 ${
        // On the night backdrop the loop sits on a dark lacquered panel
        // with the letter's double gold rule, so it reads as part of the
        // same set rather than a light-theme widget dropped on top.
        painted ? "text-[#493c37] px-0 py-4" : look
          ? `ll-rise-in rounded-[22px] border px-5 py-7 backdrop-blur-md ${look.loopPanel}`
          : ""
      }`}
      style={look ? delay(400) : undefined}
    >
      {look && !painted && (
        <div
          aria-hidden
          className={`pointer-events-none absolute inset-1.5 rounded-[17px] border ${look.loopInnerBorder}`}
        />
      )}

      {look && !painted && (
        <p
          className={`ll-rise-in font-serif text-lg italic ${look.loopTitleClass}`}
          style={delay(520)}
        >
          {scene === "between-us" ? (counts["❤️"] ? "A heart tree is growing on the islands" : "Leave a heart to grow a tree on the islands") : look.loopTitle}
        </p>
      )}

      <div className="ll-rise-in w-full" style={delay(600)}>
        <ReactionBar
          key={sync}
          cardId={card.id}
          initialCounts={counts}
          mine={mine}
          onCounts={scene === "between-us" ? setCounts : undefined}
          tone={painted ? undefined : family}
          meToo={family === "confession"}
        />
      </div>

      {look && !painted ? (
        <svg
          aria-hidden
          viewBox="0 0 160 12"
          className="ll-rise-in h-3 w-32"
          style={delay(760)}
          fill="none"
        >
          <path d="M2 6h60M98 6h60" stroke={look.loopRule} strokeOpacity=".45" strokeWidth="1" />
          {family === "love" || family === "confession" ? (
            <path
              d="M80 11C76 8.4 74.3 6.8 74.3 5.2c0-1.2.9-2 2-2 .9 0 1.7.5 2.1 1.3.2.4 1 .4 1.2 0 .4-.8 1.2-1.3 2.1-1.3 1.1 0 2 .8 2 2 0 1.6-1.7 3.2-5.7 5.8Z"
              fill={look.loopRule}
              fillOpacity=".85"
            />
          ) : (
            <path d="M80 1l5 5-5 5-5-5z" fill={look.loopRule} fillOpacity=".8" />
          )}
          <circle cx="68" cy="6" r="1.6" fill={look.loopRule} fillOpacity=".7" />
          <circle cx="92" cy="6" r="1.6" fill={look.loopRule} fillOpacity=".7" />
        </svg>
      ) : (
        <div
          aria-hidden
          className="ll-rise-in h-px w-24 bg-foreground/10"
          style={delay(760)}
        />
      )}

      <div className="ll-rise-in" style={delay(900)}>
        <ReplyCta
          cardId={card.id}
          templateId={card.templateId}
          senderName={content.senderName}
          tone={painted ? undefined : family}
        />
      </div>

      <div className="ll-rise-in" style={delay(1060)}>
        <StoryShareButton cardId={card.id} tone={painted ? undefined : family} />
      </div>
    </div>
  );
  if (isStationery(scene) && look) {
    return (
      <main>
        <Stationery scene={scene} to={content.recipientName ?? ""} from={content.senderName ?? ""}
          message={content.message?.trim() || look.messageFallback}
          bodyFont={getFontClasses(style.font ?? theme.fontDefaults.body).body}
          extra={scene === "ribbon-bundle" ? content.memory : content.since}
          petName={content.petName}
          onRead={() => {
            if (!revealed) {
              track("envelope_opened", { card: card.id, skipped: false, scene });
              try {
                localStorage.setItem(`ll.opened.${card.id}`, String(Date.now()));
              } catch { /* Private browsing. */ }
            }
            setRevealed(true);
            setRead(true);
          }}>
          <div className="flex flex-col items-center gap-4 border-t border-[#8b6c4933] pt-4 text-center">
            {actions}
            <MadeWith linked className="text-[#785747]" />
          </div>
        </Stationery>
      </main>
    );
  }

  return (
    <CardStage
      theme={stageTheme}
      seed={card.id}
      phase={phase}
      // The scene ends on a night sky; the page it hands over to should too.
      backdrop={scene === "between-us" ? "linear-gradient(#09113266, #091132bb), url(/openings/bridge-sky.webp) center / cover" : look?.backdrop}
      ambience={look?.Ambience ? <look.Ambience seed={card.id} /> : undefined}
    >
      {mirrored ? (
        <MirrorGate
          cardId={card.id}
          to={content.recipientName?.trim() ?? ""}
          from={content.senderName?.trim() ?? ""}
          line={mirrorLine(content)}
          onOpen={() => setRevealed(true)}
        >
          {letter}
        </MirrorGate>
      ) : scene && look ? (
        <SceneGate
          scene={scene}
          cardId={card.id}
          to={content.recipientName?.trim() ?? ""}
          from={content.senderName?.trim() ?? ""}
          message={content.message?.trim() || look.messageFallback}
          bridge={{ persist: true, path: content.bridgePath, coat: content.bridgeCoat, planted: Boolean(counts["❤️"]) }}
          city={scene === "whole-city" ? { signs: citySigns(content, content.recipientName?.trim() ?? ""), star: content.starPath } : undefined}
          moments={scene === "from-where-i-stood"
            ? roofMoments(content, ROOF_FIELDS.map((_, i) => card.photos.find(({ slot }) => slot === i)?.url))
            : undefined}
          year={content.years}
          wish={content.wish}
          age={content.age}
          // Diwali frames the wish under the message; a love letter, the
          // memory; a confession, how long it has been.
          extra={family === "love" ? content.memory : family === "confession" ? content.since : content.wish}
          petName={family === "love" ? content.petName : undefined}
          bodyFont={getFontClasses(style.font ?? theme.fontDefaults.body).body}
          onOpen={() => setRevealed(true)}
          onRead={() => setRead(true)}
        />
      ) : scene ? (
        <SceneGate
          scene={scene}
          templateId={card.templateId}
          cardId={card.id}
          to={content.recipientName?.trim() ?? ""}
          from={content.senderName?.trim() ?? ""}
          wish={content.wish}
          onOpen={() => setRevealed(true)}
        >
          {letter}
        </SceneGate>
      ) : sealed ? (
        <EnvelopeGate
          spec={theme.envelope}
          palette={theme.palette}
          cardId={card.id}
          senderName={content.senderName}
          onOpen={() => setRevealed(true)}
        >
          {letter}
        </EnvelopeGate>
      ) : (
        letter
      )}

      {revealed && read && actions}

      <MadeWith linked={revealed && read} className={look ? look.footerClass : "text-foreground/60"} />
    </CardStage>
  );
}
