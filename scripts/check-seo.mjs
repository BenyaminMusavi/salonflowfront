import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer, get } from "node:http";
import { once } from "node:events";
import { JSDOM } from "jsdom";

const origin = "https://saffa.ir";
const provinceId = "00000000-0000-4000-8000-000000000001";
const cityId = "00000000-0000-4000-8000-000000000002";
const districtId = "00000000-0000-4000-8000-000000000003";
const firstSalonId = "00000000-0000-4000-8000-000000000004";
const revalidationSecret = "fixture-seo-revalidation-secret-not-for-production";
let firstSalonWithdrawn = false;
const localPages = [
  {
    slug: "fixture-city", provinceId, cityId,
    introduction: "این متن آزمایشی برای بررسی نمایش توضیحات مستقل فهرست شهری است و فقط در دادهٔ آزمون انتشار استفاده می‌شود.",
  },
  {
    slug: "fixture-district", provinceId, cityId, districtId,
    introduction: "در این مسیر آزمایشی، شرایط انتشار فهرست محدوده با یک سالن بررسی می‌شود تا از حضور صفحه در نقشهٔ سایت جلوگیری شود.",
  },
];
const salons = Array.from({ length: 25 }, (_, index) => ({
  id: index === 0 ? firstSalonId : `fixture-${index + 1}`,
  username: `seo-fixture-${index + 1}`,
  name: `سالن آزمایشی ${index + 1}`,
  branchPublicId: `branch-${index + 1}`,
  services: "کوتاهی مو",
}));

const api = createServer((request, response) => {
  const url = new URL(request.url, "http://localhost");
  if (url.pathname === "/api/seo/guides" || url.pathname.startsWith("/api/seo/guides/")) {
    const guide = {
      slug: "fixture-guide", title: "راهنمای آزمایشی", description: "توضیح آزمایشی راهنما برای کنترل رندر سمت سرور",
      body: "متن آزمایشی <script>alert('fixture')</script>", author: "نویسندهٔ آزمایشی",
      category: "راهنما", indexable: true, publishedAt: "2026-11-01T00:00:00Z", changedAt: "2026-11-02T00:00:00Z",
    };
    let data;
    if (url.pathname === "/api/seo/guides") data = [guide];
    else if (url.pathname.endsWith("/fixture-guide")) data = guide;
    else if (url.pathname.endsWith("/fixture-noindex")) data = { ...guide, slug: "fixture-noindex", indexable: false };
    if (!data) {
      response.writeHead(404).end();
      return;
    }
    response.writeHead(200, { "Content-Type": "application/json" });
    response.end(JSON.stringify({ data }));
    return;
  }
  if (url.pathname.startsWith("/api/locations/")) {
    const data = url.pathname.endsWith("/provinces")
      ? [{ publicId: provinceId, name: "استان آزمایشی" }]
      : url.pathname.endsWith("/cities")
        ? [{ publicId: cityId, name: "شهر آزمایشی" }]
        : [{ publicId: districtId, name: "محدودهٔ آزمایشی" }];
    response.writeHead(200, { "Content-Type": "application/json" });
    response.end(JSON.stringify({ data }));
    return;
  }
  if (url.pathname === "/api/subscriptions/plans") {
    response.writeHead(200, { "Content-Type": "application/json" });
    response.end(JSON.stringify({ data: [{ id: 1, name: "اشتراک آزمایشی", durationMonths: 1, price: 1230000 }] }));
    return;
  }
  const published = firstSalonWithdrawn ? salons.slice(1) : salons;
  const salon = published.find(({ username, id }) =>
    url.pathname === `/api/salons/by-username/${username}` || url.pathname === `/api/salons/${id}`);
  if (salon) {
    response.writeHead(200, { "Content-Type": "application/json" });
    response.end(JSON.stringify({ data: { ...salon, branches: [], services: [], rating: null, reviewCount: 0 } }));
    return;
  }
  if (url.pathname !== "/api/salons") {
    response.writeHead(404).end();
    return;
  }
  const page = Number(url.searchParams.get("page") ?? 1);
  const pageSize = Number(url.searchParams.get("pageSize") ?? 20);
  const offset = (page - 1) * pageSize;
  const matching = url.searchParams.has("districtPublicId") ? published.slice(0, 1) : published;
  response.writeHead(200, { "Content-Type": "application/json" });
  response.end(JSON.stringify({
    data: {
      items: matching.slice(offset, offset + pageSize),
      totalCount: matching.length,
      totalPages: Math.ceil(matching.length / pageSize),
      page,
      pageSize,
      hasNext: offset + pageSize < matching.length,
      hasPrevious: page > 1,
    },
  }));
});

