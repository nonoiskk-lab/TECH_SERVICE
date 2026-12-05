import { ogImage, ogSize } from "@/lib/og";

export const alt = "THIRD SPACE content creation studio in Dhanbad";
export const size = ogSize;
export const contentType = "image/png";

export default function Image() {
  return ogImage({ eyebrow: "CONTENT CREATION", title: "A studio for reels and shoots", line: "Camera, softbox and ring light, ready when you are.", photo: "studio" });
}
