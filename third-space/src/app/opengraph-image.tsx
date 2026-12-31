import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

// Share image for WhatsApp, Instagram, Facebook and Google (1200x630). Original layout: orange and white,
// the doorway mark and the brand line. Replace with a real venue photo plate once the shoot is done (docs/IMAGE_ASSET_PLAN.md).
export const alt = "THIRD SPACE: Private Theatre and Creator Studio in Dhanbad";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OpengraphImage() {
  // The owner's logo on a white disc (made by scripts/make-icons.mjs).
  const logo = `data:image/png;base64,${await readFile(join(process.cwd(), "assets/og-logo.png"), "base64")}`;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: "#FFFFFF", fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", flex: 1, padding: "0 72px" }}>
          <div style={{ display: "flex", fontSize: 30, fontWeight: 700, letterSpacing: 6, color: "#3F3BBF" }}>THIRD SPACE</div>
          <div style={{ display: "flex", marginTop: 28, fontSize: 64, fontWeight: 700, lineHeight: 1.1, color: "#15132B" }}>
            Private Theatre &amp; Creator Studio
          </div>
          <div style={{ display: "flex", marginTop: 24, fontSize: 32, color: "#15132B" }}>Your Voice. Your Space. Your Story.</div>
          <div style={{ display: "flex", marginTop: 40, fontSize: 28, fontWeight: 600, color: "#15132B" }}>Dhanbad, Jharkhand</div>
        </div>
        <div style={{ display: "flex", width: 330, background: "#5B5CE2", alignItems: "center", justifyContent: "center" }}>
          <img src={logo} width={280} height={280} alt="" />
        </div>
      </div>
    ),
    { ...size },
  );
}
