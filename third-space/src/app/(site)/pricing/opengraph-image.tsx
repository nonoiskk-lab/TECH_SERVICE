import { ogImage, ogSize } from "@/lib/og";

export const alt = "THIRD SPACE prices";
export const size = ogSize;
export const contentType = "image/png";

export default function Image() {
  return ogImage({ eyebrow: "PRICING", title: "Clear prices, no surprises", line: "See the full price before you book. No surprises at checkout.", photo: "hero" });
}
