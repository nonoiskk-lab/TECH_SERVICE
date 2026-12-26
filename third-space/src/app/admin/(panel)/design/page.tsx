import { requireRole } from "@/server/admin/auth";
import { Card, H1 } from "@/components/admin/ui";
import { ModeBadge } from "@/components/mode-badge";
import { GlassShapes } from "@/components/glass-shapes";
import { ensureCatalog } from "@/server/catalog";
import { AA, contrastRatio } from "@/lib/contrast";
import { Library } from "./library";

/**
 * Living style guide (staff only): the tokens, type scale, shapes, elevation, bands, buttons and picture frame as rendered by the
 * real stylesheet, so what is documented is what ships. Rules and reasons: docs/DESIGN_SYSTEM.md.
 */
const swatches: { name: string; token: string; hex: string; use: string }[] = [
  { name: "Indigo 500", token: "--p-indigo-500", hex: "#5b5ce2", use: "Brand fill, hero, bands. White text 5.1:1" },
  { name: "Indigo 600", token: "--p-indigo-600", hex: "#4a4bd0", use: "Hover" },
  { name: "Indigo 800", token: "--p-indigo-800", hex: "#3f3bbf", use: "Accent TEXT on white (8:1), pressed" },
  { name: "Night 900", token: "--p-night-900", hex: "#14123a", use: "Night band: pictures, gallery, footer" },
  { name: "Night 800", token: "--p-night-800", hex: "#1d1a52", use: "Cards on night" },
  { name: "Spark 400", token: "--p-spark-400", hex: "#ffb454", use: "The one warm accent: underline, dots, links on night. Never text on white" },
  { name: "Ink", token: "--p-ink", hex: "#15132b", use: "Body text and text under headings" },
  { name: "Lavender 50", token: "--p-lav-50", hex: "#f6f5ff", use: "Cool-white band" },
  { name: "Lavender 100", token: "--p-lav-100", hex: "#ecebff", use: "Raised rows, inputs, lanes" },
  { name: "Lavender 200", token: "--p-lav-200", hex: "#d3d0ff", use: "Lavender band" },
  { name: "Lavender 300", token: "--p-lav-300", hex: "#d9d6f5", use: "Hairlines" },
  { name: "Slate 500", token: "--p-slate-500", hex: "#7d79b0", use: "UI border (3:1)" },
  { name: "Theatre", token: "--p-ember-500", hex: "#e4572e", use: "Mode colour" },
  { name: "Podcast", token: "--p-amber-500", hex: "#f2a33a", use: "Mode colour" },
  { name: "Studio", token: "--p-teal-500", hex: "#3fb3a3", use: "Mode colour" },
];
/** Indigo ramp 50 to 900. The hex values must equal tokens.css (tests/design-ramp.test.ts checks it). */
export const indigoRamp: [string, string][] = [
  ["50", "#f6f5ff"], ["100", "#ecebff"], ["200", "#d3d0ff"], ["300", "#a8a8f5"], ["400", "#7576ea"],
  ["500", "#5b5ce2"], ["600", "#4a4bd0"], ["700", "#4543c7"], ["800", "#3f3bbf"], ["900", "#2f2b9a"],
];
const WHITE = "#ffffff";
const INK = "#15132b";
const scale: [string, string, string][] = [
  ["Display XL", "--fs-display-xl (clamp 44 to 104)", "text-[length:var(--fs-display-xl)] font-extrabold leading-none tracking-[-0.035em]"],
  ["h1 Display", "--fs-display (clamp 40 to 80)", "text-[length:var(--fs-display)] font-extrabold leading-[1.02] tracking-[-0.03em]"],
  ["h2 Section title", "--fs-title (clamp 32 to 52)", "text-[length:var(--fs-title)] font-extrabold leading-[1.08] tracking-[-0.025em]"],
  ["h3 Heading", "--fs-heading (clamp 22 to 28)", "text-[length:var(--fs-heading)] font-bold leading-tight"],
  ["h4 Subheading", "18 px", "text-lg font-bold"],
  ["Body L", "18 / 1.7", "text-lg"],
  ["Body", "16 / 1.65 (the default)", "text-base"],
  ["Small", "14 / 1.5", "text-sm"],
  ["Caption and overline", "12, never smaller", "text-xs uppercase tracking-[0.14em] font-semibold"],
];

