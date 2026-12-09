import { chromium, expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { createServer, request as proxyRequest } from "node:http";
import type { AddressInfo } from "node:net";

async function startPwaProxy(baseURL: string) {
  const source = readFileSync("public/saffa-sw.js", "utf8");
  let version = "fixture-original";
  let online = true;
  const server = createServer((incoming, outgoing) => {
    const path = incoming.url ?? "/";
    if (path === "/install" && !online) {
      incoming.socket.destroy();
      return;
    }
    if (path === "/saffa-sw.js") {
      outgoing.writeHead(200, { "Content-Type": "application/javascript", "Cache-Control": "no-store" });
      outgoing.end(source.replace(/const VERSION = "[^"]+";/, `const VERSION = "${version}";`));
      return;
    }
    const upstream = proxyRequest(new URL(path, baseURL), {
      method: incoming.method,
      headers: { ...incoming.headers, host: new URL(baseURL).host },
    }, (response) => {
      if (path === "/install") response.headers["cache-control"] = "no-store";
      outgoing.writeHead(response.statusCode ?? 502, response.headers);
      response.pipe(outgoing);
    });
    upstream.on("error", () => outgoing.writeHead(502).end());
    incoming.pipe(upstream);
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  return {
    installUrl: `http://127.0.0.1:${(server.address() as AddressInfo).port}/install`,
    setVersion: (next: string) => { version = next; },
    setOnline: (next: boolean) => { online = next; },
    close: async () => {
      server.closeAllConnections();
      await new Promise<void>((resolve) => server.close(() => resolve()));
    },
  };
}

test("one manifest serves the install guide and its icon assets", async ({ page, request }) => {
  const response = await page.goto("/install");
  expect(response?.status()).toBe(200);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex, nofollow");
  await expect(page.locator('link[rel="manifest"]')).toHaveCount(1);
  const href = await page.locator('link[rel="manifest"]').getAttribute("href");
  const manifest = await request.get(href!);
  expect(manifest.headers()["content-type"]).toContain("application/manifest+json");
  expect(await manifest.json()).toMatchObject({ id: "/", start_url: "/", scope: "/", display: "standalone", short_name: "صفا" });
  for (const icon of (await manifest.json()).icons) {
    const asset = await request.get(icon.src);
    expect(asset.ok()).toBe(true);
    expect(asset.headers()["content-type"]).toContain("image/png");
  }
});

test("Chromium reports a valid installable app in a regular profile", async ({ browserName, baseURL }, testInfo) => {
  test.skip(browserName !== "chromium", "Installability diagnostics use Chromium CDP");
  const context = await chromium.launchPersistentContext("", { channel: testInfo.project.use.channel });
  try {
    const page = context.pages()[0] ?? await context.newPage();
    await page.goto(new URL("/install", baseURL).href);
    const session = await context.newCDPSession(page);
    await expect.poll(async () => (await session.send("Page.getInstallabilityErrors")).installabilityErrors).toEqual([]);
  } finally {
    await context.close();
  }
});

test("the installed desktop app opens a deep link in standalone mode and can return", async ({ baseURL }, testInfo) => {
  test.skip(testInfo.project.name !== "msedge" || process.env.SAFFA_E2E_INSTALLED_PWA !== "1", "Requires Chromium app installation support");
  const context = await chromium.launchPersistentContext("", { channel: "chrome" });
  try {
    const page = context.pages()[0] ?? await context.newPage();
    const installUrl = new URL("/install", baseURL).href;
    const manifestId = new URL("/", baseURL).href;
    const deepLink = new URL("/auth/login", baseURL).href;
    await page.goto(installUrl);
    const session = await context.newCDPSession(page);
    await session.send("PWA.install", { manifestId, installUrlOrBundleUrl: installUrl });
    try {
      await session.send("PWA.changeAppUserSettings", { manifestId, displayMode: "standalone" });
      const [app] = await Promise.all([
        context.waitForEvent("page"),
        session.send("PWA.launch", { manifestId, url: deepLink }),
      ]);
      await expect(app).toHaveURL(deepLink);
      await expect.poll(() => app.evaluate(() => matchMedia("(display-mode: standalone)").matches)).toBe(true);
      await app.getByRole("button", { name: "بازگشت", exact: true }).click();
      await expect(app).toHaveURL(manifestId);
    } finally {
      await session.send("PWA.uninstall", { manifestId });
    }
  } finally {
    await context.close();
  }
});

for (const outcome of ["accepted", "dismissed"] as const) {
  test(`a deferred prompt is consumed once when ${outcome}`, async ({ page }) => {
    await page.goto("/install");
    await page.evaluate((choice) => {
      const event = Object.assign(new Event("beforeinstallprompt", { cancelable: true }), {
        prompt: async () => undefined,
        userChoice: Promise.resolve({ outcome: choice }),
      });
      window.dispatchEvent(event);
    }, outcome);
    const direct = page.getByRole("button", { name: "نصب برنامه", exact: true });
    await direct.click();
    await expect(direct).toHaveCount(0);
    await expect(page.getByText("مرورگر نصب صفا را تأیید کرد.")).toHaveCount(0);
    if (outcome === "accepted") {
      await expect(page.getByText("درخواست نصب پذیرفته شد.", { exact: false })).toBeVisible();
      await page.evaluate(() => window.dispatchEvent(new Event("appinstalled")));
      await expect(page.getByText("مرورگر نصب صفا را تأیید کرد.")).toBeVisible();
    } else {
      await expect(page.getByText("هر زمان خواستید", { exact: false })).toBeVisible();
      expect(await page.evaluate(() => Number(localStorage.getItem("saffa-install-snooze-until")))).toBeGreaterThan(0);
    }
  });
}

test("a previously initialized worker provides a 503 offline document for public navigation", async ({ page, baseURL }) => {
  const proxy = await startPwaProxy(baseURL!);
  try {
    await page.goto(proxy.installUrl);
    await expect.poll(() => page.evaluate(async () => (await navigator.serviceWorker.getRegistration())?.active?.state)).toBe("activated");
    await page.reload();
    await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);
    proxy.setOnline(false);
    const offline = await page.goto(proxy.installUrl);
    expect(offline?.status()).toBe(503);
    await expect(page.getByRole("heading", { name: "اتصال به صفا برقرار نیست" })).toBeVisible();
    proxy.setOnline(true);
    await page.getByRole("button", { name: "تلاش مجدد" }).click();
    await expect(page.getByRole("heading", { name: "نصب صفا", exact: true })).toBeVisible();
  } finally {
    await proxy.close();
  }
});

test("manual and embedded-browser guidance fit the target viewport widths", async ({ browser }) => {
  for (const suffix of ["", " Instagram"]) {
    const context = await browser.newContext({
      viewport: { width: 320, height: 640 },
      hasTouch: true,
      userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) Version/17.5 Mobile Safari/604.1" + suffix,
    });
    try {
      const page = await context.newPage();
      await page.goto("/install");
      await expect(page.getByText(suffix ? "باز کردن صفا در مرورگر" : "Add to Home Screen", { exact: false })).toBeVisible();
      await expect(page.getByRole("button", { name: "نصب برنامه", exact: true })).toHaveCount(0);
      for (const width of [320, 360, 375, 390, 414, 430, 768, 1024, 1280, 1440, 1920]) {
        await page.setViewportSize({ width, height: 640 });
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      }
    } finally {
      await context.close();
    }
  }
});

test("standalone sessions hide install actions", async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, "standalone", { value: true }));
  await page.goto("/install");
  await expect(page.getByText("صفا در پنجرهٔ برنامه باز است.")).toBeVisible();
  await expect(page.getByRole("button", { name: "نصب برنامه", exact: true })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "راهنمای نصب دستی" })).toHaveCount(0);
});

