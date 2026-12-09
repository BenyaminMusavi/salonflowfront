import { defineConfig, devices } from "@playwright/test";
import publicRegion from "./e2e/fixtures/public-region.json";

const testPort = Number(process.env.SAFFA_E2E_PORT ?? 3000);
if (!Number.isInteger(testPort) || testPort < 1 || testPort > 65535) {
  throw new Error("SAFFA_E2E_PORT must be a valid TCP port");
}
const testOrigin = `http://127.0.0.1:${testPort}`;
const publicApiPort = Number(process.env.SAFFA_E2E_PUBLIC_API_PORT ?? 0);
if (process.env.SAFFA_E2E_PUBLIC_API_PORT !== undefined && (
  !Number.isInteger(publicApiPort) || publicApiPort < 1 || publicApiPort > 65535 || publicApiPort === testPort
)) {
  throw new Error("SAFFA_E2E_PUBLIC_API_PORT must be a different valid TCP port");
}
const publicApiOrigin = publicApiPort ? `http://127.0.0.1:${publicApiPort}` : undefined;

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  retries: process.env.CI ? 2 : 0,
  reporter: "html",
  use: {
    baseURL: testOrigin,
    trace: "on-first-retry",
  },
  webServer: [
    ...(publicApiOrigin ? [{
      command: `node e2e/fixtures/public-api.mjs ${publicApiPort}`,
      url: `${publicApiOrigin}/health`,
      reuseExistingServer: false,
    }] : []),
    {
      command: process.env.SAFFA_E2E_PRODUCTION === "1"
        ? `node node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port ${testPort}`
        : `node node_modules/next/dist/bin/next dev --webpack --hostname 127.0.0.1 --port ${testPort}`,
      url: `${testOrigin}/install`,
      reuseExistingServer: !process.env.CI && !publicApiOrigin,
      timeout: 120_000,
      env: {
        NEXT_PUBLIC_SAFFA_PWA_DEV: "1",
        ...(publicApiOrigin ? {
          API_SERVER_URL: publicApiOrigin,
          LOCAL_SEO_PAGES_JSON: JSON.stringify([publicRegion]),
        } : {}),
      },
    },
  ],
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