export default async function DesignPage() {
  await requireRole("dashboard");
  await ensureCatalog();
  return (
    <>
      <H1>Design system</H1>
      <p className="mb-6 max-w-3xl text-muted">
        THIRD SPACE Phase 2 (podyx family): a light, white-dominant canvas, one indigo accent used sparingly, night only in the footer and as the dark theme, one warm spark accent on dark. This page renders the real tokens; the rules are in
        <code className="mx-1">docs/DESIGN_SYSTEM.md</code>.
      </p>
      <div className="grid gap-4">
        <Card title="Colour (60 / 30 / 10)">
          <p className="mb-3 text-sm text-muted">About 60% neutrals (white, lavender, ink), 30% indigo, 10% spark. Pictures are warm; the UI answers them with night and spark, never with red.</p>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" data-testid="swatches">
            {swatches.map((s) => (
              <li key={s.token} className="flex items-center gap-3 rounded-xl border border-line p-2">
                <span className="h-12 w-12 shrink-0 rounded-lg border border-line" style={{ background: `var(${s.token})` }} />
                <span className="text-sm">
                  <strong>{s.name}</strong> <span className="text-faint">{s.hex}</span>
                  <br />
                  <span className="text-muted">{s.use}</span>
                </span>
              </li>
            ))}
          </ul>
        </Card>

        <Card title="Indigo ramp 50 to 900, with measured contrast">
          <p className="mb-3 text-sm text-muted">Ratios are WCAG 2.x, computed here from the hex values. AA needs 4.5:1 for body text, 3:1 for large text and UI boundaries. Pairs that fail are marked and not used for that purpose.</p>
          <div className="overflow-x-auto">
            <table className="ts-table" data-testid="indigo-ramp">
              <thead>
                <tr><th>Step</th><th>Hex</th><th>On white</th><th>Ink on it</th><th>White on it</th></tr>
              </thead>
              <tbody>
                {indigoRamp.map(([step, hex]) => {
                  const onWhite = contrastRatio(hex, WHITE);
                  const ink = contrastRatio(INK, hex);
                  const white = contrastRatio(WHITE, hex);
                  const mark = (r: number) => (r >= AA.text ? "AA" : r >= AA.large ? "large only" : "fails");
                  return (
                    <tr key={step}>
                      <td><span className="mr-2 inline-block h-4 w-4 rounded-lg border border-line align-middle" style={{ background: hex }} />{step}</td>
                      <td>{hex}</td>
                      <td>{onWhite.toFixed(2)} ({mark(onWhite)})</td>
                      <td>{ink.toFixed(2)} ({mark(ink)})</td>
                      <td>{white.toFixed(2)} ({mark(white)})</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-sm text-muted">Rule of use: 700 to 900 are the text and link steps on white; 500 is the button fill with white text; 50 to 200 are surfaces with ink text. Fix a failing pair by moving the ramp step, never by weakening the brand. Distance from podyx blue (#2449ef), measured in HSL: hue 239° against 229°, saturation 70% against 86%, lightness 62% against 54%. Ours is more violet, softer and lighter.</p>
        </Card>

        <Card title="Bands (section rhythm)">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {[
              ["ts-band-dark", "Indigo: kept as an option (no page uses it as the hero any more)"],
              ["ts-band-night", "Night: footer and the dark theme"],
              ["ts-band-light", "Cool white: alternating sections, experience rows, gallery"],
              ["ts-band-soft", "Soft canvas: home hero and page headers (same colour as cool white)"],
              ["ts-band-lavender", "Lavender: soft statements"],
              ["", "White: default page"],
            ].map(([cls, label]) => (
              <div key={label} className={`${cls} rounded-xl border border-line p-4`}>
                <p className="font-bold">{cls || "page"}</p>
                <p className="mt-1 text-sm text-muted">{label}</p>
                <div className="mt-3 flex gap-2">
                  <span className="ts-btn ts-btn-primary">Primary</span>
                  <span className="ts-btn ts-btn-ghost">Ghost</span>
                </div>
              </div>
            ))}
          </div>
          <p className="mt-3 text-sm text-muted">Home order (Phase 2): soft hero, white services, stats, cool-white rows, cool-white features, white steps, lavender statement, white prices, cool-white gallery, cool-white visit panel, white location, white FAQ, night footer.</p>
        </Card>

        <Card title="Type scale (one fluid scale)">
          <ul className="divide-y divide-line/60">
            {scale.map(([name, spec, cls]) => (
              <li key={name} className="grid gap-1 py-3 md:grid-cols-[200px_1fr] md:items-baseline">
                <span className="text-sm text-muted">
                  <strong className="text-text">{name}</strong>
                  <br />
                  {spec}
                </span>
                <span className={cls} style={{ fontFamily: name.startsWith("Body") || name === "Small" || name.startsWith("Caption") ? "var(--font-sans)" : "var(--font-heading)" }}>
                  Your Voice. Your Space.
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-sm text-muted">Headings: Bricolage Grotesque 700 to 800. Text and Devanagari: Poppins. Section titles and page titles are left-aligned. Devanagari (if a string ever uses it) falls back to Poppins, which is loaded with its Devanagari subset: the heading stack is Bricolage Grotesque, then Poppins. All current Hindi copy is Hinglish (Latin script).</p>
        </Card>

        <div className="grid gap-4 lg:grid-cols-2">
          <Card title="Shape and elevation">
            <div className="flex flex-wrap items-end gap-4">
              {[
                ["8", "Badges", "8px"],
                ["12", "Fields", "12px"],
                ["20", "Cards, pictures", "20px"],
                ["pill", "Buttons, chips, tabs", "999px"],
              ].map(([n, l, r]) => (
                <div key={n} className="text-center text-xs">
                  <div className="h-16 w-24 border-2 border-brand bg-raised" style={{ borderRadius: r }} />
                  {n}
                  <br />
                  {l}
                </div>
              ))}
            </div>
            <div className="mt-5 flex flex-wrap gap-5">
              {[
                ["Elevation 1", "var(--elev-1)", "Cards"],
                ["Elevation 2", "var(--elev-2)", "Pictures, hover"],
                ["Elevation 3", "var(--elev-3)", "Hero picture"],
              ].map(([n, sh, l]) => (
                <div key={n} className="h-20 w-36 rounded-2xl bg-card p-3 text-xs" style={{ boxShadow: sh }}>
                  <strong>{n}</strong>
                  <br />
                  {l}
                </div>
              ))}
            </div>
          </Card>

          <Card title="Buttons, tabs, badges">
            <div className="flex flex-wrap items-center gap-3">
              <span className="ts-btn ts-btn-primary">Primary</span>
              <span className="ts-btn ts-btn-ghost">Ghost</span>
              <span className="ts-btn ts-btn-dark">Outline</span>
              <span className="ts-btn ts-btn-primary ts-btn-lg">Large</span>
              <span className="ts-btn ts-btn-primary" aria-disabled="true">Disabled</span>
            </div>
            <div className="mt-4 flex items-center gap-3">
              <ModeBadge mode="theatre" />
              <ModeBadge mode="podcast" />
              <ModeBadge mode="studio" />
              <span className="text-sm text-muted">Mode badges keep their own colours on every surface.</span>
            </div>
            <div className="ts-band-night mt-4 rounded-xl p-4">
              <p className="ts-eyebrow">Eyebrow with spark dot</p>
              <p className="mt-2 text-2xl font-extrabold" style={{ fontFamily: "var(--font-heading)" }}>
                <span className="ts-mark">Underline in spark</span>
              </p>
            </div>
          </Card>
        </div>

        <Card title="Pictures and shapes">
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <div className="ts-media aspect-video w-full" style={{ background: "linear-gradient(135deg,#ffb454,#e4572e 55%,#14123a)" }} />
              <p className="mt-2 text-sm text-muted">
                One frame for every photo: <code>.ts-media</code>: radius 28, elevation 2, a 1px hairline (white on indigo and night). Room pictures are warm: put them on white, cool white or night, never directly on indigo without the frame.
              </p>
            </div>
            <div className="ts-band-dark relative h-48 overflow-hidden rounded-2xl">
              <GlassShapes variant="band" />
              <p className="relative p-5 text-2xl font-extrabold" style={{ fontFamily: "var(--font-heading)" }}>
                Glossy shapes: CSS only
              </p>
            </div>
          </div>
          <p className="mt-3 text-sm text-muted">Visual languages: photographs for rooms, glossy 3D shapes for banners, flat line illustrations only for empty and error states. Never mixed in one block.</p>
        </Card>
      </div>

      <h2 className="mb-3 mt-8 text-2xl font-bold">Component library</h2>
      <p className="mb-4 max-w-3xl text-sm text-muted">Every component in every state, in the light theme and the dark theme, with English and Hinglish labels. 44 px minimum touch targets; focus uses one ring token; state is never colour alone.</p>
      <div className="grid gap-6" data-testid="component-library">
        <Library theme="light" />
        <Library theme="dark" />
      </div>
    </>
  );
}
