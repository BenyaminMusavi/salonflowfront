import { pathToFileURL } from "node:url";

const api = "https://www.googleapis.com/webmasters/v3/sites";
const defaultProperty = "sc-domain:saffa.ir";
const inspectionApi = "https://searchconsole.googleapis.com/v1/urlInspection/index:inspect";
const defaultPageGroups = {
  home: "^https://saffa\\.ir/?$",
  salon: "^https://saffa\\.ir/s/[^/?]+/?$",
  local: "^https://saffa\\.ir/locations(?:/|$)",
  service: "^https://saffa\\.ir/services(?:/|$)",
  discovery: "^https://saffa\\.ir/search(?:[/?]|$)",
  business: "^https://saffa\\.ir/business(?:/|$)",
  guide: "^https://saffa\\.ir/guides(?:/|$)",
};

function isDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(value);
  return Number.isFinite(parsed.valueOf()) && parsed.toISOString().startsWith(value);
}

function summarize(row) {
  return {
    keys: row.keys ?? [],
    clicks: row.clicks,
    impressions: row.impressions,
    ctr: row.ctr,
    averagePosition: row.position,
  };
}

export async function inspectSearchConsoleUrl({ token, property = defaultProperty, address, request = fetch }) {
  if (!token || /\s/.test(token)) throw new Error("Set a valid SEARCH_CONSOLE_ACCESS_TOKEN.");
  let url;
  try {
    url = new URL(address);
    const domain = property.startsWith("sc-domain:") ? property.slice("sc-domain:".length) : null;
    const matchesProperty = domain
      ? url.hostname === domain || url.hostname.endsWith(`.${domain}`)
      : property.endsWith("/") && url.href.startsWith(property);
    if (!matchesProperty || url.protocol !== "https:" || url.username || url.password || url.hash
      || (url.search && !(url.pathname === "/search" && /^\?page=[1-9][0-9]*$/.test(url.search)))
      || !/^\/(?:$|search$|business(?:\/(?:features|pricing))?$|(?:s|locations|guides|services)(?:\/[a-z0-9-]+)*$)/.test(url.pathname)) {
      throw new Error();
    }
  } catch {
    throw new Error("Use a public canonical HTTPS URL under the selected Search Console property.");
  }

  const response = await request(inspectionApi, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ inspectionUrl: url.href, siteUrl: property }),
    redirect: "error",
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) throw new Error(`Search Console URL inspection failed (HTTP ${response.status}).`);
  const result = (await response.json().catch(() => null))?.inspectionResult?.indexStatusResult;
  if (!result) throw new Error("No index status data returned by Search Console.");
  return {
    source: "Google Search Console URL Inspection API",
    inspectedVersion: "google_index",
    property,
    url: url.href,
    verdict: result.verdict ?? null,
    coverageState: result.coverageState ?? null,
    robotsTxtState: result.robotsTxtState ?? null,
    indexingState: result.indexingState ?? null,
    pageFetchState: result.pageFetchState ?? null,
    lastCrawlTime: result.lastCrawlTime ?? null,
    googleCanonical: result.googleCanonical ?? null,
    userCanonical: result.userCanonical ?? null,
  };
}

export async function loadSearchConsoleReport({
  token, property = defaultProperty, startDate, endDate, rowLimit = 50,
  pageGroups = defaultPageGroups, request = fetch,
}) {
  if (!isDate(startDate) || !isDate(endDate) || startDate > endDate) {
    throw new Error("Use an inclusive date range in yyyy-MM-dd format.");
  }
  if (!Number.isInteger(rowLimit) || rowLimit < 1 || rowLimit > 1000) {
    throw new Error("rowLimit must be an integer from 1 to 1000.");
  }
  if (!token || /\s/.test(token)) throw new Error("Set a valid SEARCH_CONSOLE_ACCESS_TOKEN.");
  if (typeof property !== "string" || !property || property !== property.trim()) {
    throw new Error("Set the verified Search Console property URL or sc-domain property.");
  }
  if (!pageGroups || typeof pageGroups !== "object" || Array.isArray(pageGroups)) {
    throw new Error("Page groups must map group names to Search Console regular expressions.");
  }
  const groupEntries = Object.entries(pageGroups);
  if (groupEntries.length > 30 || groupEntries.some(([name, expression]) =>
    !/^[a-z][a-z0-9_-]{0,63}$/.test(name) || typeof expression !== "string" || expression.length === 0 || expression.length > 4096)) {
    throw new Error("Define at most 30 valid Search Console page groups.");
  }

  const endpoint = `${api}/${encodeURIComponent(property)}/searchAnalytics/query`;
  async function query(body, name) {
    const response = await request(endpoint, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ startDate, endDate, type: "web", dataState: "final", ...body }),
      redirect: "error",
      signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) throw new Error(`Search Console request for ${name} failed (HTTP ${response.status}).`);
    const result = await response.json().catch(() => null);
    if (!result || (result.rows !== undefined && !Array.isArray(result.rows))) {
      throw new Error(`Search Console returned an invalid result for ${name}.`);
    }
    return { aggregationType: result.responseAggregationType ?? null, rows: (result.rows ?? []).map(summarize) };
  }

  const [total, topQueries, topPages, devices, days] = await Promise.all([
    query({}, "total"),
    query({ dimensions: ["query"], rowLimit }, "top queries"),
    query({ dimensions: ["page"], rowLimit }, "top pages"),
    query({ dimensions: ["device"] }, "devices"),
    query({ dimensions: ["date"] }, "days"),
  ]);

  const groups = {};
  for (const [group, expression] of groupEntries) {
    const response = await query({
      aggregationType: "byPage",
      dimensionFilterGroups: [{
        groupType: "and",
        filters: [{ dimension: "page", operator: "includingRegex", expression }],
      }],
    }, group);
    groups[group] = { aggregationType: response.aggregationType, metrics: response.rows[0] ?? null };
  }

  return {
    source: "Google Search Console Search Analytics API",
    property, startDate, endDate,
    dateTimeZone: "America/Los_Angeles",
    searchType: "web",
    dataState: "final",
    topRowsMayBeIncomplete: true,
    topRowLimit: rowLimit,
    total: { ...total, rows: total.rows.slice(0, 1) },
    topQueries, topPages, devices, days, groups,
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [startDate, endDate, rowLimit = "50"] = process.argv.slice(2);
  Promise.resolve().then(() => {
    const token = process.env.SEARCH_CONSOLE_ACCESS_TOKEN;
    const property = process.env.SEARCH_CONSOLE_PROPERTY;
    if (startDate === "--inspect") return inspectSearchConsoleUrl({ token, property, address: endDate });
    const groups = process.env.SEARCH_CONSOLE_PAGE_GROUPS;
    return loadSearchConsoleReport({
      token, property,
      pageGroups: groups ? JSON.parse(groups) : undefined,
      startDate, endDate, rowLimit: Number(rowLimit),
    });
  }).then((report) => console.log(JSON.stringify(report, null, 2))).catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
