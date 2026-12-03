import { pathToFileURL } from "node:url";
import { JSDOM } from "jsdom";

const publicPath = /^\/(?:$|search$|business(?:\/(?:features|pricing))?$|(?:s|locations|guides|services)(?:\/[a-z0-9-]+)*$)/i;
const maxResponseBytes = 8 * 1024 * 1024;

function publicUrl(raw, base, origin) {
  try {
    const url = new URL(raw, base);
    if (url.origin !== origin || url.username || url.password || !publicPath.test(url.pathname)) return null;
    url.hash = "";
    if (url.search && !(url.pathname === "/search" && /^\?page=[1-9][0-9]*$/.test(url.search))) return null;
    return url.href;
  } catch {
    return null;
  }
}

async function boundedText(response) {
  if (!response.body) return "";
  const reader = response.body.getReader();
  let total = 0;
  const decoder = new TextDecoder();
  const chunks = [];
  try {
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      total += chunk.value.byteLength;
      if (total > maxResponseBytes) {
        void reader.cancel().catch(() => {});
        throw new Error("Response exceeds the audit size limit");
      }
      chunks.push(decoder.decode(chunk.value, { stream: true }));
    }
    return chunks.join("") + decoder.decode();
  } finally {
    reader.releaseLock();
  }
}

async function withWorkers(items, handle) {
  const results = [];
  let cursor = 0;
  await Promise.all(Array.from({ length: Math.min(4, items.length) }, async () => {
    while (cursor < items.length) {
      const index = cursor++;
      results[index] = await handle(items[index]);
    }
  }));
  return results;
}

