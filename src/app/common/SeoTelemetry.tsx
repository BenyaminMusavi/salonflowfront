"use client";

import { useEffect } from "react";
import { useReportWebVitals } from "next/web-vitals";
import { reportFunnelEvent, reportPublicVital } from "@/shared/seo/telemetry";

const report = (metric: Parameters<Parameters<typeof useReportWebVitals>[0]>[0]) => {
  reportPublicVital(metric.name, metric.value, metric.id);
};

export function SeoWebVitals() {
  useReportWebVitals(report);
  return null;
}

export function PricingVisit() {
  useEffect(() => reportFunnelEvent("pricing_view"), []);
  return null;
}
