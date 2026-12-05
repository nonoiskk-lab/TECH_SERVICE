import { dictionaries } from "@/i18n";
import { getPackage } from "@/config/packages";
import { ModeBadge } from "@/components/mode-badge";
import { StatusBadge } from "@/components/status-badge";
import { ModalDialog } from "@/components/modal";
import { DeviceFrame, Faq, PackageCard, PhotoFrame, Skeleton, StatBlock, StickyActionBar, Toast } from "@/components/ui";

/**
 * Component library, every component in every state, in ONE theme. The page renders it twice: light (the default) and dark (the night
 * band), and each row carries English and Hinglish labels, so both themes and both locales are on screen at once.
 * Hover, focus and active are SHOWN with data-state (the real :hover, :focus-visible and :active rules apply the same declarations).
 */
const en = dictionaries.en;
const hi = dictionaries.hi;

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-line p-4" data-testid={`lib-${title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}>
      <h3 className="mb-3 font-sans text-sm font-bold uppercase tracking-[0.1em] text-muted">{title}</h3>
      {children}
    </section>
  );
}

const Cap = ({ children }: { children: React.ReactNode }) => <span className="mt-1 block text-xs text-muted">{children}</span>;

export function Library({ theme }: { theme: "light" | "dark" }) {
  const pkg = getPackage("podcast");
  const states: ["default" | "hover" | "focus" | "active", string][] = [
    ["default", ""],
    ["hover", "hover"],
    ["focus", "focus"],
    ["active", "active"],
  ];
  return (
    <div className={theme === "dark" ? "ts-band-night rounded-2xl p-4 sm:p-6" : "rounded-2xl p-4 sm:p-6"} data-testid={`library-${theme}`}>
      <p className="mb-4 text-sm text-muted">
        {theme === "light" ? "Light theme (default)" : "Dark theme (night band, kept working)"}. Labels shown in English and Hinglish.
      </p>
      <div className="grid gap-4 lg:grid-cols-2">
        <Block title="Button">
          <div className="grid gap-3">
            {(["primary", "ghost"] as const).map((kind) => (
              <div key={kind} className="flex flex-wrap items-start gap-3">
                {states.map(([name, ds]) => (
                  <span key={name} className="text-center">
                    <button type="button" className={`ts-btn ts-btn-${kind}`} data-state={ds || undefined}>
                      {en.nav.book}
                    </button>
                    <Cap>{kind} {name}</Cap>
                  </span>
                ))}
                <span className="text-center">
                  <button type="button" className={`ts-btn ts-btn-${kind}`} disabled>
                    {hi.nav.book}
                  </button>
                  <Cap>{kind} disabled</Cap>
                </span>
                <span className="text-center">
                  <button type="button" className={`ts-btn ts-btn-${kind}`} data-loading="true" aria-busy="true" aria-label={en.nav.book}>
                    {en.nav.book}
                  </button>
                  <Cap>{kind} loading</Cap>
                </span>
              </div>
            ))}
          </div>
        </Block>

        <Block title="Input and select">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm">
              Default
              <input className="ts-input mt-1" defaultValue="" placeholder="Name" />
            </label>
            <label className="text-sm">
              Focus
              <input className="ts-input mt-1" data-state="focus" defaultValue="Asha" />
            </label>
            <label className="text-sm">
              Error
              <input className="ts-input mt-1" aria-invalid="true" aria-describedby={`err-${theme}`} defaultValue="98" />
              <span id={`err-${theme}`} className="ts-field-error block">Enter a 10-digit number.</span>
            </label>
            <label className="text-sm">
              Disabled
              <input className="ts-input mt-1" disabled defaultValue="Locked" />
            </label>
            <label className="text-sm">
              Select
              <select className="ts-input mt-1" defaultValue="60">
                <option value="60">60 min</option>
                <option value="90">90 min</option>
              </select>
            </label>
            <label className="text-sm">
              Select disabled
              <select className="ts-input mt-1" disabled>
                <option>60 min</option>
              </select>
            </label>
          </div>
        </Block>

        <Block title="Checkbox and radio">
          <div className="flex flex-wrap gap-x-6">
            <label className="ts-check"><input type="checkbox" /> Default</label>
            <label className="ts-check"><input type="checkbox" defaultChecked /> Checked</label>
            <label className="ts-check"><input type="checkbox" disabled /> Disabled</label>
            <span className="ts-check" data-error="true"><input type="checkbox" aria-label="Accept the rules" /> Accept the rules <strong>(required)</strong></span>
            <label className="ts-check"><input type="radio" name={`r-${theme}`} defaultChecked /> Selected</label>
            <label className="ts-check"><input type="radio" name={`r-${theme}`} /> Option</label>
            <label className="ts-check"><input type="radio" name={`r2-${theme}`} disabled /> Disabled</label>
          </div>
        </Block>

        <Block title="Slot chip and calendar day cell">
          <div className="flex flex-wrap gap-2">
            <button type="button" className="ts-chip">4:00 PM</button>
            <button type="button" className="ts-chip" data-selected="true">5:00 PM</button>
            <button type="button" className="ts-chip" data-status="held" disabled>Held</button>
            <button type="button" className="ts-chip" data-status="booked" disabled>Booked</button>
            <button type="button" className="ts-chip" data-status="past" disabled>Past</button>
          </div>
          <Cap>available, selected, held, booked, past (booked is struck through, held is dashed: not colour only)</Cap>
          <div className="mt-3 flex flex-wrap gap-2">
            <span className="relative flex h-11 w-11 items-center justify-center rounded-xl border border-line bg-card text-sm tabular-nums text-text">12</span>
            <span className="relative flex h-11 w-11 items-center justify-center rounded-xl bg-brand text-sm font-semibold tabular-nums text-on-brand">13</span>
            <span className="relative flex h-11 w-11 items-center justify-center rounded-xl bg-raised text-sm tabular-nums text-faint line-through">14</span>
            <span className="relative flex h-11 w-11 items-center justify-center rounded-xl text-sm tabular-nums text-faint">15</span>
          </div>
          <Cap>day cell: available, selected, full, unavailable (same classes as the booking calendar)</Cap>
        </Block>

        <Block title="Hold countdown banner">
          <div className="ts-card ts-glow flex items-center justify-between gap-3 px-4 py-3" role="status">
            <span className="text-sm">{en.book.holdLabel}: <strong>Sat 12 Dec, 5:00 PM – 6:30 PM</strong></span>
            <span className="font-heading text-xl font-extrabold tabular-nums text-accent">14:32</span>
          </div>
          <Cap>sample time, same classes as the booking page</Cap>
        </Block>

        <Block title="Badge, status and tabs">
          <div className="flex flex-wrap items-center gap-3">
            <ModeBadge mode="theatre" />
            <ModeBadge mode="podcast" />
            <ModeBadge mode="studio" />
            <StatusBadge status="confirmed" label="Confirmed" />
            <StatusBadge status="pending_payment" label="Pending" />
            <StatusBadge status="cancelled" label="Cancelled" />
            <StatusBadge status="completed" label="Completed" />
          </div>
          <div className="mt-3 flex flex-wrap gap-2" role="tablist" aria-label="Tabs sample">
            <button role="tab" aria-selected="true" className="ts-tab" type="button">All</button>
            <button role="tab" aria-selected="false" className="ts-tab" type="button">Theatre</button>
            <button role="tab" aria-selected="false" className="ts-tab" type="button">Podcast</button>
          </div>
        </Block>

        <Block title="Package card">{pkg ? <PackageCard pkg={pkg} t={en} locale="en" bookable bookHref="/book" /> : <p>No package</p>}</Block>

        <Block title="Accordion">
          <Faq
            items={[
              { q: "Can I book without paying online?", a: "Sample answer text, one or two short lines." },
              { q: "Hinglish: Kya main time badal sakta hoon?", a: "Sample answer text." },
            ]}
          />
        </Block>

        <Block title="Section header and stat block">
          <p className="ts-eyebrow mb-3">Eyebrow</p>
          <h2 className="text-[length:var(--fs-title)]">Section title</h2>
          <p className="mt-2 max-w-md text-muted">One line of intro under the title.</p>
          <div className="mt-4 grid grid-cols-2 gap-4">
            <StatBlock figure="₹799" label="Sample figure. Real pages read it from the catalogue." />
            <StatBlock figure="3" label="Sample figure with a short label." />
          </div>
        </Block>

        <Block title="Testimonial block">
          <figure className="ts-card ts-glow p-6">
            <p className="text-accent" aria-label="5/5">★★★★★</p>
            <blockquote className="mt-2 text-muted">“Layout sample only, not a review.”</blockquote>
            <figcaption className="mt-4 text-sm"><strong>Name</strong> <span className="text-faint">· Role</span></figcaption>
          </figure>
        </Block>

        <Block title="Photo frame and device frame">
          <div className="grid grid-cols-2 items-start gap-4">
            <div>
              <PhotoFrame ratio="4x3"><div className="h-full w-full bg-raised" /></PhotoFrame>
              <Cap>4:3 locked. Also 16:9, 1:1, 3:4.</Cap>
            </div>
            <DeviceFrame label="Phone frame sample"><div className="h-full w-full bg-raised p-3 text-xs">Screen</div></DeviceFrame>
          </div>
        </Block>

        <Block title="Toast, modal, action bar, skeleton">
          <div className="grid gap-3">
            <Toast tone="success" label="Saved.">Your slot is held.</Toast>
            <Toast tone="error" label="Error.">That slot was just taken.</Toast>
            <ModalDialog trigger="Open modal" title="Modal title" closeLabel="Close">Short text. Escape or Close dismisses it.</ModalDialog>
            <StickyActionBar isStatic>
              <span className="text-sm font-semibold">₹1,120 now</span>
              <span className="ts-btn ts-btn-primary">{en.nav.book}</span>
            </StickyActionBar>
            <div className="grid gap-2">
              <Skeleton className="h-4 w-2/3" />
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="h-16 w-full" />
            </div>
          </div>
        </Block>
      </div>
    </div>
  );
}