test("deployment and rollback wait for all controlled tabs and clean only Saffa caches", async ({ context, baseURL }) => {
  const proxy = await startPwaProxy(baseURL!);
  const { installUrl } = proxy;
  let version = "fixture-original";
  try {
    let page = await context.newPage();
    await page.goto(installUrl);
    await expect.poll(() => page.evaluate(async () => (await navigator.serviceWorker.getRegistration())?.active?.state)).toBe("activated");
    await page.reload();
    await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);
    await page.evaluate(() => caches.open("unrelated-cache").then(() => undefined));

    for (const nextVersion of ["fixture-deployment", "fixture-rollback"]) {
      const secondTab = await context.newPage();
      await secondTab.goto(installUrl);
      await expect.poll(() => secondTab.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);
      const oldVersion = version;
      version = nextVersion;
      proxy.setVersion(version);
      await secondTab.evaluate(async () => (await navigator.serviceWorker.getRegistration())?.update().then(() => undefined));
      await expect.poll(() => secondTab.evaluate(async () => Boolean((await navigator.serviceWorker.getRegistration())?.waiting))).toBe(true);
      await secondTab.close();
      expect(await page.evaluate(async () => Boolean((await navigator.serviceWorker.getRegistration())?.waiting))).toBe(true);
      await page.close();
      page = await context.newPage();
      await page.goto(installUrl);
      await expect.poll(() => page.evaluate(async (old) => (await caches.keys()).includes(`saffa-pwa-${old}-shell`), oldVersion)).toBe(false);
      expect(await page.evaluate(async () => (await caches.keys()).includes("unrelated-cache"))).toBe(true);
      await page.reload();
      await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);
    }
  } finally {
    await proxy.close();
  }
});
