import { describe, it, expect, afterAll, vi } from "vitest";
import { PrismaClient } from "@prisma/client";

let mockHeaders = new Map<string, string>();
vi.mock("next/headers", () => ({ headers: async () => ({ get: (k: string) => mockHeaders.get(k.toLowerCase()) ?? null }) }));

process.env.DATABASE_URL = process.env.TEST_DATABASE_URL ?? "postgresql://thirdspace:thirdspace@localhost:5432/thirdspace_test";
delete process.env.RATE_LIMIT_DISABLED;
const prisma = new PrismaClient({ datasources: { db: { url: process.env.DATABASE_URL } } });
afterAll(async () => { await prisma.rateLimit.deleteMany({ where: { key: { startsWith: "vitest:" } } }); await prisma.$disconnect(); });

describe("rate limiter (Postgres-backed)", () => {
  it("allows up to the limit then refuses", async () => {
    const { rateLimit } = await import("@/server/rate-limit");
    const key = `vitest:${Date.now()}:a`;
    const results = [];
    for (let i = 0; i < 7; i++) results.push(await rateLimit(key, 5, 3600));
    expect(results).toEqual([true, true, true, true, true, false, false]);
  });
  it("keeps separate keys separate", async () => {
    const { rateLimit } = await import("@/server/rate-limit");
    const a = `vitest:${Date.now()}:b1`;
    for (let i = 0; i < 3; i++) await rateLimit(a, 2, 3600);
    expect(await rateLimit(a, 2, 3600)).toBe(false);
    expect(await rateLimit(`vitest:${Date.now()}:b2`, 2, 3600)).toBe(true);
  });
  it("holds under parallel callers: exactly `limit` pass", async () => {
    const { rateLimit } = await import("@/server/rate-limit");
    const key = `vitest:${Date.now()}:c`;
    const res = await Promise.all(Array.from({ length: 20 }, () => rateLimit(key, 5, 3600)));
    expect(res.filter(Boolean).length).toBe(5);
  });
});

describe("clientKey (IP used for per-IP rate limiting)", () => {
  it("uses the LAST X-Forwarded-For hop, not the client-suppliable first one", async () => {
    const { clientKey } = await import("@/server/rate-limit");
    mockHeaders = new Map([["x-forwarded-for", "1.2.3.4, 5.6.7.8"]]);
    const real = await clientKey("p");
    // A client can set the header to anything, including a fake chain ending in the same spoofed value -
    // but it cannot forge the last hop, which Vercel's own edge appends. Two different made-up first
    // entries ending in the same real IP must land in the same bucket.
    mockHeaders = new Map([["x-forwarded-for", "9.9.9.9, 5.6.7.8"]]);
    expect(await clientKey("p")).toBe(real);
    // A different last hop (a different real client) must land in a different bucket.
    mockHeaders = new Map([["x-forwarded-for", "1.2.3.4, 5.6.7.9"]]);
    expect(await clientKey("p")).not.toBe(real);
  });

  it("falls back to x-real-ip, then a fixed key, when there is no forwarded-for", async () => {
    const { clientKey } = await import("@/server/rate-limit");
    mockHeaders = new Map([["x-real-ip", "5.6.7.8"]]);
    const viaRealIp = await clientKey("p");
    mockHeaders = new Map([["x-forwarded-for", "5.6.7.8"]]);
    expect(await clientKey("p")).toBe(viaRealIp);
    mockHeaders = new Map();
    expect(await clientKey("p")).toBe(await clientKey("p"));
  });
});
