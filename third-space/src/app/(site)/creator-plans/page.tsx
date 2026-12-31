import { redirect } from "next/navigation";

/** The Monthly Creator Plan was retired (owner request, 25 Dec 2026). Old links go to its parent page instead of 404ing. */
export default function CreatorPlansPage() {
  redirect("/creative-studio");
}
