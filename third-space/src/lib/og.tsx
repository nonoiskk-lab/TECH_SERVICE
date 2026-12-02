/* eslint-disable @next/next/no-img-element -- ImageResponse (satori) renders plain <img> elements */
import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

export const ogSize = { width: 1200, height: 630 };

/**
 * Share image for one page (WhatsApp, Instagram, Google): headline and line on the left, the page's own room picture on the right,
 * the THIRD SPACE logo bottom left. The pictures are the site's concept images (see docs/ASSET_LICENCES.md).
 */
export async function ogImage({ eyebrow, title, line, photo }: { eyebrow: string; title: string; line: string; photo: "podcast" | "studio" | "theatre" | "hero" }) {
  const logo = `data:image/png;base64,${await readFile(join(process.cwd(), "assets/og-logo.png"), "base64")}`;
  const pic = `data:image/jpeg;base64,${await readFile(join(process.cwd(), `assets/og/${photo}.jpg`), "base64")}`;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: "#FFFFFF", fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", flex: 1, padding: "56px 56px 48px 64px" }}>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", fontSize: 28, fontWeight: 700, letterSpacing: 5, color: "#A84300" }}>{eyebrow}</div>
            <div style={{ display: "flex", marginTop: 26, fontSize: 68, fontWeight: 700, lineHeight: 1.08, color: "#1C1410" }}>{title}</div>
            <div style={{ display: "flex", marginTop: 24, fontSize: 32, lineHeight: 1.3, color: "#1C1410" }}>{line}</div>
          </div>
          <div style={{ display: "flex", alignItems: "center" }}>
            <img src={logo} width={92} height={92} alt="" />
            <div style={{ display: "flex", marginLeft: 20, fontSize: 28, fontWeight: 600, color: "#1C1410" }}>Dhanbad, Jharkhand</div>
          </div>
        </div>
        <div style={{ display: "flex", width: 560, height: 630 }}>
          <img src={pic} width={560} height={630} alt="" style={{ objectFit: "cover" }} />
        </div>
      </div>
    ),
    { ...ogSize },
  );
}
