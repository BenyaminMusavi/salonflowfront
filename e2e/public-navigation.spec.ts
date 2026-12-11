import { expect, test } from "@playwright/test";
import salon from "./fixtures/public-salon.json";
import region from "./fixtures/public-region.json";

const publicPath = `/s/${salon.username}`;
const guidPath = `/salons/${salon.id}`;

test("the public home opens directly", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page).toHaveURL("/");
});

test("business features link back to the business overview", async ({ page }) => {
  await page.goto("/business/features");
  await page.getByRole("navigation", { name: "راهنمای پنل سالن" })
    .getByRole("link", { name: "معرفی صفا" }).click();
  await expect(page).toHaveURL("/business");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

test.describe("public catalog with a local API fixture", () => {
  test.skip(!process.env.SAFFA_E2E_PUBLIC_API_PORT, "Requires the local public API fixture");

  test("home categories drag without selecting and the salon name opens its page", async ({ page }) => {
    await page.setViewportSize({ width: 420, height: 850 });
    await page.route("**/api/**", async route => {
      const path = new URL(route.request().url()).pathname;
      const data = path === "/api/salons" ? { items: [salon], totalCount: 1 }
        : path === "/api/service-type" ? Array.from({ length: 20 }, (_, i) => ({ id: i + 1, name: "دسته " + i }))
        : [];
      await route.fulfill({ json: { data } });
    });
    await page.goto("/");
    const first = page.getByRole("button", { name: "دسته 0", exact: true });
    await first.scrollIntoViewIfNeeded();
    const box = (await first.boundingBox())!;
    await page.mouse.move(box.x + 5, box.y + 20);
    await page.mouse.down();
    await page.mouse.move(box.x + 55, box.y + 20, { steps: 8 });
    await page.mouse.up();
    await expect(page).toHaveURL("/");
    expect((await first.boundingBox())!.x).toBeGreaterThan(box.x);
    const card = page.getByRole("link", { name: "مشاهده سالن " + salon.name });
    await card.scrollIntoViewIfNeeded();
    const name = (await page.locator("article h3").filter({ hasText: salon.name }).first().boundingBox())!;
    await page.mouse.click(name.x + name.width / 2, name.y + name.height / 2);
    await expect(page).toHaveURL(publicPath);
  });

  test("salon gallery, WhatsApp and Neshan links", async ({ page }) => {
    await page.route("https://images.example.test/**", route => route.fulfill({
      contentType: "image/svg+xml", body: '<svg xmlns="http://www.w3.org/2000/svg" width="90" height="90"><rect width="90" height="90"/></svg>',
    }));
    await page.goto(publicPath);
    await page.getByRole("button", { name: "نمایش تصویر 1 از 2" }).click();
    const gallery = page.getByRole("dialog", { name: "گالری سالن" });
    await expect(gallery).toBeVisible();
    await gallery.getByText("بعدی").click();
    await expect(gallery.getByRole("img")).toHaveAttribute("src", /gallery.jpg/);
    await gallery.getByRole("button", { name: "بزرگ‌نمایی" }).click();
    await expect(gallery.getByRole("button", { name: "کوچک‌نمایی" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(gallery).not.toBeVisible();
    await expect(page.getByRole("link", { name: "واتساپ" })).toHaveAttribute("href", "https://wa.me/989123456789");
    await page.getByRole("button", { name: "مسیریابی تا سالن" }).click();
    await expect(page.getByRole("link", { name: "مسیریابی با نشان" })).toHaveAttribute("href", "https://neshan.org/maps/share/35.7,51.3");
  });

  test("SSR serves both salon URLs with the username canonical in the head", async ({ request }) => {
    for (const path of [publicPath, guidPath]) {
      const response = await request.get(path);
      expect(response.status()).toBe(200);
      const head = (await response.text()).split("</head>")[0];
      expect(head).toMatch(new RegExp(`<link rel="canonical" href="https?://[^/]+${publicPath}"`));
      expect(head).toContain(salon.name);
    }
  });

  test("a missing salon is a noindex 404 and an unavailable API remains a server error", async ({ request }) => {
    const missing = await request.get("/s/missing-salon-fixture");
    expect(missing.status()).toBe(404);
    expect(await missing.text()).toMatch(/<meta name="robots" content="[^"]*noindex/);
    const unavailable = await request.get("/s/unavailable-salon-fixture");
    expect(unavailable.status()).toBe(500);
  });

  test("public HTML labels estimated prices and deposits without publishing an offer for them", async ({ request }) => {
    const catalog = await request.get("/search");
    const searchHtml = (await catalog.text()).replace(/<!--.*?-->/g, "");
    expect(searchHtml).toContain("برآورد رنگ مو 300,000 تا 500,000 تومان");
    expect(searchHtml).toContain("بیعانهٔ ثابت 80,000 تومان");
    const profile = await request.get(`/s/${salon.username}`);
    const profileHtml = (await profile.text()).replace(/<!--.*?-->/g, "");
    expect(profileHtml).toContain("برآورد 300,000 تا 500,000 تومان");
    expect(profileHtml).toContain("بیعانهٔ ثابت 80,000 تومان");
    const scripts = [...profileHtml.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g)];
    const structured = scripts.map(([, value]) => JSON.parse(value)).find((data) => data["@type"] === "BeautySalon");
    expect(structured?.hasOfferCatalog?.itemListElement).toEqual([
      { "@type": "Offer", itemOffered: { "@type": "Service", name: "کوتاهی مو" }, price: 1_500_000, priceCurrency: "IRR" },
    ]);
    const filtered = await request.get("/search?minPrice=400000&maxPrice=420000");
    expect(await filtered.text()).toMatch(/name="robots" content="noindex, follow"/);
  });

  test("SSR pagination exposes crawlable links and uses the correct canonical", async ({ request }) => {
    const first = await request.get("/search");
    expect(first.status()).toBe(200);
    expect(await first.text()).toContain('href="/search?page=2"');
    const second = await request.get("/search?page=2");
    expect(second.status()).toBe(200);
    const head = (await second.text()).split("</head>")[0];
    expect(head).toMatch(/<link rel="canonical" href="https?:\/\/[^/]+\/search\?page=2"/);
    expect((await request.get("/search?page=3")).status()).toBe(404);
  });

  test("opening a salon from filtered search restores the query and scroll position", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 640 });
    const items = [
      ...Array.from({ length: 16 }, (_, index) => ({
        id: `catalog-${index}`, username: `catalog-fixture-${index}`, name: `سالن آزمون ${index + 1}`,
        services: "کوتاهی مو",
      })),
      { ...salon, services: "کوتاهی مو" },
    ];
    await page.route("**/api/**", (route) => {
      const { pathname } = new URL(route.request().url());
      const data = pathname === "/api/salons"
        ? { items, page: 1, pageSize: items.length, totalCount: items.length, totalPages: 1, hasNext: false, hasPrevious: false }
        : pathname.endsWith(`/by-username/${salon.username}`) ? salon : [];
      return route.fulfill({ json: { data } });
    });
    const searchPath = "/search?search=saffa&sort=newest&minPrice=1000";
    await page.goto(searchPath);
    const card = page.locator(`a[href="${publicPath}"]`).first();
    await card.scrollIntoViewIfNeeded();
    const scrollY = await page.evaluate(() => window.scrollY);
    expect(scrollY).toBeGreaterThan(200);
    await card.click();
    await expect(page).toHaveURL(publicPath);
    await page.getByRole("link", { name: "بازگشت", exact: true }).click();
    await expect(page).toHaveURL(searchPath);
    await expect.poll(() => page.evaluate((previous) => Math.abs(window.scrollY - previous), scrollY)).toBeLessThan(50);
  });

  test("the internal back button after an external salon link stays in Saffa", async ({ page, baseURL }) => {
    const external = "https://external.example/";
    await page.route(external, (route) => route.fulfill({
      contentType: "text/html",
      body: `<a href="${new URL(publicPath, baseURL).href}">Open Saffa</a>`,
    }));
    await page.goto(external);
    await page.getByRole("link", { name: "Open Saffa" }).click();
    await expect(page).toHaveURL(publicPath);
    await page.getByRole("link", { name: "بازگشت", exact: true }).click();
    await expect(page).toHaveURL("/search");
  });

  test("the public salon back link works without JavaScript", async ({ browser, baseURL }) => {
    const context = await browser.newContext({ baseURL, javaScriptEnabled: false });
    try {
      const page = await context.newPage();
      await page.goto(publicPath);
      await page.getByRole("link", { name: "بازگشت", exact: true }).click();
      await expect(page).toHaveURL("/search");
    } finally {
      await context.close();
    }
  });

  test("regional discovery exposes a salon link and restores the region on return", async ({ page }) => {
    const regionPath = `/locations/${region.slug}`;
    await page.goto("/locations");
    await page.locator(`a[href="${regionPath}"]`).click();
    await expect(page).toHaveURL(regionPath);
    await page.getByRole("link", { name: salon.name, exact: true }).click();
    await expect(page).toHaveURL(publicPath);
    await page.getByRole("link", { name: "بازگشت", exact: true }).click();
    await expect(page).toHaveURL(regionPath);
  });

  test("a directly opened guide links back to the guide catalog", async ({ page }) => {
    await page.goto("/guides/guide-fixture");
    await page.getByRole("link", { name: "همهٔ راهنماها" }).click();
    await expect(page).toHaveURL("/guides");
    await expect(page.getByRole("link", { name: "راهنمای نمونه آزمون" })).toBeVisible();
  });

  test("business pricing works on a fresh entry and links to onboarding", async ({ page }) => {
    await page.goto("/business/pricing");
    await expect(page.getByRole("heading", { name: "طرح نمونه" })).toBeVisible();
    await page.getByRole("link", { name: "شروع ثبت سالن" }).click();
    await expect(page).toHaveURL((url) =>
      url.pathname === "/auth/login" && url.searchParams.get("callback") === "/onboarding",
    );
  });
});
