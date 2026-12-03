import { defineConfig, devices } from "@playwright/test";

const testOrigin = "http://127.0.0.1:3000";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  retries: process.env.CI ? 2 : 0,
  reporter: "html",
  use: {
    baseURL: testOrigin,
    trace: "on-first-retry",
  },
  webServer: {
    command: process.env.SAFFA_E2E_PRODUCTION === "1"
      ? "npm run start -- --hostname 127.0.0.1"
      : "npm run dev -- --hostname 127.0.0.1",
    url: `${testOrigin}/install`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    env: { NEXT_PUBLIC_SAFFA_PWA_DEV: "1" },
  },
  projects: [
    // Playwright's own Chromium download is geo-blocked in this environment
    // (403 from cdn.playwright.dev); use the system-installed Edge instead.
    { name: "msedge", use: { ...devices["Desktop Edge"], channel: "msedge" } },
    ...(process.env.SAFFA_E2E_ALL_BROWSERS === "1" ? [
      { name: "chromium", use: { ...devices["Desktop Chrome"] } },
      { name: "firefox", use: { ...devices["Desktop Firefox"] } },
      { name: "webkit", use: { ...devices["Desktop Safari"] } },
    ] : []),
  ],
});
