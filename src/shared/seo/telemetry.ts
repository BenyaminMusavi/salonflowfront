const endpoint = process.env.NEXT_PUBLIC_SAFFA_TELEMETRY_PATH;
export const telemetryEnabled = Boolean(endpoint && /^\/api\/telemetry(?:\/[a-z0-9-]+)*$/.test(endpoint));

type FunnelEvent =
  | "salon_view"
  | "salon_services_view"
  | "booking_start"
  | "booking_service_selected"
  | "booking_time_selected"
  | "booking_confirmed"
  | "salon_onboarding_start"
  | "salon_submitted"
  | "pricing_view";
type Vital = "LCP" | "INP" | "CLS" | "TTFB";
type Source = "organic_search" | "campaign" | "referral" | "direct";
type Record = { event: FunnelEvent } | { event: "web_vital"; metric: Vital; value: number };
const reported = new Set<string>();
let source: Source | undefined;

function acquisitionSource(): Source {
  if (source) return source;
  try {
    const previous = sessionStorage.getItem("saffa-telemetry-source");
    if (previous === "organic_search" || previous === "campaign" || previous === "referral" || previous === "direct") {
      return (source = previous);
    }
  } catch {}

  const query = new URLSearchParams(window.location.search);
  source = "direct";
  if (["gclid", "msclkid", "utm_source", "utm_medium"].some((key) => query.has(key))) {
    source = "campaign";
  } else if (document.referrer) {
    try {
      const referrer = new URL(document.referrer);
      if (referrer.origin !== window.location.origin) {
        source = /^(?:www\.)?(?:google\.(?:com|[a-z]{2}|co\.[a-z]{2})|bing\.com|duckduckgo\.com)$/i.test(referrer.hostname)
          ? "organic_search"
          : "referral";
      }
    } catch {}
  }
  try {
    sessionStorage.setItem("saffa-telemetry-source", source);
  } catch {}
  return source;
}

function pageGroup() {
  const path = window.location.pathname;
  if (path === "/") return "home";
  if (path === "/search") return "search";
  if (path === "/locations" || path.startsWith("/locations/")) return "locations";
  if (path.startsWith("/s/") || /^\/salons\/[^/]+$/.test(path)) return "salon";
  if (path === "/business" || path.startsWith("/business/")) return "business";
  return null;
}

function send(record: Record, key: string) {
  if (!endpoint || !telemetryEnabled || typeof window === "undefined" || reported.has(key)) return;
  reported.add(key);
  if (reported.size > 500) {
    const oldest = reported.values().next();
    if (!oldest.done) reported.delete(oldest.value);
  }
  try {
    void fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...record, source: acquisitionSource(), pageGroup: pageGroup() }),
      credentials: "omit",
      referrerPolicy: "no-referrer",
      redirect: "error",
      keepalive: true,
    }).catch(() => {});
  } catch {}
}

/** The deduplication key stays in browser memory and is omitted from the payload. */
export function reportFunnelEvent(event: FunnelEvent, localKey = "") {
  send({ event }, `${event}:${localKey}`);
}

export function reportPublicVital(name: string, value: number, id: string) {
  if (!telemetryEnabled || typeof window === "undefined" || !pageGroup() || !Number.isFinite(value) || value < 0) return;
  if (name !== "LCP" && name !== "INP" && name !== "CLS" && name !== "TTFB") return;
  send({ event: "web_vital", metric: name, value: Math.round(value * 1000) / 1000 }, `vital:${name}:${id}`);
}
