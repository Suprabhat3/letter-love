/* eslint-disable @next/next/no-img-element -- Satori needs a plain image. */
import { ImageResponse } from "next/og";
import { ogArt, type SceneOg } from "../ogArt";
import { clip } from "../ogFonts";

/**
 * The instant the mirror ball bursts, with everyone looking up. The sender's
 * photos and their lines are never shown here, because this image is public
 * before the letter is opened.
 */
export function rooftopOg(storyUrl?: string): SceneOg {
  return async ({ content }, size) => {
    const art = await ogArt(storyUrl ? "rooftop-tall.jpg" : "rooftop-link.jpg");
    if (!art) return null;
    const name = clip(content.recipientName?.trim() || "You", 22);
    const from = clip(content.senderName?.trim() || "", 22);
    const wide = storyUrl ? 880 : 500;
    return new ImageResponse(
      <div style={{ display: "flex", width: "100%", height: "100%", flexDirection: "column", color: "#fff6e0", background: "#20164f",
        ...(storyUrl ? { alignItems: "center", paddingTop: 255 } : { paddingTop: 175, paddingLeft: 70 }) }}>
        <img src={art} alt="" width={size.width} height={size.height}
          style={{ position: "absolute", objectFit: "cover", top: 0, left: 0 }} />
        <div style={{ fontSize: storyUrl ? 52 : 38, color: "#ffd98c" }}>Happy New Year,</div>
        <div style={{ fontSize: Math.min(storyUrl ? 140 : 116, (wide * 1.75) / name.length), fontWeight: 700, lineHeight: 1.15 }}>{name}</div>
        {!storyUrl && (
          <div style={{ display: "flex", flexDirection: "column", fontSize: 30, lineHeight: 1.35, marginTop: 14, color: "#e6dcff" }}>
            <div>{(from || "Someone") + " stopped"}</div>
            <div>midnight for you</div>
          </div>
        )}
        {storyUrl && (
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", marginTop: 34,
            borderRadius: 30, padding: "20px 46px", background: "rgba(28,18,74,0.88)" }}>
            <div style={{ fontSize: 46 }}>Midnight stopped for you</div>
            <div style={{ fontSize: Math.min(42, 1360 / storyUrl.length), color: "#ffd98c" }}>{storyUrl}</div>
          </div>
        )}
      </div>,
      size,
    );
  };
}
