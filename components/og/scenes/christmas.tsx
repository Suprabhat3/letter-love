/* eslint-disable @next/next/no-img-element -- Satori needs a plain image. */
import { ImageResponse } from "next/og";
import { ogArt, type SceneOg } from "../ogArt";
import { clip } from "../ogFonts";

/**
 * The end of the drive: the lit streets as a tree. Beside it for a link
 * preview, under the names for a story. The scene's four signs are never
 * quoted here, because this image is public before the letter is opened.
 */
export function christmasOg(storyUrl?: string): SceneOg {
  return async ({ content }, size) => {
    const art = await ogArt(storyUrl ? "whole-city-tall.jpg" : "whole-city-link.jpg");
    if (!art) return null;
    const name = clip(content.recipientName?.trim() || "You", 22);
    const from = clip(content.senderName?.trim() || "", 22);
    const wide = storyUrl ? 930 : 560;
    return new ImageResponse(
      <div style={{ display: "flex", width: "100%", height: "100%", flexDirection: "column", color: "#fff3d2", background: "#0a0c2a",
        ...(storyUrl ? { alignItems: "center", paddingTop: 270 } : { justifyContent: "center", paddingLeft: 70 }) }}>
        <img src={art} alt="" width={size.width} height={size.height}
          style={{ position: "absolute", objectFit: "cover", top: 0, left: 0 }} />
        <div style={{ fontSize: storyUrl ? 52 : 38, color: "#ffe0a0" }}>Merry Christmas,</div>
        <div style={{ fontSize: Math.min(storyUrl ? 140 : 116, (wide * 1.75) / name.length), fontWeight: 700, lineHeight: 1.15 }}>{name}</div>
        {!storyUrl && (
          <div style={{ fontSize: 30, marginTop: 18, color: "#d9ddff" }}>
            {from ? from + " lit up a city for you" : "Someone lit up a city for you"}
          </div>
        )}
        {storyUrl && (
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", position: "absolute",
            bottom: 265, borderRadius: 30, padding: "22px 46px", background: "rgba(10,12,42,0.85)" }}>
            <div style={{ fontSize: 48 }}>Take the drive</div>
            <div style={{ fontSize: Math.min(42, 1360 / storyUrl.length) }}>{storyUrl}</div>
          </div>
        )}
      </div>,
      size,
    );
  };
}
