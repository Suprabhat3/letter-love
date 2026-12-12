/* eslint-disable @next/next/no-img-element -- Satori needs a plain image. */
import { ImageResponse } from "next/og";
import { ogArt, type SceneOg } from "../ogArt";
import { clip } from "../ogFonts";

export function newYearOg(scene: "midnight" | "first-light", storyUrl?: string): SceneOg {
  return async ({ content }, size) => {
    const art = await ogArt(scene + ".jpg");
    if (!art) return null;
    const name = clip(content.recipientName?.trim() || "For you", 22);
    const year = content.years?.trim();
    return new ImageResponse(
      <div style={{ display: "flex", width: "100%", height: "100%", flexDirection: "column",
        alignItems: "center", paddingTop: storyUrl ? 410 : 74, color: "#fff2cb", background: "#091835" }}>
        <img src={art} alt="" width={size.width} height={size.height}
          style={{ position: "absolute", objectFit: "cover", top: 0, left: 0 }} />
        <div style={{ position: "absolute", top: 0, left: 0, width: "100%", height: "100%",
          backgroundImage: "linear-gradient(to bottom, rgba(4,15,46,0.72), rgba(4,15,46,0) 70%)" }} />
        <div style={{ fontSize: storyUrl ? 56 : 40, letterSpacing: 7 }}>
          {year ? "HAPPY NEW YEAR " + clip(year, 8) : "HAPPY NEW YEAR"}
        </div>
        <div style={{ fontSize: Math.min(148, 930 / name.length), fontWeight: 700, color: "#fff9eb" }}>
          {name}
        </div>
        {storyUrl && (
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", position: "absolute",
            bottom: 275, borderRadius: 30, padding: "24px 48px", background: "rgba(4,15,46,0.8)" }}>
            <div style={{ fontSize: 52 }}>Read the full letter</div>
            <div style={{ fontSize: Math.min(44, 1360 / storyUrl.length) }}>{storyUrl}</div>
          </div>
        )}
      </div>,
      size,
    );
  };
}
