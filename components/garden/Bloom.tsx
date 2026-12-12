import { seeds } from "@/lib/garden";
import styles from "./garden.module.css";

export default function Bloom({ seed, variant = 0, growing = false, bud = false }: {
  seed: number; variant?: number; growing?: boolean; bud?: boolean;
}) {
  const { petal, light, center } = seeds[seed];
  const petals = [18, 10, 12, 3, 5, 9][seed];
  const angle = (variant * 17 % 21) - 10;
  return (
    <svg aria-hidden viewBox="0 0 80 98" className={growing ? styles.grow : styles.flower}>
      <ellipse cx="40" cy="92" rx="22" ry="4" fill="#061822" opacity=".5" />
      <g transform={`rotate(${angle} 40 91)`}>
        <path d="M40 92Q34 68 40 34" stroke="#478550" strokeWidth="5" fill="none" />
        <path d="M40 92Q34 68 40 34" stroke="#bfdf70" strokeWidth="1.6" fill="none" />
        <path d="M39 82Q14 80 12 59Q37 58 39 82" fill="#80ba54" />
        <path d="M38 71Q40 52 64 51Q61 72 38 71" fill="#4fa575" />
        <path d="M38 81L17 64M39 70L58 55" stroke="#d8ee88" fill="none" strokeWidth="1.6" />
        {!bud && <g className={growing ? styles.unfurl : undefined}>
          {seed === 5 ? Array.from({ length: 9 }, (_, i) => (
            <ellipse key={i} cx={40 + (i % 2 ? -5 : 5)} cy={48 - i * 4.6} rx="6" ry="10"
              transform={`rotate(${i % 2 ? -39 : 39} 40 ${48 - i * 4.6})`}
              fill={i > 5 ? light : petal} stroke={center} />
          )) : seed === 3 ? (
            <>
              <path d="M40 51Q17 46 20 12L31 23L40 5L50 24L60 11Q63 47 40 51" fill={petal} stroke={light} strokeWidth="2" />
              <path d="M40 50Q27 40 20 12Q48 29 40 50" fill={center} />
              <path d="M40 50Q39 29 60 11Q59 38 40 50" fill={light} opacity=".7" />
            </>
          ) : (
            <g transform="translate(40 32)">
              {Array.from({ length: petals }, (_, i) => (
                <g key={i} transform={`rotate(${i * 360 / petals})`}>
                  <path d={seed === 4 ? "M0 5Q-20 -10 0 -32Q20 -10 0 5" :
                    seed === 1 ? "M0 4C-32 -18 -8 -38 6 -22Q18 -11 0 4" :
                    "M0 4C-12 -14 -5 -29 0 -29C8 -29 11 -12 0 4"}
                    fill={i % 3 ? petal : light} stroke={light} strokeWidth="1" />
                  <path d="M0 -9L1 -23" stroke={light} opacity=".65" />
                </g>
              ))}
              <circle r={seed === 0 ? 14 : 10} fill={center} />
              {seed === 1 ? <path d="M-12 1Q-5 -17 9 -7Q18 9 0 11Q-12 7 -4 -2Q2 -8 5 1" stroke={light} strokeWidth="3" fill="none" /> :
                Array.from({ length: 8 }, (_, i) => <circle key={i} r="1.3" cy="-6" fill="#ffe895" transform={`rotate(${i * 45})`} />)}
            </g>
          )}
        </g>}
      </g>
    </svg>
  );
}
