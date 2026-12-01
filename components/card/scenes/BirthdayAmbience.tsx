import { useId, type CSSProperties } from "react";

/**
 * The page the birthday letter lies on, once the lights are back on: warm
 * blush-cream paper, washed at its edges with the card's own watercolours, a
 * scatter of confetti, and the card's balloons (teal, butter, lavender, blush,
 * peach) drifting up past it. Pinned to the screen by CardStage; purely
 * decorative. With reduced motion everything simply hangs where it is.
 */

/** light, body, edge: the same pastel sets the painted card uses. */
const COLOURS = [
  ["#d6eee8", "#8cc7bf", "#5f9f97"],
  ["#fcedb6", "#f3cc5c", "#d6a437"],
  ["#ebe2f6", "#b9a5dc", "#8f78bf"],
  ["#fcdcd6", "#f0a9a0", "#d07c73"],
  ["#fde3ca", "#f6bf8e", "#dd975c"],
] as const;

const CONFETTI = ["#8cc7bf", "#f3cc5c", "#b9a5dc", "#f0a9a0", "#f6bf8e", "#e8836f"];

/** Deterministic per card, so the server and the browser draw the same page. */
function rng(seed: string) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };
}

/** Lanes across the screen: mostly the margins, so the letter stays clear. */
const LANES = [3, 11, 19, 81, 89, 96, 30, 70, 50];

export default function BirthdayAmbience({ seed }: { seed: string }) {
  const uid = useId().replace(/:/g, "");
  const r = rng(`${seed}:balloons`);
  // Every colour in turn (from a per-card start), never three of one.
  const first = Math.floor(r() * COLOURS.length);

  const balloons = LANES.map((lane, i) => {
    const near = i < 6; // the margins get the big, crisp ones
    const size = near ? 46 + r() * 26 : 30 + r() * 12;
    const duration = near ? 30 + r() * 14 : 42 + r() * 12;
    return {
      i,
      colour: COLOURS[(first + i * 2) % COLOURS.length],
      left: lane + (r() - 0.5) * 5,
      size,
      duration,
      delay: -r() * duration,
      drift: (r() - 0.5) * 60,
      sway: 3 + r() * 4,
      swayFor: 4 + r() * 3,
      rest: 8 + r() * 70,
      opacity: near ? 0.82 + r() * 0.15 : 0.45 + r() * 0.15,
      blur: near ? 0 : 1.2,
    };
  });

  const flecks = Array.from({ length: 22 }, (_, i) => {
    const duration = 22 + r() * 18;
    return {
      i,
      colour: CONFETTI[i % CONFETTI.length],
      left: r() * 100,
      w: 3 + r() * 3,
      h: 7 + r() * 5,
      round: r() < 0.35,
      duration,
      delay: -r() * duration,
      spin: (r() < 0.5 ? -1 : 1) * (240 + r() * 360),
      drift: (r() - 0.5) * 80,
      rest: r() * 100,
      opacity: 0.45 + r() * 0.35,
    };
  });

  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      {/* Watercolour washes at the edges, in the card's colours. */}
      <div
        className="absolute inset-0"
        style={{
          backgroundImage: [
            "radial-gradient(55% 45% at 0% 0%, rgba(140,199,191,0.42), transparent 72%)",
            "radial-gradient(50% 42% at 100% 4%, rgba(185,165,220,0.4), transparent 72%)",
            "radial-gradient(60% 48% at 100% 100%, rgba(240,169,160,0.42), transparent 72%)",
            "radial-gradient(55% 45% at 0% 96%, rgba(243,204,92,0.32), transparent 72%)",
          ].join(", "),
        }}
      />
      {/* A faint printed-confetti grain, like the envelope's lining. */}
      <div
        className="absolute inset-0 opacity-70"
        style={{
          backgroundImage:
            "radial-gradient(circle, rgba(214,150,96,0.16) 1px, transparent 1.6px), radial-gradient(circle, rgba(140,199,191,0.18) 1px, transparent 1.6px)",
          backgroundSize: "26px 26px, 26px 26px",
          backgroundPosition: "0 0, 13px 13px",
        }}
      />

      {flecks.map((f) => (
        <span
          key={`f${f.i}`}
          className="ll-bday-fleck absolute -top-4"
          style={
            {
              left: `${f.left}%`,
              width: f.round ? f.w + 1 : f.w,
              height: f.round ? f.w + 1 : f.h,
              borderRadius: f.round ? "50%" : 1.5,
              background: f.colour,
              opacity: f.opacity,
              "--rest": `${f.rest}%`,
              "--dx": `${f.drift}px`,
              "--spin": `${f.spin}deg`,
              animationDuration: `${f.duration}s`,
              animationDelay: `${f.delay}s`,
            } as CSSProperties
          }
        />
      ))}

      {balloons.map((b) => {
        const [light, body, edge] = b.colour;
        const id = `${uid}b${b.i}`;
        return (
          <div
            key={`b${b.i}`}
            className="ll-bday-balloon absolute top-full"
            style={
              {
                left: `${b.left}%`,
                width: b.size,
                marginLeft: -b.size / 2,
                opacity: b.opacity,
                filter: b.blur ? `blur(${b.blur}px)` : undefined,
                "--rest": `${b.rest}%`,
                "--dx": `${b.drift}px`,
                animationDuration: `${b.duration}s`,
                animationDelay: `${b.delay}s`,
              } as CSSProperties
            }
          >
            <svg
              viewBox="0 0 60 124"
              width={b.size}
              height={b.size * (124 / 60)}
              className="ll-bday-sway block overflow-visible"
              style={
                {
                  "--sway": `${b.sway}deg`,
                  animationDuration: `${b.swayFor}s`,
                } as CSSProperties
              }
            >
              <defs>
                <radialGradient id={id} cx="38%" cy="30%" r="75%">
                  <stop offset="0%" stopColor={light} />
                  <stop offset="45%" stopColor={body} />
                  <stop offset="100%" stopColor={edge} />
                </radialGradient>
              </defs>
              <path
                d="M30 66c-4 9 5 15 0 25s5 16 0 31"
                fill="none"
                stroke={edge}
                strokeOpacity=".55"
                strokeWidth="1.1"
                strokeLinecap="round"
              />
              <path d="M26.5 66.5 30 61l3.5 5.5Z" fill={edge} />
              <path
                d="M30 3c14.5 0 25 11.5 25 27 0 16.5-12 29-23.5 32h-3C17 59 5 46.5 5 30 5 14.5 15.5 3 30 3Z"
                fill={`url(#${id})`}
                stroke={edge}
                strokeOpacity=".35"
                strokeWidth="1"
              />
              <ellipse cx="20" cy="18" rx="5.5" ry="9" transform="rotate(28 20 18)" fill="#fff" fillOpacity=".55" />
              <ellipse cx="17" cy="31" rx="1.8" ry="3" transform="rotate(20 17 31)" fill="#fff" fillOpacity=".4" />
            </svg>
          </div>
        );
      })}
    </div>
  );
}
