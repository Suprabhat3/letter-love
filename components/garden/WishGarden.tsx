"use client";

import { useCallback, useEffect, useRef, useState, type PointerEvent } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, CloudRain, Mail, RefreshCw, Share2, Sun, Volume2, VolumeX, X } from "lucide-react";
import { bedSize, seeds, visitorName, type Flower, type GardenState } from "@/lib/garden";
import { getFontClasses, type FontId } from "@/lib/fonts";
import { markSignupSource, track } from "@/lib/analytics";
import { reportOpen } from "@/lib/engagement-client";
import { Sound } from "../card/scenes/sound";
import Bloom from "./Bloom";
import s from "./garden.module.css";

type Step = "explore" | "choose" | "spot" | "dig" | "rain" | "sun" | "saving" | "bloom" | "letter";
type Props = { content: Record<string, string>; cardId?: string; font?: FontId };
const practice: GardenState = {
  bed: 0, count: 6, mine: null,
  flowers: [1, 4, 7, 10, 13, 16].map((slot, seed) => ({ slot, seed, name: "" })),
};

export default function WishGarden({ content, cardId, font = "default" }: Props) {
  const [garden, setGarden] = useState<GardenState>(cardId ? { count: 0, bed: 0, mine: null, flowers: [] } : practice);
  const [loading, setLoading] = useState(!!cardId);
  const [error, setError] = useState("");
  const [step, setStep] = useState<Step>("explore");
  const [seed, setSeed] = useState(0);
  const [name, setName] = useState("");
  const [spot, setSpot] = useState(-1);
  const [digs, setDigs] = useState(0);
  const [selected, select] = useState<Flower | null>(null);
  const [muted, setMuted] = useState(true);
  const [shareStatus, setShareStatus] = useState("");
  const [sound] = useState(() => new Sound());
  const [offset, setOffset] = useState<[number,number]>([0,0]);
  const drag = useRef<[number,number] | null>(null);
  const target = useRef<HTMLButtonElement>(null);
  const reported = useRef(false);
  const busy = useRef(false);
  const modal = useRef<HTMLDivElement>(null);
  const url = "/api/cards/" + encodeURIComponent(cardId ?? "") + "/garden";
  const { bed, mine, count, flowers } = garden;
  const last = Math.floor(count / bedSize);
  const open = step === "letter" || step === "choose";
  const tool = step === "rain" || step === "sun";
  const saving = step === "saving" || step === "bloom";
  const canPlant = mine === null && !loading && !error;

  useEffect(() => () => sound.dispose(), [sound]);
  useEffect(() => {
    if (open) modal.current?.focus({ preventScroll: true });
    if (step !== "bloom") return;
    const timer = window.setTimeout(() => setStep("letter"), 2250);
    return () => clearTimeout(timer);
  }, [step, open]);

  async function invite() {
    const link = location.origin + location.pathname;
    try {
      if (navigator.share) {
        await navigator.share({ title: content.gardenName, text: "Come plant a New Year wish with me 🌱", url: link });
      } else {
        await navigator.clipboard.writeText(link);
        setShareStatus("Garden link copied");
      }
    } catch (e) {
      if (!(e instanceof Error && e.name === "AbortError")) setShareStatus("Copy the address from your browser to invite friends.");
    }
  }

  const fetchBed = useCallback(async (page?: number, signal?: AbortSignal) => {
    const response = await fetch(url + (page === undefined ? "" : "?bed=" + page), { cache: "no-store", signal });
    if (!response.ok) throw new Error();
    return await response.json() as GardenState;
  }, [url]);

  useEffect(() => {
    if (!cardId) return;
    const controller = new AbortController();
    // Obtain the viewer cookie before any other beacon can mint a second one.
    fetchBed(undefined, controller.signal).then(result => {
      if (!controller.signal.aborted) {
        setGarden(result);
        setLoading(false);
      }
    }).catch(() => {
      if (!controller.signal.aborted) {
        setError("The garden couldn’t load. You can still read the letter.");
        setLoading(false);
      }
    });
    return () => controller.abort();
  }, [cardId, fetchBed]);

  useEffect(() => {
    if (step === "letter" && cardId && !reported.current && !loading) {
      reported.current = true;
      void reportOpen(cardId);
    }
  }, [step, cardId, loading]);

  async function visit(page?: number, plant = false) {
    if (busy.current || !cardId) return;
    busy.current = true;
    setLoading(true);
    select(null);
    try {
      const result = await fetchBed(page);
      setGarden(result);
      if (page === undefined && result.mine !== null) {
        select(result.flowers.find(f => f.slot === result.mine) ?? null);
      }
      setStep(plant && result.mine === null ? "spot" : "explore");
      setError("");
    } catch {
      setStep("explore");
      setError("Couldn’t refresh the garden. Try again.");
    } finally {
      busy.current = false;
      setLoading(false);
    }
  }

  async function plant() {
    if (busy.current) return;
    busy.current = true;
    setStep("saving");
    setError("");
    try {
      let result: GardenState;
      if (cardId) {
        const response = await fetch(url, {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ seed, name, slot: spot }),
        });
        if (response.status === 409) {
          const fresh = await fetchBed();
          setGarden(fresh);
          setStep(fresh.mine === null ? "spot" : "explore");
          setError("Someone just planted there. Choose another patch.");
          return;
        }
        if (!response.ok) throw new Error((await response.json()).error);
        result = await response.json();
      } else {
        result = { ...garden, count: count + 1, mine: spot, flowers: [...flowers, { seed, slot: spot, name }] };
      }
      setGarden(result);
      const own = result.flowers.find(f => f.slot === result.mine);
      select(own ?? null);
      setStep("bloom");
      sound.chime();
    } catch (e) {
      setError(e instanceof Error && e.message.startsWith("Too many") ? e.message : "Couldn’t confirm your flower. Tap the sun to retry.");
      setStep("sun");
    } finally {
      busy.current = false;
    }
  }

  function applyWeather() {
    if (step === "rain") {
      sound.twinkle(523);
      setStep("sun");
    } else if (step === "sun") void plant();
  }

  function drop(e: PointerEvent<HTMLButtonElement>) {
    if (!drag.current) return;
    const box = target.current?.getBoundingClientRect();
    const moved = Math.hypot(e.clientX - drag.current[0], e.clientY - drag.current[1]) > 8;
    drag.current = null;
    setOffset([0, 0]);
    if (!moved || (box && Math.hypot(e.clientX - box.x - box.width/2, e.clientY - box.y - box.height/2) < Math.max(48, box.width/2))) applyWeather();
  }

  function dig() {
    sound.note(310 + digs * 100);
    if (digs === 2) setStep("rain");
    else setDigs(digs + 1);
  }

  function patch(slot: number, flower?: Flower) {
    if (step === "explore" && flower) {
      select(flower);
      sound.note(440 + flower.seed * 84);
    } else if (step === "spot" && !flower) {
      setSpot(slot);
      setDigs(0);
      setError("");
      setStep("dig");
      sound.note(392);
    } else if (slot === spot && step === "dig") dig();
  }

  // One link reaches a whole group, so this is where the next garden starts.
  const ownGarden = (where: string) => (
    <Link href="/templates/wish-garden" className={where === "letter" ? s.own : s.brand} onClick={() => {
      track("brand_click", { from: "garden_" + where });
      markSignupSource("garden");
    }}>
      {where === "letter" ? "Start a garden of your own" : "Made with LetterLove. Start a garden of your own"}
    </Link>
  );

  const hint = {
    explore: selected ? (selected.slot === mine ? "Your flower" : selected.name || "A visitor") + " · " + seeds[selected.seed].wish :
      (count ? "Touch a flower to discover a wish" : "Be the first to plant a wish"),
    choose: "", spot: "Choose a patch of earth", dig: "Tap the earth " + (3 - digs) + (digs === 2 ? " more time" : " times") + " to sow your seed",
    rain: "Drag the cloud to your seed or tap it to water",
    sun: "Drag the sun to your sprout or tap it to bloom",
    saving: "Taking root…", bloom: "Your wish is part of this garden.", letter: "",
  }[step];

  return (
    <section className={s.garden} data-preview={!cardId} aria-label="New Year wish garden">
      <div className={s.world} inert={open} onPointerDown={() => setShareStatus("")}>
        {Array.from({ length: 18 }, (_, i) => <i key={i} className={s.light} style={{
          top: (i * 31 % 65 + 13) + "%", left: (i * 47 % 93 + 3) + "%", animationDelay: -i * .71 + "s",
        }} />)}
        <div className={s.tools}>
          <button type="button" aria-label={muted ? "Turn on garden sounds" : "Mute garden sounds"} onClick={() => {
            sound.unlock();
            sound.setMuted(!muted);
            if (muted) sound.twinkle();
            setMuted(!muted);
          }}>{muted ? <VolumeX /> : <Volume2 />}</button>
          <button type="button" onClick={() => setStep("letter")} disabled={saving} aria-label="Read the letter"><Mail /></button>
        </div>
        <header className={s.header}>
          <p>{cardId ? "New Year  ·  2027" : "Practice garden"}</p>
          <h1>{content.gardenName}</h1>
          <div>{loading ? "Finding your garden…" : error && !count ? "New Year wishes" :
            count + (count === 1 ? " wish" : " wishes")} · {content.senderName}</div>
        </header>
        {!loading && step === "explore" && (last > 0 || cardId) && (
          <nav className={s.nav} aria-label="Flower beds">
            {last > 0 && <>
              <button type="button" disabled={!bed} aria-label="Previous bed" onClick={() => visit(bed - 1)}><ChevronLeft /></button>
              Bed {bed + 1} of {last + 1}
              <button type="button" disabled={bed >= last} aria-label="Next bed" onClick={() => visit(bed + 1)}><ChevronRight /></button>
            </>}
            <button type="button" aria-label="Refresh flowers" onClick={() => visit(bed)}><RefreshCw /></button>
            {cardId && <button type="button" aria-label="Invite someone to this garden" onClick={invite}><Share2 /></button>}
          </nav>
        )}
        <div className={s.bed}>
          {!loading && Array.from({length: bedSize}, (_, i) => {
            const slot = bed * bedSize + i;
            const flower = flowers.find(f => f.slot === slot);
            const active = slot === spot && step !== "explore";
            const own = slot === mine;
            const row = Math.floor(i / 5);
            return (
              <button key={slot} type="button" className={s.plot} ref={active ? target : null}
                style={{ left: (10 + i % 5 * 19.6 + (row % 2 ? 2 : -1)) + "%",
                  top: (row * 24 + 11 + Math.sin(i * 17) * 2) + "%" }}
                data-selected={own || selected?.slot === slot}
                disabled={!(step === "spot" && !flower || step === "explore" && flower || active && step === "dig")}
                aria-label={flower ? (own ? "Your flower" : flower.name || "Visitor") + ", " + seeds[flower.seed].wish :
                  active ? "Dig here" : "Open patch " + (i + 1)}
                onClick={() => patch(slot, flower)}>
                {flower ? (
                  <div className={s.stalk} style={{ height: (78 + row * 7) + "%"}}>
                    <Bloom seed={flower.seed} variant={slot} growing={own && step === "bloom"} />
                    {own && <span className={s.mine}>You</span>}
                  </div>
                ) : active && step === "dig" ? (
                  <span className={s.soil} style={{ transform: "scale(" + (1 + digs * .16) + ")" }}>✦</span>
                ) : active && (tool || saving) ? (
                  step === "rain" ? <span className={s.soil}>◆</span> :
                  <div className={s.sprout}><Bloom seed={seed} bud /><span className={s.rain} /></div>
                ) : step === "spot" ? <span className={s.empty}>+</span> : null}
              </button>
            );
          })}
        </div>

        {tool && (
          <button key={step} type="button" className={s.weather} data-sun={step === "sun"}
            style={{ transform: `translate(${offset[0]}px,${offset[1]}px)` }}
            aria-label={step === "rain" ? "Water your seed" : "Give your sprout sunshine"}
            onPointerDown={e => {
              if (!e.isPrimary) return;
              e.currentTarget.setPointerCapture(e.pointerId);
              drag.current = [e.clientX, e.clientY];
            }}
            onPointerMove={e => {
              if (drag.current && e.isPrimary) setOffset([e.clientX - drag.current[0], e.clientY - drag.current[1]]);
            }}
            onPointerUp={drop}
            onPointerCancel={() => { drag.current = null; setOffset([0, 0]); }}
            onClick={e => { if (e.detail === 0) applyWeather(); }}>
            {step === "rain" ? <CloudRain /> : <Sun />}
          </button>
        )}

        <footer className={s.actions}>
          <p aria-live="polite">{error || (loading ? "" : step === "explore" && shareStatus ? shareStatus : hint)}</p>
          <div>
            {step === "explore" ? <>
              {canPlant && <button type="button" className={s.primary} onClick={() => {
                select(null);
                setStep("choose");
              }}>Plant a wish</button>}
              {error && <button type="button" onClick={() => visit()}>Try again</button>}
              {mine !== null && cardId && !error && <button type="button" onClick={() => visit()}>Find my flower</button>}
              {mine !== null && !cardId && <button type="button" onClick={() => {
                setGarden(practice); select(null); setSpot(-1);
              }}>Reset preview</button>}
              <button type="button" onClick={() => setStep("letter")}>Read letter</button>
            </> : !saving && <button type="button" onClick={() => {
              setStep("explore"); setError(""); setSpot(-1);
            }}>Back to garden</button>}
          </div>
          {cardId && step === "explore" && ownGarden("footer")}
        </footer>
      </div>

      {open && <div ref={modal} className={s.overlay} tabIndex={-1} role="dialog" aria-modal="true"
        aria-label={step === "letter" ? "New Year letter" : "Pick a seed"}
        onKeyDown={e => { if (e.key === "Escape") setStep("explore"); }}>
        <div className={s.sheet}>
          <button type="button" className={s.close} aria-label="Back to garden" onClick={() => setStep("explore")}><X /></button>
          {step === "choose" ? <>
            <h2>What do you wish for?</h2>
            <div className={s.seeds}>
              {seeds.map((item, i) => <button key={item.flower} type="button" aria-pressed={i === seed}
                onClick={() => { setSeed(i); sound.note(392 + i * 90); }}>
                <Bloom seed={i} />
                {item.wish}
              </button>)}
            </div>
            <label>Public name · optional
              <input value={name} maxLength={24} placeholder="Stay anonymous" onChange={e => setName(e.target.value)} />
            </label>
            <p>{visitorName(name) === null ? "Use letters, spaces, apostrophes or hyphens." :
              "Anyone with this link can see your wish and the name you enter."}</p>
            <button type="button" className={s.primary} disabled={visitorName(name) === null} onClick={() => {
              if (bed !== last) void visit(last, true);
              else setStep("spot");
            }}>Choose where to plant</button>
          </> : <>
            <div className={s.seal}><Bloom seed={selected?.seed ?? seed} /></div>
            <h2>Happy New Year</h2>
            <article className={getFontClasses(font).body}>{content.message}</article>
            <div className={s.signature}>{content.senderName}</div>
            <button type="button" className={s.primary} onClick={() => setStep("explore")}>Return to the garden</button>
            {cardId && ownGarden("letter")}
          </>}
        </div>
      </div>}
    </section>
  );
}
