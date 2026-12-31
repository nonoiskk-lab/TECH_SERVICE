import { describe, it, expect, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { DEMO_PACKAGE_ID, bookablePackages, demoPackage, demoPackageEnabled, fromPrice, packages, syncDemoPackage } from "@/config/packages";
import { buildQuote } from "@/lib/pricing";
import type { Package } from "@/config/site";

describe("₹1 demo package (preview only)", () => {
  it("is on only while THIRD_SPACE_DEMO_PACKAGE=1 is set", () => {
    expect(demoPackageEnabled({ VERCEL_ENV: "production" })).toBe(false);
    expect(demoPackageEnabled({ THIRD_SPACE_DEMO_PACKAGE: "0" })).toBe(false);
    expect(demoPackageEnabled({ THIRD_SPACE_DEMO_PACKAGE: "1", VERCEL_ENV: "production" })).toBe(true);
  });
  it("is unlisted: only its own direct link shows it", () => {
    syncDemoPackage(packages, true);
    expect(bookablePackages(false).some((p) => p.id === DEMO_PACKAGE_ID)).toBe(false);
    expect(bookablePackages(true).some((p) => p.id === DEMO_PACKAGE_ID)).toBe(false);
    expect(bookablePackages(false, DEMO_PACKAGE_ID).some((p) => p.id === DEMO_PACKAGE_ID)).toBe(true);
    expect(fromPrice(false)).toBeGreaterThan(100);
    syncDemoPackage(packages, false);
  });
  it("is added or removed in place", () => {
    const list: Package[] = [];
    syncDemoPackage(list, true);
    syncDemoPackage(list, true);
    expect(list.map((p) => p.id)).toEqual([DEMO_PACKAGE_ID]);
    syncDemoPackage(list, false);
    expect(list).toEqual([]);
  });
  it("asks exactly ₹1.00 now with the default 50% advance (₹1.99 with 18% GST in total)", () => {
    const session = { minutes: 30, basePrice: demoPackage.price, label: demoPackage.name } as unknown as Parameters<typeof buildQuote>[3];
    const q = buildQuote(demoPackage, [], undefined, session, 50, { addOns: [], taxPercent: 18 })!;
    expect(q.total).toBe(199);
    expect(q.advance).toBe(100);
  });
});