export async function auditSeo({ origin = "https://saffa.ir", limit = 100, request = fetch } = {}) {
  const site = new URL(origin);
  if (site.origin !== origin || site.protocol !== "https:") throw new Error("Use a canonical HTTPS origin without a trailing slash.");
  if (!Number.isInteger(limit) || limit < 5 || limit > 500) throw new Error("Use a page limit from 5 to 500.");

  const findings = [];
  const add = (severity, code, url, detail) => findings.push({ severity, code, url, detail });
  function read(url) {
    return request(url, {
      redirect: "manual",
      signal: AbortSignal.timeout(12_000),
      headers: { "User-Agent": "SaffaReleaseAudit/1.0" },
    });
  }

  const sitemapRoot = `${origin}/sitemap.xml`;
  const sitemapQueue = [sitemapRoot];
  const sitemapUrls = new Set();
  const seenMaps = new Set();
  if (await read(`${origin}/robots.txt`).then(async (response) => {
    if (response.status !== 200) return false;
    const rules = await boundedText(response);
    const generic = rules.split(/\r?\n/).findIndex((line) => /^user-agent:\s*\*/i.test(line));
    const genericRules = generic < 0 ? "" : rules.split(/\r?\n/).slice(generic + 1).join("\n").split(/\nuser-agent:/i)[0];
    if (/^disallow:\s*\/\s*(?:#.*)?$/im.test(genericRules)) {
      add("critical", "GLOBAL_CRAWL_BLOCK", `${origin}/robots.txt`, "The default group disallows the site root.");
    }
    if (!rules.split(/\r?\n/).some((line) => line.trim().toLowerCase() === `sitemap: ${sitemapRoot}`.toLowerCase())) {
      add("high", "ROBOTS_SITEMAP_MISSING", `${origin}/robots.txt`, "The expected sitemap is missing from robots.txt.");
    }
    return true;
  }).catch(() => false) === false) {
    add("high", "ROBOTS_UNAVAILABLE", `${origin}/robots.txt`, "The audit could not read robots.txt.");
  }

  while (sitemapQueue.length && seenMaps.size < 20) {
    const url = sitemapQueue.shift();
    if (seenMaps.has(url)) continue;
    seenMaps.add(url);
    try {
      const response = await read(url);
      if (response.status !== 200) {
        add("critical", "SITEMAP_HTTP_STATUS", url, String(response.status));
        continue;
      }
      const xml = await boundedText(response);
      if (/<!doctype/i.test(xml)) throw new Error("Unsupported sitemap document type");
      const { document } = new JSDOM(xml, { contentType: "text/xml" }).window;
      const kind = document.documentElement.localName;
      if (kind !== "urlset" && kind !== "sitemapindex") throw new Error("Unexpected XML root");
      for (const entry of document.documentElement.children) {
        const address = [...entry.children].find((child) => child.localName === "loc")?.textContent.trim();
        if (!address || !address.startsWith(`${origin}/`)) {
          add("high", "SITEMAP_URL_OUTSIDE_ORIGIN", url, "A sitemap entry is missing or outside the canonical origin.");
          continue;
        }
        if (kind === "sitemapindex") {
          if (/^[a-z0-9_/-]+\.xml$/i.test(address.slice(origin.length + 1))) sitemapQueue.push(address);
          else add("high", "INVALID_SITEMAP_CHILD", url, "A sitemap index entry is outside the supported sitemap paths.");
          continue;
        }
        const page = publicUrl(address, origin, origin);
        if (page !== address) {
          add("high", "NON_PUBLIC_SITEMAP_URL", url, "An entry is outside the allowed public canonical paths.");
        } else if (sitemapUrls.has(page)) {
          add("medium", "DUPLICATE_SITEMAP_URL", page, "The URL appears more than once.");
        } else {
          sitemapUrls.add(page);
        }
      }
    } catch {
      add("critical", "INVALID_SITEMAP", url, "The sitemap could not be read as supported XML.");
    }
  }
  if (sitemapQueue.length) add("medium", "SITEMAP_SAMPLE_LIMIT", sitemapRoot, "Only 20 sitemap documents were read.");

  const root = `${origin}/`;
  const search = `${origin}/search`;
  for (const required of [root, search]) {
    if (!sitemapUrls.has(required)) add("critical", "KEY_PAGE_MISSING_FROM_SITEMAP", required, "Expected canonical URL absent from sitemap.");
  }

  const known = new Set([root, search, ...sitemapUrls]);
  const pages = new Map();
  let pending = [...known].slice(0, limit);
  async function inspect(url) {
    try {
      const response = await read(url);
      if (response.status !== 200) return { url, status: response.status, links: [] };
      if (!response.headers.get("content-type")?.includes("text/html")) return { url, status: 200, wrongContentType: true, links: [] };
      const dom = new JSDOM(await boundedText(response));
      try {
        const { document } = dom.window;
        const head = document.head;
        const links = [...new Set([...document.querySelectorAll("a[href]")]
          .map((link) => publicUrl(link.getAttribute("href"), url, origin)).filter(Boolean))];
        const structuredErrors = [...document.querySelectorAll('script[type="application/ld+json"]')]
          .filter((element) => {
            try {
              const data = JSON.parse(element.textContent);
              return !data || typeof data !== "object";
            } catch {
              return true;
            }
          }).length;
        return {
          url, status: 200, links,
          title: document.title.trim(),
          description: head.querySelector('meta[name="description"]')?.content.trim() ?? "",
          canonicals: [...document.querySelectorAll('link[rel="canonical"]')].map((el) => {
            try {
              return new URL(el.getAttribute("href")).href;
            } catch {
              return null;
            }
          }),
          canonicalInHead: Boolean(head.querySelector('link[rel="canonical"]')),
          noindex: /\b(?:noindex|none)\b/i.test([response.headers.get("x-robots-tag"),
            ...[...document.querySelectorAll('meta[name="robots"],meta[name="googlebot"]')].map((el) => el.content)].join(" ")),
          h1: document.querySelectorAll("h1").length,
          structuredErrors,
        };
      } finally {
        dom.window.close();
      }
    } catch {
      return { url, status: null, links: [] };
    }
  }

  while (pending.length) {
    for (const page of await withWorkers(pending, inspect)) {
      pages.set(page.url, page);
      for (const link of page.links) known.add(link);
    }
    pending = [...known].filter((url) => !pages.has(url)).slice(0, limit - pages.size);
  }

  const inbound = new Map();
  for (const page of pages.values()) {
    for (const link of page.links) {
      if (link !== page.url && !inbound.has(link)) inbound.set(link, page.url);
    }
  }

  const titles = new Map();
  const descriptions = new Map();
  for (const page of pages.values()) {
    const indexTarget = sitemapUrls.has(page.url) || page.url === root || page.url === search;
    if (page.status !== 200 || page.wrongContentType) {
      if (indexTarget) add("critical", "INDEX_TARGET_HTTP_FAILURE", page.url,
        page.wrongContentType ? "Expected an HTML response." : String(page.status ?? "request failed"));
      else if (page.status === 404 || page.status === 410) add("high", "BROKEN_INTERNAL_LINK", page.url, inbound.get(page.url));
      else add("medium", "INTERNAL_LINK_HTTP_STATUS", page.url, String(page.status ?? "request failed"));
      continue;
    }
    if (!indexTarget) continue;
    if (page.noindex) add("critical", "NOINDEX_ON_INDEX_TARGET", page.url, "The public URL is explicitly marked noindex.");
    if (page.canonicals.length !== 1 || page.canonicals[0] !== page.url) {
      add("critical", "INVALID_CANONICAL", page.url, page.canonicals.length === 1 ? "Canonical points elsewhere." : "Expected exactly one canonical.");
    } else if (!page.canonicalInHead) {
      add("medium", "CANONICAL_OUTSIDE_HEAD", page.url, "The canonical was discovered outside the initial head.");
    }
    if (!page.title) add("high", "MISSING_TITLE", page.url);
    if (!page.description) add("medium", "MISSING_DESCRIPTION", page.url);
    if (page.h1 !== 1) add("medium", "UNEXPECTED_H1_COUNT", page.url, String(page.h1));
    if (page.structuredErrors) add("high", "INVALID_JSON_LD", page.url, String(page.structuredErrors));
    if (page.url === search && [...sitemapUrls].some((url) => url.startsWith(`${origin}/s/`))
      && !page.links.some((url) => url.startsWith(`${origin}/s/`))) {
      add("high", "SEARCH_HAS_NO_SALON_LINKS", page.url, "No salon profile link was found in the initial HTML.");
    }
    if (page.url !== root && !inbound.has(page.url)) add("medium", "NO_INBOUND_LINK_IN_SAMPLE", page.url);
    for (const [value, seen, code] of [[page.title, titles, "DUPLICATE_TITLE"], [page.description, descriptions, "DUPLICATE_DESCRIPTION"]]) {
      if (value && seen.has(value)) add("medium", code, page.url, seen.get(value));
      if (value && !seen.has(value)) seen.set(value, page.url);
    }
  }
  return { origin, sitemapUrls: sitemapUrls.size, inspectedPages: pages.size, knownPages: known.size, limit, findings };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  auditSeo({ origin: process.argv[2], limit: process.argv[3] ? Number(process.argv[3]) : undefined })
    .then((report) => {
      console.log(JSON.stringify(report, null, 2));
      if (report.findings.some(({ severity }) => severity === "critical")) process.exitCode = 1;
    })
    .catch((error) => { console.error(error.message); process.exitCode = 1; });
}
