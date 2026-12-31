import { describe, it, expect, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { getPackage } from "@/config/packages";
import { resolveSession } from "@/lib/session";

/**
 * Regression for the owner's "Theatre booking chal hi nahi raha" report (31 Dec 2026): with zero movie
 * titles in the admin catalogue, resolveSession() used to fail NEED_TITLE with no session at all, which
 * hid the calendar and made the quote read as free. It must still hand back a usable preview.
 */
describe("resolveSession: a fixed package awaiting a title", () => {
  const theatre = getPackage("theatre-classic")!;

  it("fails NEED_TITLE but still returns the real duration and price as a preview", () => {
    const r = resolveSession(theatre, {}, [], 2);
    expect(r.ok).toBe(false);
    if (r.ok) throw new Error("unreachable");
    expect(r.reason).toBe("NEED_TITLE");
    expect(r.preview?.durationMinutes).toBe(theatre.durationMinutes);
    expect(r.preview?.basePrice).toBe(theatre.price);
  });

  it("succeeds once a matching title is chosen, with the same duration and price as the preview", () => {
    const titles = [{ id: "t1", name: "Test Title", runtimeMinutes: 100, language: "Hindi" }];
    const withoutTitle = resolveSession(theatre, {}, titles, 2);
    const withTitle = resolveSession(theatre, { titleId: "t1" }, titles, 2);
    expect(withTitle.ok).toBe(true);
    if (!withTitle.ok) throw new Error("unreachable");
    if (withoutTitle.ok) throw new Error("unreachable");
    expect(withTitle.session.durationMinutes).toBe(withoutTitle.preview?.durationMinutes);
    expect(withTitle.session.basePrice).toBe(withoutTitle.preview?.basePrice);
  });
});
