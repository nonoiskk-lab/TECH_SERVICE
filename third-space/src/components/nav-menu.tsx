"use client";

import Link from "next/link";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import {
  CalendarIcon, ChatIcon, ChevronIcon, DocIcon, HelpIcon, ImageIcon, MicIcon, PinIcon, RefundIcon, ScreenIcon, CameraIcon, TicketIcon, WalletIcon,
} from "./icons";

const ICONS = {
  theatre: ScreenIcon,
  podcast: MicIcon,
  creative: CameraIcon,
  plans: WalletIcon,
  gallery: ImageIcon,
  visit: PinIcon,
  faqs: HelpIcon,
  policies: DocIcon,
  refunds: RefundIcon,
  contact: ChatIcon,
  myBooking: TicketIcon,
  calendar: CalendarIcon,
} as const;
export type NavIcon = keyof typeof ICONS;

export type NavItem = { href: string; title: string; desc: string; icon: NavIcon };
export type NavGroup = {
  id: string;
  label: string;
  /** Small uppercase line above the list in the open panel. */
  eyebrow: string;
  items: NavItem[];
  /** One highlighted card at the side of the panel. */
  feature?: { eyebrow: string; title: string; text: string; href: string; cta: string };
};

export type NavEntry = ({ kind: "group" } & NavGroup) | { kind: "link"; href: string; label: string };

/**
 * Desktop navigation with mega-menu panels (disclosure pattern, not role="menu"): each trigger is a real button with aria-expanded.
 * Opens on click or hover (mouse only) and on Enter/Space; closes on Escape (focus goes back to the trigger), on a click outside,
 * when focus leaves, and when the page changes. Panel links are ordinary links, so they work with a keyboard and a screen reader.
 */
export function DesktopNav({ entries, ariaLabel }: { entries: NavEntry[]; ariaLabel: string }) {
  const pathname = usePathname();
  // The open panel is remembered with the page it was opened on (changing page closes it, no effect needed) and with whether a click
  // pinned it. Hover opens it unpinned; a click on an unpinned panel pins it open (so hover-then-click does not shut it); a click on a pinned one closes it.
  const [state, setState] = useState<{ id: string | null; path: string; pinned: boolean }>({ id: null, path: pathname, pinned: false });
  const open = state.path === pathname ? state.id : null;
  const pinned = state.path === pathname && state.pinned;
  const show = useCallback((id: string | null, pin = false) => setState({ id, path: pathname, pinned: id ? pin : false }), [pathname]);
  const root = useRef<HTMLElement>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const uid = useId();

  const clear = () => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    closeTimer.current = null;
  };
  const close = useCallback(() => {
    clear();
    show(null);
  }, [show]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent | TouchEvent) => {
      if (root.current && !root.current.contains(e.target as Node)) close();
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("touchstart", onDown);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("touchstart", onDown);
    };
  }, [open, close]);

  useEffect(() => () => clear(), []);

  const order = entries.map((e) => (e.kind === "group" ? { kind: "group" as const, g: e } : { kind: "link" as const, p: e }));
  const linkCls =
    "inline-flex min-h-11 items-center whitespace-nowrap rounded-md px-3 text-[15px] font-medium text-text transition-colors hover:text-accent focus-visible:outline-offset-2";

  return (
    <nav
      ref={root}
      aria-label={ariaLabel}
      className="hidden items-stretch gap-0.5 min-[1180px]:flex"
      onKeyDown={(e) => {
        if (e.key === "Escape" && open) {
          const btn = root.current?.querySelector<HTMLButtonElement>(`[data-nav-trigger="${open}"]`);
          close();
          btn?.focus();
        }
      }}
      onBlur={(e) => {
        if (root.current && !root.current.contains(e.relatedTarget as Node | null)) close();
      }}
    >
      {/* Items keep the order the owner asked for: Solutions, Features, Resources, Pricing, About us, FAQ. */}
      {order.map((o) =>
        o.kind === "link" ? (
          <Link key={o.p.href} href={o.p.href} className={linkCls} data-nav-link>
            {o.p.label}
          </Link>
        ) : (
          <div
            key={o.g.id}
            className="flex items-center"
            onMouseEnter={() => {
              if (window.matchMedia("(hover: hover)").matches) {
                clear();
                if (!pinned || open !== o.g.id) show(o.g.id, pinned && open === o.g.id);
              }
            }}
            onMouseLeave={() => {
              if (window.matchMedia("(hover: hover)").matches) {
                clear();
                closeTimer.current = setTimeout(() => setState((st) => (st.pinned ? st : { ...st, id: null })), 160);
              }
            }}
          >
            <button
              type="button"
              className={`${linkCls} gap-1.5 ${open === o.g.id ? "text-accent" : ""}`}
              aria-expanded={open === o.g.id}
              aria-controls={`${uid}-${o.g.id}`}
              data-nav-trigger={o.g.id}
              data-testid={`nav-${o.g.id}`}
              onClick={() => (open === o.g.id && pinned ? show(null) : show(o.g.id, true))}
            >
              {o.g.label}
              <ChevronIcon className={`h-4 w-4 transition-transform ${open === o.g.id ? "rotate-180" : ""}`} />
            </button>
            <div
              id={`${uid}-${o.g.id}`}
              hidden={open !== o.g.id}
              className="ts-megamenu"
              data-testid={`menu-${o.g.id}`}
            >
              <div className={`grid gap-6 p-5 lg:p-6 ${o.g.feature ? "lg:grid-cols-[minmax(0,1fr)_20rem]" : ""}`}>
                <div>
                  <p className="ts-eyebrow mb-3">{o.g.eyebrow}</p>
                  <ul className="grid gap-1 sm:grid-cols-2">
                    {o.g.items.map((it) => {
                      const Icon = ICONS[it.icon];
                      return (
                        <li key={it.href}>
                          <Link href={it.href} className="ts-menu-item" onClick={close}>
                            <span className="ts-menu-icon">
                              <Icon className="h-5 w-5" />
                            </span>
                            <span className="min-w-0">
                              <span className="block text-[15px] font-semibold text-text">{it.title}</span>
                              <span className="mt-0.5 block text-sm leading-snug text-muted">{it.desc}</span>
                            </span>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </div>
                {o.g.feature && (
                  <div className="ts-menu-feature">
                    <p className="ts-eyebrow mb-2">{o.g.feature.eyebrow}</p>
                    <p className="font-heading text-xl font-bold leading-tight tracking-tight text-text">{o.g.feature.title}</p>
                    <p className="mt-2 text-sm text-muted">{o.g.feature.text}</p>
                    <Link href={o.g.feature.href} className="ts-btn ts-btn-primary mt-4 w-full whitespace-nowrap text-[15px]" onClick={close}>
                      {o.g.feature.cta}
                    </Link>
                  </div>
                )}
              </div>
            </div>
          </div>
        ),
      )}
    </nav>
  );
}
