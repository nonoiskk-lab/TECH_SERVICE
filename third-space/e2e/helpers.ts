import { expect, type APIRequestContext, type Page, type TestInfo } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { randomBytes, scrypt as scryptCb } from "node:crypto";
import { promisify } from "node:util";

const scrypt = promisify(scryptCb) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>;

/** Mirrors src/server/admin/auth.ts's hashPassword, so tests can seed a StaffUser with a known password directly. */
async function testHashPassword(pw: string) {
  const salt = randomBytes(16);
  const key = await scrypt(pw, salt, 64);
  return `scrypt$${salt.toString("base64")}$${key.toString("base64")}`;
}

export const TEST_PASSWORD = "test-password-123";

export const isOpen = (info: TestInfo) => info.project.name === "gate-open";

const helpersDb = new PrismaClient({ datasources: { db: { url: process.env.TEST_DATABASE_URL ?? "postgresql://thirdspace:thirdspace@localhost:5432/thirdspace_test" } } });

/**
 * Pick a date at least `offset` days after the first bookable date that still
 * has a free slot. Tests share a database across runs, so earlier days fill up.
 */
export async function chooseDate(page: Page, offset: number) {
  const input = page.getByTestId("date-input");
  const min = (await input.getAttribute("min"))!;
  const max = (await input.getAttribute("max"))!;
  for (let k = offset; ; k += 9) {
    const d = new Date(`${min}T12:00:00+05:30`);
    d.setUTCDate(d.getUTCDate() + k);
    const iso = d.toISOString().slice(0, 10);
    if (iso > max) throw new Error("No free date left in the booking window; use a fresh test database");
    await input.fill(iso);
    await expect(page.locator('[data-testid="slot"]').first().or(page.getByText(/No slots left|slot khaali nahi/))).toBeVisible();
    await page.waitForLoadState("networkidle");
    if ((await page.locator('[data-testid="slot"][data-status="available"]').count()) > 0) return iso;
  }
}

export async function firstAvailableSlot(page: Page) {
  return page.locator('[data-testid="slot"][data-status="available"]').first();
}

/** Guest Stepper: click + or - until the count shows `n`. */
export async function setGuests(page: Page, n: number) {
  const out = page.getByTestId("guest-count");
  for (let i = 0; i < 12; i++) {
    const cur = Number((await out.innerText()).trim());
    if (cur === n) return;
    await page.getByTestId(cur < n ? "guest-plus" : "guest-minus").click();
  }
  await expect(out).toHaveText(String(n));
}

export async function fillDetailsAndVerify(page: Page, phone = "9876543210") {
  await page.getByTestId("guest-name").fill("Test Guest");
  await page.getByTestId("guest-email").fill("guest@thirdspace.in");
  await page.getByTestId("guest-phone").fill(phone);
  await page.getByTestId("send-otp").click();
  await page.getByTestId("otp-input").fill("123456");
  await page.getByTestId("verify-otp").click();
  await expect(page.getByTestId("otp-status")).toHaveText(/verified|verify ho gaya/i);
}

/** Tick the single terms box (declaration, venue rules, cancellation policy and, for studio services, recording consent). */
export async function acceptTerms(page: Page) {
  await page.getByTestId("consent-terms").check();
}

/** Open the "Read more" panel under the terms box. */
export async function openTerms(page: Page) {
  const btn = page.getByTestId("terms-read-more");
  if ((await btn.getAttribute("aria-expanded")) !== "true") await btn.click();
  await expect(page.getByTestId("terms-panel")).toBeVisible();
}

/**
 * Logs in as a seeded super_admin test account via email + password (seeded directly with a known
 * password hash, same as a real account after it finishes /admin/setup). A fresh email every call, not
 * a shared one, so parallel tests never contend on the same row. The name stays "Asha (test)" — several
 * specs assert that exact string.
 */
export async function adminLogin(page: Page) {
  const email = `asha+${Date.now()}-${Math.random().toString(36).slice(2, 8)}@thirdspace.test`;
  await helpersDb.staffUser.create({ data: { email, name: "Asha (test)", role: "super_admin", active: true, passwordHash: await testHashPassword(TEST_PASSWORD) } });
  await staffLogin(page, email);
  await expect(page.getByTestId("readiness")).toBeVisible();
}

/** Creates a bare active StaffUser with no password yet, for tests that drive the real /admin/setup flow themselves. */
export async function createStaffAccount(email: string, role = "super_admin") {
  await helpersDb.staffUser.create({ data: { email, name: "Pw Test", role, active: true } });
}

/** Sets TEST_PASSWORD as an already-created StaffUser's password directly, standing in for the real /admin/setup flow. */
export async function setStaffPassword(email: string) {
  await helpersDb.staffUser.update({ where: { email }, data: { passwordHash: await testHashPassword(TEST_PASSWORD) } });
}

/** Logs a given, already-created StaffUser email into the staff portal (not super_admin) via email + password. */
export async function staffLogin(page: Page, email: string) {
  await page.goto("/admin/login");
  await page.getByTestId("login-email").fill(email);
  await page.getByTestId("admin-login-password").fill(TEST_PASSWORD);
  await page.getByTestId("login-submit").click();
}

/** Books a podcast slot through the UI and returns the booking ID. */
export async function bookPodcast(page: Page, offset: number) {
  await page.goto("/book?package=podcast");
  await chooseDate(page, offset);
  await (await firstAvailableSlot(page)).click();
  await expect(page.getByTestId("hold-banner")).toBeVisible();
  await setGuests(page, 2);
  await fillDetailsAndVerify(page);
  await acceptTerms(page);
  await page.getByTestId("pay-button").click();
  await expect(page.getByTestId("booking-id")).toHaveText(/^TS-/);
  return (await page.getByTestId("booking-id").textContent())!.trim();
}

/** Adds a licensed title through the admin panel and returns its unique name. */
export async function addTitle(page: Page, runtimeMinutes: number) {
  await adminLogin(page);
  const name = `Test Title ${Date.now().toString(36)}`;
  await page.goto("/admin/titles");
  const form = page.getByTestId("title-form");
  await form.getByLabel("Title", { exact: true }).fill(name);
  await form.getByLabel("Runtime (minutes)").fill(String(runtimeMinutes));
  await form.getByLabel("Language").fill("Hindi");
  await form.getByLabel("Licence reference").fill("TEST-LIC-001");
  await form.getByRole("checkbox").check();
  await form.getByRole("button", { name: "Add title" }).click();
  await expect(form.getByRole("status")).toContainText(`Added ${name}`);
  return name;
}

/**
 * First day from `fromDay` days ahead with a free podcast slot of `duration` minutes, via the public API.
 * The test database keeps data between runs, so fixed days fill up; tests search instead.
 */
export async function freeApiSlot(request: APIRequestContext, fromDay: number, duration: number, step = 1) {
  // Random start offset so parallel tests (and both gate projects) rarely pick the same day.
  const jitter = Math.floor(Math.random() * 5) * step;
  // The booking window is 60 days from the first bookable date; never search past day 58.
  for (let k = fromDay + jitter; k < Math.min(fromDay + jitter + 15 * step, 58); k += step) {
    const day = new Date(Date.now() + k * 86400_000).toISOString().slice(0, 10);
    const slots = (await (await request.get(`/api/availability?date=${day}&packageId=podcast&duration=${duration}`)).json()).slots as { start: string; status: string }[];
    const free = slots.find((s) => s.status === "available");
    if (free) return { day, start: free.start, slots };
  }
  throw new Error("No free podcast slot found; use a fresh test database");
}
