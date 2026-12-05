import { ogImage, ogSize } from "@/lib/og";

export const alt = "THIRD SPACE podcast studio in Dhanbad";
export const size = ogSize;
export const contentType = "image/png";

export default function Image() {
  return ogImage({ eyebrow: "PODCAST STUDIO", title: "Record your podcast in Dhanbad", line: "Mics, headphones and a mixing desk, set up for two.", photo: "podcast" });
}
