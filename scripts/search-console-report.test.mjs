import assert from "node:assert/strict";
import { it, mock } from "node:test";
import { inspectSearchConsoleUrl, loadSearchConsoleReport } from "./search-console-report.mjs";

const range = { startDate: "2026-11-01", endDate: "2026-11-30" };

it("requests original aggregate metrics separately from top rows and never includes the token in output", async () => {
  const request = mock.fn(async (_url, init) => {
    const body = JSON.parse(init.body);
    const dimensions = body.dimensions ?? [];
    const keys = dimensions.includes("query") ? ["رزرو سالن"] : [];
    return Response.json({
      responseAggregationType: body.aggregationType ?? "byProperty",
      rows: [{ keys, clicks: 7, impressions: 10, ctr: 0.7, position: 3.5 }],
    });
  });
  const result = await loadSearchConsoleReport({ ...range, token: "fixture-token", request, rowLimit: 8, pageGroups: { salon: "/s/" } });
  assert.equal(request.mock.callCount(), 6);
  const [url, init] = request.mock.calls[0].arguments;
  assert.match(url, /sc-domain%3Asaffa\.ir\/searchAnalytics\/query$/);
  assert.equal(init.headers.Authorization, "Bearer fixture-token");
  assert.equal(result.total.rows[0].clicks, 7);
  assert.equal(result.total.rows[0].averagePosition, 3.5);
  assert.deepEqual(result.topQueries.rows[0].keys, ["رزرو سالن"]);
  assert.equal(result.groups.salon.aggregationType, "byPage");
  assert.equal(result.groups.salon.metrics.clicks, 7);
  assert.doesNotMatch(JSON.stringify(result), /fixture-token/);
});

it("does not contact Google with invalid dates or missing credentials", async () => {
  const request = mock.fn();
  await assert.rejects(loadSearchConsoleReport({ ...range, startDate: "2026-11-31", token: "fixture", request }), /date range/);
  await assert.rejects(loadSearchConsoleReport({ ...range, request }), /SEARCH_CONSOLE_ACCESS_TOKEN/);
  assert.equal(request.mock.callCount(), 0);
});

it("reports an HTTP error without printing the upstream response body", async () => {
  const request = mock.fn(async () => new Response("sensitive upstream content", { status: 403 }));
  await assert.rejects(loadSearchConsoleReport({ ...range, token: "fixture", request }), /^Error: Search Console request for .+ failed \(HTTP 403\)\.$/);
});

it("limits inspections to public canonical URLs and reports indexing independently of HTTP auditing", async () => {
  const request = mock.fn(async () => Response.json({
    inspectionResult: { indexStatusResult: { verdict: "PASS", googleCanonical: "https://saffa.ir/s/example" } },
  }));
  for (const address of ["https://saffa.ir/profile", "https://example.test/s/example", "https://saffa.ir/search?search=private"]) {
    await assert.rejects(inspectSearchConsoleUrl({ token: "fixture", address, request }), /public canonical/);
  }
  assert.equal(request.mock.callCount(), 0);
  const report = await inspectSearchConsoleUrl({ token: "fixture", address: "https://saffa.ir/s/example", request });
  assert.equal(report.inspectedVersion, "google_index");
  assert.equal(report.googleCanonical, "https://saffa.ir/s/example");
  assert.equal(report.verdict, "PASS");
  assert.equal(JSON.parse(request.mock.calls[0].arguments[1].body).siteUrl, "sc-domain:saffa.ir");
});
