import { afterEach, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  sessionStorage.clear();
});

it("sends only a bounded event once without the transaction key or request referrer", async () => {
  vi.stubEnv("NEXT_PUBLIC_SAFFA_TELEMETRY_PATH", "/api/telemetry/events");
  vi.resetModules();
  const send = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
  vi.stubGlobal("fetch", send);
  sessionStorage.setItem("saffa-telemetry-source", "organic_search");
  const { reportFunnelEvent } = await import("./telemetry");
  reportFunnelEvent("booking_confirmed", "fixture-private-key");
  reportFunnelEvent("booking_confirmed", "fixture-private-key");
  expect(send).toHaveBeenCalledExactlyOnceWith("/api/telemetry/events", expect.objectContaining({
    body: JSON.stringify({ event: "booking_confirmed", source: "organic_search", pageGroup: "home" }),
    credentials: "omit",
    referrerPolicy: "no-referrer",
    keepalive: true,
  }));
});

it("does not send events to an absolute or protocol-relative collector", async () => {
  vi.stubEnv("NEXT_PUBLIC_SAFFA_TELEMETRY_PATH", "//example.test/api/telemetry");
  vi.resetModules();
  const send = vi.fn();
  vi.stubGlobal("fetch", send);
  const { reportFunnelEvent } = await import("./telemetry");
  reportFunnelEvent("salon_view");
  expect(send).not.toHaveBeenCalled();
});
