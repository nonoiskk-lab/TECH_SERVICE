/** Runs once when a server instance starts. Stops a production boot whose payment configuration would silently collect no money. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  // `next build` imports app modules to collect page data; the check belongs to a running server, not to the build.
  if (process.env.NEXT_PHASE === "phase-production-build") return;
  const { assertEnv } = await import("@/lib/env-check");
  assertEnv();
}
