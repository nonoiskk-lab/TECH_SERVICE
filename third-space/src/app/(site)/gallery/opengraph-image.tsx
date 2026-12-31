import { ogImage, ogSize } from "@/lib/og";

export const alt = "Inside THIRD SPACE, Dhanbad";
export const size = ogSize;
export const contentType = "image/png";

export default function Image() {
  return ogImage({ eyebrow: "GALLERY", title: "Inside THIRD SPACE", line: "The private theatre, the podcast studio and the creative studio.", photo: "hero" });
}
