import assert from "node:assert/strict";
import { it } from "node:test";
import { auditSeo } from "./audit-seo.mjs";

const origin = "https://example.test";
const page = (path, title, links = "", meta = "") => `<!doctype html>
  <html lang="fa"><head><title>${title}</title><meta name="description" content="Description for ${path}">
  <link rel="canonical" href="${origin}${path}">${meta}</head>
  <body><h1>${title}</h1>${links}</body></html>`;

it("audits sitemap indexes, suppresses private links and reports real failures and sampled orphan pages", async () => {
  const requested = [];
  const fixture = {
    "/robots.txt": ["text/plain", `User-agent: *\nAllow: /\nSitemap: ${origin}/sitemap.xml`],
    "/sitemap.xml": ["application/xml", `<sitemapindex><sitemap><loc>${origin}/sitemap-pages.xml</loc></sitemap></sitemapindex>`],
    "/sitemap-pages.xml": ["application/xml", `<urlset>${["/", "/search", "/s/quiet", "/s/blocked", "/admin"].map((path) => `<url><loc>${origin}${path}</loc></url>`).join("")}</urlset>`],
    "/": ["text/html", page("/", "Home", '<a href="/search">search</a><a href="/guides/missing">guide</a><a href="/profile">account</a>')],
    "/search": ["text/html", page("/search", "Search", '<a href="/s/blocked">salon</a><a href="/search?search=ignored">filter</a>')],
    "/s/quiet": ["text/html", page("/s/quiet", "Search")],
    "/s/blocked": ["text/html", page("/s/blocked", "Blocked", "", '<meta name="robots" content="none"><script type="application/ld+json">{broken</script>')],
  };
  const request = async (url, options) => {
    requested.push(url);
    assert.equal(options.redirect, "manual");
    const entry = fixture[new URL(url).pathname];
    return entry ? new Response(entry[1], { headers: { "Content-Type": entry[0] } }) : new Response(null, { status: 404 });
  };
  const report = await auditSeo({ origin, request, limit: 10 });
  assert.equal(report.sitemapUrls, 4);
  assert.equal(report.inspectedPages, 5);
  for (const code of ["NON_PUBLIC_SITEMAP_URL", "BROKEN_INTERNAL_LINK", "DUPLICATE_TITLE", "NOINDEX_ON_INDEX_TARGET", "NO_INBOUND_LINK_IN_SAMPLE", "INVALID_JSON_LD"]) {
    assert.ok(report.findings.some((finding) => finding.code === code), code);
  }
  for (const path of ["/admin", "/profile", "/search?search=ignored"]) {
    assert.ok(!requested.includes(origin + path), path);
  }
});

it("separates a redirecting sitemap URL from a healthy index target", async () => {
  const request = async (url) => {
    if (url.endsWith("/robots.txt")) return new Response("User-agent: *\nDisallow: /");
    if (url.endsWith("/sitemap.xml")) return new Response(`<urlset><url><loc>${origin}/</loc></url><url><loc>${origin}/search</loc></url></urlset>`);
    if (url.endsWith("/search")) return new Response(null, { status: 301, headers: { Location: origin + "/" } });
    return new Response(page("/", "Home"), { headers: { "Content-Type": "text/html" } });
  };
  const { findings } = await auditSeo({ origin, request });
  assert.ok(findings.some(({ code }) => code === "GLOBAL_CRAWL_BLOCK"));
  assert.ok(findings.some(({ code, detail }) => code === "INDEX_TARGET_HTTP_FAILURE" && detail === "301"));
});
