export const funnelEvents = [
  "salon_view",
  "salon_services_view",
  "booking_start",
  "booking_service_selected",
  "booking_time_selected",
  "booking_confirmed",
  "salon_onboarding_start",
  "salon_submitted",
  "pricing_view",
] as const;

export const vitals = ["LCP", "INP", "CLS", "TTFB"] as const;
export const acquisitionSources = ["organic_search", "campaign", "referral", "direct"] as const;
export const publicPageGroups = ["home", "search", "locations", "salon", "business"] as const;
