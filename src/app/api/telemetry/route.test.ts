import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { POST } from "./route";
import { siteOrigin } from "@/shared/seo/siteConfig";

const event = { event: "booking_confirmed", source: "organic_search", pageGroup: null };
const forward = vi.fn();

function request(body: unknown, origin = siteOrigin) {
  return new Request(`${siteOrigin}/api/telemetry`, {
    method: "POST",
    headers: { Origin: origin, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  vi.stubEnv("SAFFA_TELEMETRY_SINK_URL", "https://metrics.example.test/events");
  vi.stubEnv("SAFFA_TELEMETRY_SINK_TOKEN", "fixture-token");
  vi.stubGlobal("fetch", forward);
  forward.mockReset().mockResolvedValue(new Response(null, { status: 204 }));
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it("forwards validated events to a fixed receiver and returns a private, empty response", async () => {
  const result = await POST(request(event));
  expect(result.status).toBe(204);
  expect(result.headers.get("Cache-Control")).toBe("no-store");
  const [url, init] = forward.mock.calls[0];
  expect(url.href).toBe("https://metrics.example.test/events");
  expect(init.headers.Authorization).toBe("Bearer fixture-token");
  expect(JSON.parse(init.body)).toEqual(event);
  expect(init.redirect).toBe("error");
});

it("rejects unrecognized fields, other origins and oversized bodies before forwarding", async () => {
  expect((await POST(request({ ...event, appointmentId: "private" }))).status).toBe(400);
  expect((await POST(request(event, "https://other.example.test"))).status).toBe(403);
  expect((await POST(request({ ...event, padding: "x".repeat(1024) }))).status).toBe(413);
  expect(forward).not.toHaveBeenCalled();
});

it("leaves the route inactive without an approved collector configuration", async () => {
  vi.stubEnv("SAFFA_TELEMETRY_SINK_URL", "http://metrics.example.test/events");
  expect((await POST(request(event))).status).toBe(404);
  expect(forward).not.toHaveBeenCalled();
});
