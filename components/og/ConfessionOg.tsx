import { ImageResponse } from "next/og";
import { clip, googleFont, localFont, rng, type Font } from "./ogFonts";

/**
 * The "Finally Saying It" link preview: 2 a.m., fairy lights, and a phone
 * with a chat open to the recipient — one message just delivered, and the
 * sender still typing. "{sender} has something to tell you." It should make
 * the recipient tap before they've decided to.
 *
 * Satori rules as in DiwaliOg: flexbox only, multi-child divs need
 * `display: flex`, SVG children must be plain elements. Never shows the
 * letter body.
 */

const PINK = "#ff5c8f";
const BLUSH = "#ffd6e2";

/** A heart, centred on (x, y), `s` ≈ half its width. */
function heartD(x: number, y: number, s: number) {
  return `M${x} ${y + s * 0.9} C${x - s * 1.25} ${y + s * 0.1} ${x - s * 1.05} ${y - s * 0.95} ${x} ${y - s * 0.35} C${x + s * 1.05} ${y - s * 0.95} ${x + s * 1.25} ${y + s * 0.1} ${x} ${y + s * 0.9} Z`;
}

export async function confessionOgImage(
  card: { id: string; content: Record<string, string | undefined> },
  size: { width: number; height: number },
): Promise<ImageResponse> {
  const recipient = clip(card.content.recipientName?.trim() || "you", 16);
  const sender = clip(card.content.senderName?.trim() || "Someone", 20);

  const headline = "has something to tell you";
  const kicker = "— FINALLY SAYING IT —";
  const footnote = "11 drafts deleted. This one, sent.";
  const bubble = `hey ${recipient}… can I tell you something?`;
  const scriptText = `${sender}${recipient}`;
  const serifText = `${headline}${kicker}${footnote}letterlove.fun`;

  const initial = recipient.slice(0, 1).toUpperCase();
  const uiText = `2:13${initial}${recipient}onlineToday 11:48 PMgn :)${bubble}DeliveredMessage↑`;

  const [script, serif, ui, uiBold] = await Promise.all([
    googleFont("Dancing+Script", "wght@700", scriptText).then((f) => f ?? localFont("ValentineCalligraph.otf")),
    googleFont("Playfair+Display", "ital,wght@1,700", serifText),
    googleFont("Inter", "wght@400", uiText),
    googleFont("Inter", "wght@700", uiText),
  ]);
  const fonts: Font[] = [];
  if (script) fonts.push({ name: "Script", data: script, weight: 700, style: "normal" });
  if (serif) fonts.push({ name: "Serif", data: serif, weight: 700, style: "italic" });
  if (ui) fonts.push({ name: "UI", data: ui, weight: 400, style: "normal" });
  if (uiBold) fonts.push({ name: "UI", data: uiBold, weight: 700, style: "normal" });
  const scriptFamily = script ? "Script" : "serif";
  const serifFamily = serif ? "Serif" : "serif";

  const nameSize = sender.length <= 8 ? 92 : sender.length <= 13 ? 76 : 60;

  const rand = rng(card.id);
  // Fairy lights on a sagging wire across the top.
  const bulbs = Array.from({ length: 26 }, (_, i) => {
    const x = 24 + i * 46;
    const u = x / 1200;
    return {
      x,
      y: 30 + u * 14 + 44 * Math.sin(Math.PI * u) + 6,
      c: ["#ffd08a", "#ff9fc0", "#fff1c9", "#ffb38a"][Math.floor(rand() * 4)],
    };
  });
  const wire = bulbs.map((b) => `${b.x},${b.y - 6}`).join(" ");
  const hearts = Array.from({ length: 9 }, () => ({
    x: 640 + rand() * 520,
    y: 120 + rand() * 440,
    s: 7 + rand() * 12,
    o: 0.35 + rand() * 0.5,
  }));

  // The phone, right of centre, tipped a little as if held.
  const PX = 735;
  const PY = 64;
  const PW = 300;
  const PH = 540;

  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        position: "relative",
        backgroundColor: "#0a0c24",
        backgroundImage:
          "radial-gradient(60% 70% at 72% 55%, rgba(160,175,255,0.22) 0%, transparent 70%), radial-gradient(70% 60% at 0% 100%, rgba(255,150,120,0.25) 0%, transparent 70%), linear-gradient(180deg, #0a0c24 0%, #141642 55%, #26183f 100%)",
        fontFamily: serifFamily,
      }}
    >
      <svg width="1200" height="630" viewBox="0 0 1200 630" style={{ position: "absolute", left: 0, top: 0 }}>
        <defs>
          <radialGradient id="bulb">
            <stop offset="0%" stopColor="#ffe2b0" stopOpacity="0.85" />
            <stop offset="100%" stopColor="#ffe2b0" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="pinkGlow">
            <stop offset="0%" stopColor={PINK} stopOpacity="0.45" />
            <stop offset="100%" stopColor={PINK} stopOpacity="0" />
          </radialGradient>
        </defs>
        <polyline points={wire} fill="none" stroke="#1c1630" strokeWidth="2" />
        {bulbs.map((b, i) => (
          <g key={i}>
            <circle cx={b.x} cy={b.y} r="16" fill="url(#bulb)" />
            <circle cx={b.x} cy={b.y} r="3.6" fill={b.c} />
          </g>
        ))}
        {hearts.map((h, i) => (
          <path key={`h${i}`} d={heartD(h.x, h.y, h.s)} fill={PINK} fillOpacity={h.o} />
        ))}
        <circle cx="885" cy="380" r="260" fill="url(#pinkGlow)" />
      </svg>

      {/* Left: who, and what. */}
      <div
        style={{
          position: "absolute",
          left: 80,
          top: 150,
          width: 600,
          display: "flex",
          flexDirection: "column",
        }}
      >
        <div style={{ fontSize: 20, letterSpacing: 6, color: "#f5a3bd", display: "flex" }}>{kicker}</div>
        <div
          style={{
            fontFamily: scriptFamily,
            fontSize: nameSize,
            color: BLUSH,
            marginTop: 18,
            lineHeight: 1.05,
            display: "flex",
            textShadow: "0 0 30px rgba(255,92,143,0.6)",
          }}
        >
          {sender}
        </div>
        <div style={{ fontSize: 50, color: "#ffffff", lineHeight: 1.1, marginTop: 6, display: "flex" }}>{headline}</div>
        <div style={{ fontSize: 24, color: "rgba(255,214,226,0.65)", marginTop: 26, display: "flex" }}>{footnote}</div>
        <div style={{ fontSize: 18, color: "rgba(255,214,226,0.4)", marginTop: 40, letterSpacing: 2, display: "flex" }}>
          letterlove.fun
        </div>
      </div>

      {/* Right: the phone. */}
      <div
        style={{
          position: "absolute",
          left: PX,
          top: PY,
          width: PW,
          height: PH,
          display: "flex",
          borderRadius: 46,
          padding: 11,
          backgroundImage: "linear-gradient(90deg, #2a2b38, #15151d 50%, #2a2b38)",
          boxShadow: "0 40px 80px -20px rgba(0,0,10,0.85), 0 0 0 1px rgba(200,205,255,0.25)",
          transform: "rotate(5deg)",
        }}
      >
        <div
          style={{
            flex: 1,
            display: "flex",
            flexDirection: "column",
            borderRadius: 36,
            backgroundColor: "#0b0b12",
            overflow: "hidden",
            fontFamily: ui ? "UI" : "sans-serif",
          }}
        >
          {/* Status bar + notch. */}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "12px 22px 0", color: "#fff", fontSize: 13 }}>
            <div style={{ display: "flex" }}>2:13</div>
            <div style={{ display: "flex", width: 74, height: 20, borderRadius: 10, backgroundColor: "#000" }} />
            <div style={{ display: "flex", width: 22, height: 11, borderRadius: 3, border: "1px solid rgba(255,255,255,0.7)", padding: 1 }}>
              <div style={{ display: "flex", width: 5, height: "100%", backgroundColor: "#ff6b6b" }} />
            </div>
          </div>
          {/* Header. */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
              padding: "12px 16px",
              marginTop: 8,
              backgroundColor: "rgba(255,255,255,0.04)",
              borderBottom: "1px solid rgba(255,255,255,0.08)",
            }}
          >
            <div
              style={{
                display: "flex",
                width: 34,
                height: 34,
                borderRadius: 17,
                alignItems: "center",
                justifyContent: "center",
                backgroundImage: "linear-gradient(135deg, #ffb3c8, #b56cff)",
                color: "#fff",
                fontSize: 16,
                fontWeight: 700,
              }}
            >
              {initial}
            </div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <div style={{ display: "flex", color: "#fff", fontSize: 16, fontWeight: 700 }}>{recipient}</div>
              <div style={{ display: "flex", color: "#6ee7a8", fontSize: 12 }}>online</div>
            </div>
          </div>
          {/* Chat. */}
          <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "flex-end", padding: "0 14px 18px", gap: 10 }}>
            <div style={{ display: "flex", justifyContent: "center", color: "rgba(255,255,255,0.3)", fontSize: 11 }}>Today 11:48 PM</div>
            <div style={{ display: "flex", alignSelf: "flex-start", backgroundColor: "#26262f", color: "#fff", fontSize: 15, padding: "9px 14px", borderRadius: 16 }}>
              gn :)
            </div>
            <div
              style={{
                display: "flex",
                alignSelf: "flex-end",
                maxWidth: 210,
                backgroundImage: "linear-gradient(180deg, #ff7aa2, #ec4f86)",
                color: "#fff",
                fontSize: 15,
                lineHeight: 1.3,
                padding: "9px 14px",
                borderRadius: 16,
              }}
            >
              {bubble}
            </div>
            <div style={{ display: "flex", alignSelf: "flex-end", color: "rgba(255,170,200,0.9)", fontSize: 11 }}>Delivered</div>
            {/* …and they're already typing back. */}
            <div style={{ display: "flex", alignSelf: "flex-start", gap: 5, backgroundColor: "#26262f", padding: "12px 14px", borderRadius: 16 }}>
              {[0.9, 0.6, 0.35].map((o, i) => (
                <div key={i} style={{ display: "flex", width: 8, height: 8, borderRadius: 4, backgroundColor: BLUSH, opacity: o }} />
              ))}
            </div>
          </div>
          {/* Input. */}
          <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "0 12px 22px" }}>
            <div
              style={{
                flex: 1,
                display: "flex",
                height: 36,
                alignItems: "center",
                borderRadius: 18,
                padding: "0 14px",
                backgroundColor: "#1c1c25",
                border: "1px solid rgba(255,255,255,0.12)",
                color: "rgba(255,255,255,0.35)",
                fontSize: 14,
              }}
            >
              Message
            </div>
            <div style={{ display: "flex", width: 36, height: 36, borderRadius: 18, backgroundColor: PINK, alignItems: "center", justifyContent: "center", color: "#fff", fontSize: 20, fontWeight: 700 }}>
              ↑
            </div>
          </div>
        </div>
      </div>
    </div>,
    { ...size, fonts },
  );
}
