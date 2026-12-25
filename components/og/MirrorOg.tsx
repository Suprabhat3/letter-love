import { ImageResponse } from "next/og";
import { clip, googleFont, localFont, type Font } from "./ogFonts";

/**
 * The Mirror Letter's link preview: their own name, written backwards on a
 * mirror. It shows the trick without giving away the line.
 *
 * Satori rules as in DiwaliOg: flexbox only, and multi-child divs need
 * `display: flex`.
 */
export async function mirrorOgImage(
  card: { content: Record<string, string | undefined> },
  size: { width: number; height: number },
): Promise<ImageResponse> {
  const recipient = clip(card.content.recipientName?.trim() || "You", 16);
  const sender = clip(card.content.senderName?.trim() || "Someone", 22);
  const headline = `${sender} wrote you something only a mirror can read.`;
  const footnote = "Bring your phone to one. letterlove.fun";

  const [hand, serif] = await Promise.all([
    localFont("Valty.otf"),
    googleFont("Playfair+Display", "wght@700", headline + footnote),
  ]);
  const fonts: Font[] = [];
  if (hand) fonts.push({ name: "Hand", data: hand, weight: 400, style: "normal" });
  if (serif) fonts.push({ name: "Serif", data: serif, weight: 700, style: "normal" });

  const longest = Math.max(...recipient.split(/\s+/).map((word) => word.length));
  const nameSize = Math.min(132, 390 / (0.56 * longest));

  const bindi = (px: number, top: number, right: number, colour: string) => (
    <div style={{ position: "absolute", top, right, width: px, height: px, borderRadius: px, backgroundColor: colour }} />
  );

  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        padding: "0 72px",
        backgroundColor: "#2a0f1b",
        backgroundImage:
          "radial-gradient(circle at 26% 46%, rgba(150,62,98,0.55) 0%, transparent 55%), linear-gradient(180deg, #3b1527 0%, #1a0911 100%)",
        color: "#ffe6dc",
        fontFamily: serif ? "Serif" : "serif",
      }}
    >
      <div
        style={{
          position: "relative",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          width: 470,
          height: 490,
          borderRadius: 26,
          border: "18px solid #b9adae",
          backgroundImage: "linear-gradient(160deg, #c0959a 0%, #824f61 48%, #542e3e 100%)",
        }}
      >
        <div
          style={{
            display: "flex",
            maxWidth: 410,
            textAlign: "center",
            justifyContent: "center",
            fontFamily: hand ? "Hand" : "serif",
            fontSize: nameSize,
            lineHeight: 1.1,
            color: "#fff6f1",
            transform: "scaleX(-1)",
          }}
        >
          {recipient}
        </div>
        {bindi(24, 26, 28, "#b71f49")}
        {bindi(17, 62, 40, "#b71f49")}
        {bindi(15, 33, 68, "#241b22")}
      </div>
      <div style={{ display: "flex", flexDirection: "column", width: 510, marginLeft: 66 }}>
        <div style={{ display: "flex", fontSize: 56, lineHeight: 1.18 }}>{headline}</div>
        <div style={{ display: "flex", marginTop: 30, fontSize: 27, color: "#e2b9b2" }}>{footnote}</div>
      </div>
    </div>,
    { ...size, ...(fonts.length ? { fonts } : {}) },
  );
}
