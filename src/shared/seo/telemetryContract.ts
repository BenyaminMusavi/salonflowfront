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
  "install_prompt_available",
  "install_offer_viewed",
  "install_button_clicked",
  "install_prompt_accepted",
  "install_prompt_dismissed",
  "app_installed_confirmed",
  "manual_install_guide_viewed",
  "standalone_app_opened",
  "external_browser_guide_viewed",
  "install_error",
  "app_update_available",
  "app_update_completed",
] as const;

export const vitals = ["LCP", "INP", "CLS", "TTFB"] as const;
export const acquisitionSources = ["organic_search", "campaign", "referral", "direct"] as const;
export const publicPageGroups = ["home", "search", "locations", "salon", "business"] as const;
