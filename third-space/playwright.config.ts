import { defineConfig } from "@playwright/test";

/**
 * e2e at 390px for both Legal Gate states. One production build serves two
 * servers: gate closed on :3100 and gate open on :3101, sharing a test
 * database that `npm run test:e2e` migrates first (it never resets data;
 * tests pick free slots, so they tolerate earlier runs). Run `npm run build` first.
 */
export const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL ?? "postgresql://thirdspace:thirdspace@localhost:5432/thirdspace_test";

/** A BharatQR payload (valid checksum) for the test UPI ID, so the UPI server shows a "printed bank QR" like the venue's. */
export const UPI_TEST_QR = "00020101021126400010A0000005240122thirdspace.test@okaxis5802IN5911THIRD SPACE6007DHANBAD6304F2AC";

const contactEnv = {
  DATABASE_URL: TEST_DATABASE_URL,
  ADMIN_PASSWORD: "test-staff-password",
  AUTH_SECRET: "test-auth-secret-at-least-16-chars",
  PAYMENTS_MODE: "mock",
  RATE_LIMIT_DISABLED: "1",
  OTP_MODE: "mock",
  ADMIN_OTP_MODE: "mock",
  RAZORPAY_WEBHOOK_SECRET: "test-webhook-secret",
};

// reducedMotion: transitions are switched off by the stylesheet, so axe never measures a colour half-way through a 250 ms transition.
const use = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, reducedMotion: "reduce" as const };

export default defineConfig({
  testDir: "./e2e",
  timeout: 45_000,
  fullyParallel: true,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: { trace: "off" },
  projects: [
    { name: "gate-closed", testIgnore: /live\.spec|razorpay\.spec|upi\.spec|booking-only\.spec/, use: { ...use, baseURL: "http://localhost:3100" } },
    { name: "gate-open", testIgnore: /live\.spec|razorpay\.spec|upi\.spec|booking-only\.spec/, use: { ...use, baseURL: "http://localhost:3101" } },
    // Settings of the live site without Razorpay keys or an SMS provider.
    { name: "live-mode", testMatch: /live\.spec/, use: { ...use, baseURL: "http://localhost:3102" } },
    // Razorpay mode against a local stand-in for the Razorpay API (tests/stubs/razorpay-stub.mjs): the real adapter code makes real HTTP calls.
    { name: "razorpay-stub", testMatch: /razorpay\.spec/, use: { ...use, baseURL: "http://localhost:3103" } },
    // UPI and QR mode: guests pay the venue's UPI ID, staff confirm each payment.
    { name: "upi-mode", testMatch: /upi\.spec/, use: { ...use, baseURL: "http://localhost:3104" } },
    // Booking-only mode: marketing pages redirect to /book, the header and footer carry only booking links.
    { name: "booking-only", testMatch: /booking-only\.spec/, use: { ...use, baseURL: "http://localhost:3105" } },
  ],
  webServer: [
    {
      command: "node tests/stubs/razorpay-stub.mjs 3199",
      url: "http://localhost:3199/__test/calls",
      reuseExistingServer: !process.env.CI,
    },
    {
      command: "npx next start -p 3105",
      url: "http://localhost:3105/api/public-config",
      env: { ...contactEnv, THIRD_SPACE_LEGAL_GATE: "closed", SITE_MODE: "booking" },
      reuseExistingServer: !process.env.CI,
    },
    {
      command: "npx next start -p 3104",
      url: "http://localhost:3104/api/public-config",
      env: { ...contactEnv, THIRD_SPACE_LEGAL_GATE: "closed", PAYMENTS_MODE: "upi", THIRD_SPACE_UPI_ID: "thirdspace.test@okaxis", THIRD_SPACE_UPI_NAME: "THIRD SPACE", THIRD_SPACE_UPI_QR: UPI_TEST_QR, CRON_SECRET: "e2e-cron-secret", THIRD_SPACE_UPI_MAX_UNVERIFIED_PER_IP: "50" },
      reuseExistingServer: !process.env.CI,
    },
    {
      command: "npx next start -p 3103",
      url: "http://localhost:3103/api/public-config",
      env: {
        ...contactEnv,
        THIRD_SPACE_LEGAL_GATE: "closed",
        PAYMENTS_MODE: "mock",
        RAZORPAY_KEY_ID: "rzp_test_stubkey",
        RAZORPAY_KEY_SECRET: "stub-secret-for-tests",
        RAZORPAY_API_BASE: "http://localhost:3199",
        RAZORPAY_WEBHOOK_SECRET: "test-webhook-secret",
      },
      reuseExistingServer: !process.env.CI,
    },
    {
      command: "npx next start -p 3100",
      url: "http://localhost:3100/api/public-config",
      env: { ...contactEnv, THIRD_SPACE_LEGAL_GATE: "closed" },
      reuseExistingServer: !process.env.CI,
    },
    {
      command: "npx next start -p 3101",
      url: "http://localhost:3101/api/public-config",
      env: { ...contactEnv, THIRD_SPACE_LEGAL_GATE: "open" },
      reuseExistingServer: !process.env.CI,
    },
    {
      command: "npx next start -p 3102",
      url: "http://localhost:3102/api/public-config",
      env: { ...contactEnv, THIRD_SPACE_LEGAL_GATE: "closed", PAYMENTS_MODE: "venue", OTP_MODE: "off" },
      reuseExistingServer: !process.env.CI,
    },
  ],
});