api.listen(0, "127.0.0.1");
await once(api, "listening");
const portProbe = createServer();
portProbe.listen(0, "127.0.0.1");
await once(portProbe, "listening");
const port = portProbe.address().port;
await new Promise((resolve) => portProbe.close(resolve));
const base = `http://127.0.0.1:${port}`;
const next = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", String(port)], {
  env: {
    ...process.env,
    API_SERVER_URL: `http://127.0.0.1:${api.address().port}`,
    LOCAL_SEO_PAGES_JSON: JSON.stringify(localPages),
    SAFFA_SEO_REVALIDATION_SECRET: revalidationSecret,
  },
  stdio: "inherit",
});

async function read(path, status) {
  const response = await fetch(base + path, { redirect: "manual", signal: AbortSignal.timeout(12_000) });
  assert.equal(response.status, status, path);
  return response;
}

async function html(path, status = 200) {
  const response = await read(path, status);
  return new JSDOM(await response.text()).window.document;
}

async function waitUntilReady() {
  for (let attempt = 0; attempt < 60 && next.exitCode === null; attempt++) {
    try {
      await read("/robots.txt", 200);
      return;
    } catch (error) {
      if (!(error instanceof TypeError)) throw error;
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
  }
  throw new Error("The built Next.js app did not start");
}

try {
  await waitUntilReady();
  const home = await html("/");
  assert.equal(home.querySelector('link[rel="canonical"]')?.href, origin + "/");
  assert.equal(home.querySelector('meta[name="robots"]'), null);
  assert.ok(home.querySelector('a[href="/business"]'));
  const pricing = await html("/business/pricing");
  assert.equal(pricing.querySelector('link[rel="canonical"]')?.href, origin + "/business/pricing");
  assert.match(pricing.body.textContent, /123,000 تومان/);
  const guides = await html("/guides");
  assert.ok(guides.querySelector('a[href="/guides/fixture-guide"]'));
  const guide = await html("/guides/fixture-guide");
  assert.equal(guide.querySelector('link[rel="canonical"]')?.href, origin + "/guides/fixture-guide");
  assert.match(guide.body.textContent, /متن آزمایشی <script>/);
  assert.equal([...guide.querySelectorAll("script")].some((script) => script.textContent === "alert('fixture')"), false);
  assert.match((await html("/guides/fixture-noindex")).querySelector('meta[name="robots"]')?.content ?? "", /noindex/);
  await read("/guides/fixture-missing", 404);
  const directory = await html("/locations");
  assert.ok(directory.querySelector('a[href="/locations/fixture-city"]'));
  assert.equal(directory.querySelector('a[href="/locations/fixture-district"]'), null);
  const city = await html("/locations/fixture-city");
  assert.equal(city.querySelector('link[rel="canonical"]')?.href, origin + "/locations/fixture-city");
  assert.ok(city.querySelector('a[href="/s/seo-fixture-1"]'));
  const district = await html("/locations/fixture-district");
  assert.match(district.querySelector('meta[name="robots"]')?.content ?? "", /noindex/);
  await read("/locations/nonexistent", 404);

  const first = await html("/search");
  assert.ok(first.title && first.querySelector('meta[name="description"]')?.content);
  assert.equal(first.querySelector('link[rel="canonical"]')?.href, origin + "/search");
  assert.ok(first.querySelector('a[href="/s/seo-fixture-1"]'));
  assert.ok(first.querySelector('a[href="/search?page=2"]'));
  assert.equal(first.querySelector('meta[name="robots"]'), null);

  const second = await html("/search?page=2");
  assert.equal(second.querySelector('link[rel="canonical"]')?.href, origin + "/search?page=2");
  assert.ok(second.querySelector('a[href="/s/seo-fixture-21"]'));
  await read("/search?page=3", 404);
  await read("/salons/invalid-guid", 404);
  const salon = await html("/s/seo-fixture-1");
  await read(`/salons/${firstSalonId}`, 200);
  assert.equal(salon.querySelector('link[rel="canonical"]')?.href, origin + "/s/seo-fixture-1");
  assert.ok(salon.querySelector('nav[aria-label="مسیر صفحه"] a[href="/search"]'));
  const structured = [...salon.querySelectorAll('script[type="application/ld+json"]')].map((script) => JSON.parse(script.textContent));
  assert.ok(structured.some((data) => data["@type"] === "BreadcrumbList"));
  assert.ok(structured.some((data) => data["@type"] === "BeautySalon" && !("telephone" in data)));

  const filtered = await html("/search?search=fixture");
  assert.match(filtered.querySelector('meta[name="robots"]')?.content ?? "", /noindex/);
  const profile = await html("/profile");
  assert.match(profile.querySelector('meta[name="robots"]')?.content ?? "", /noindex/);
  const cacheAdmin = await html("/admin/seo/cache");
  assert.match(cacheAdmin.querySelector('meta[name="robots"]')?.content ?? "", /noindex/);

  const alias = await new Promise((resolve, reject) => {
    get(base + "/search?utm_source=fixture", { headers: { Host: "www.saffa.ir" }, signal: AbortSignal.timeout(12_000) }, (response) => {
      response.resume();
      resolve(response);
    }).on("error", reject);
  });
  assert.equal(alias.statusCode, 301);
  assert.equal(alias.headers.location, origin + "/search?utm_source=fixture");

  const sitemap = await read("/sitemap.xml", 200);
  const xml = new JSDOM(await sitemap.text(), { contentType: "text/xml" }).window.document;
  const urls = [...xml.querySelectorAll("loc")].map((entry) => entry.textContent);
  assert.deepEqual(urls, [
    origin + "/", origin + "/search", origin + "/business", origin + "/business/features",
    origin + "/business/pricing", ...salons.map(({ username }) => `${origin}/s/${username}`),
    origin + "/locations", origin + "/locations/fixture-city",
    origin + "/guides", origin + "/guides/fixture-guide",
  ]);

  firstSalonWithdrawn = true;
  const invalidate = (token, username = "seo-fixture-1") => fetch(base + "/api/seo/revalidate", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ salonPublicId: firstSalonId, username }),
    signal: AbortSignal.timeout(12_000),
  });
  assert.equal((await invalidate("invalid")).status, 401);
  assert.equal((await invalidate(revalidationSecret, "../profile")).status, 400);
  const invalidation = await invalidate(revalidationSecret);
  assert.equal(invalidation.status, 200);
  assert.ok((await invalidation.json()).paths.includes("/s/seo-fixture-1"));
  await read("/s/seo-fixture-1", 404);
  await read(`/salons/${firstSalonId}`, 404);
  assert.equal((await html("/search")).querySelector('a[href="/s/seo-fixture-1"]'), null);
  assert.equal((await html("/locations/fixture-city")).querySelector('a[href="/s/seo-fixture-1"]'), null);
  const rebuiltSitemap = await read("/sitemap.xml", 200);
  assert.doesNotMatch(await rebuiltSitemap.text(), /\/s\/seo-fixture-1<\/loc>/);
  console.log("SEO HTTP checks passed");
} finally {
  next.kill();
  api.closeAllConnections();
  api.close();
}
