/**
 * Decorative 3D-style shapes for the indigo bands: glossy spheres, a capsule and a glass slab, drawn with CSS gradients only
 * (no images, no scripts, nothing to download). Original artwork in the style of soft 3D hero graphics. Purely decorative: aria-hidden.
 * `hero` is the large arrangement for the home page; `band` is the smaller one for page headers.
 */
const sphere = "radial-gradient(circle at 30% 26%, var(--p-lav-200) 0%, var(--p-indigo-400) 32%, var(--p-indigo-500) 64%, var(--p-indigo-800) 100%)";
const sphereShadow = "inset -16px -20px 44px rgb(var(--shadow-rgb) / .5), inset 12px 14px 32px rgb(255 255 255 / .3), 0 24px 60px rgb(var(--shadow-rgb) / .25)";
const capsule = "linear-gradient(135deg, var(--p-indigo-500) 0%, var(--p-indigo-600) 52%, var(--p-indigo-800) 100%)"; // dark enough that white headline text on top keeps its contrast
const speckle =
  "radial-gradient(circle at 28% 24%, rgb(255 255 255 / .55) 0%, rgb(255 255 255 / 0) 40%), radial-gradient(circle at 20% 30%, var(--p-indigo-900) 0 3px, transparent 4px), radial-gradient(circle at 46% 58%, var(--p-indigo-900) 0 4px, transparent 5px), radial-gradient(circle at 68% 34%, var(--p-indigo-900) 0 3px, transparent 4px), radial-gradient(circle at 60% 76%, var(--p-indigo-900) 0 3px, transparent 4px), radial-gradient(circle at 32% 70%, var(--p-indigo-900) 0 2px, transparent 3px), radial-gradient(circle at 78% 62%, var(--p-indigo-900) 0 2px, transparent 3px), radial-gradient(circle at 36% 40%, var(--p-indigo-400) 0%, var(--p-indigo-500) 60%, var(--p-indigo-600) 100%)";
const glass = "linear-gradient(135deg, rgba(255,255,255,.34) 0%, rgba(255,255,255,.08) 55%, rgba(255,255,255,.2) 100%)";

export function GlassShapes({ variant = "hero" }: { variant?: "hero" | "band" }) {
  if (variant === "band") {
    return (
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden" data-testid="glass-shapes">
        <span className="absolute -left-10 top-6 h-24 w-24 rounded-full sm:-left-6 sm:h-32 sm:w-32" style={{ background: sphere, boxShadow: sphereShadow }} />
        <span className="absolute -right-24 -bottom-8 h-24 w-80 -rotate-[24deg] rounded-full sm:-right-10 sm:h-32 sm:w-[28rem]" style={{ background: capsule, boxShadow: sphereShadow }} />
        <span className="absolute right-[18%] -top-10 hidden h-28 w-28 rounded-full md:block" style={{ background: speckle, boxShadow: sphereShadow }} />
      </div>
    );
  }
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden" data-testid="glass-shapes">
      {/* glass slab behind the picture */}
      <span className="absolute right-[2%] top-[14%] hidden h-[46%] w-[34%] rotate-[24deg] rounded-[72px] border-2 border-white/45 backdrop-blur-[2px] lg:block" style={{ background: glass }} />
      {/* top sphere */}
      <span className="absolute -right-6 top-6 h-28 w-28 rounded-full sm:right-[16%] sm:top-[7%] sm:h-44 sm:w-44 lg:h-56 lg:w-56" style={{ background: sphere, boxShadow: sphereShadow }} />
      {/* bottom-right sphere */}
      <span className="absolute -bottom-10 -right-10 h-40 w-40 rounded-full sm:-right-6 sm:bottom-[6%] sm:h-56 sm:w-56 lg:h-72 lg:w-72" style={{ background: sphere, boxShadow: sphereShadow }} />
      {/* long capsules on the left */}
      <span className="absolute -left-24 top-[44%] h-24 w-72 -rotate-[32deg] rounded-full sm:-left-16 sm:h-32 sm:w-[26rem] lg:h-40 lg:w-[34rem]" style={{ background: capsule, boxShadow: sphereShadow }} />
      <span className="absolute -bottom-10 -left-20 hidden h-28 w-80 -rotate-[14deg] rounded-full sm:block lg:h-36 lg:w-[30rem]" style={{ background: capsule, boxShadow: sphereShadow }} />
      {/* speckled glass ball */}
      <span className="absolute left-[46%] top-[6%] hidden h-20 w-20 rounded-full lg:block xl:h-28 xl:w-28" style={{ background: speckle, boxShadow: sphereShadow }} />
    </div>
  );
}
