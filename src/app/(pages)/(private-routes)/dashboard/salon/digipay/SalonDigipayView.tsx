"use client";

import { RouteAddress } from "@/shared/data/routeAddress";
import { useSalonContextStore } from "@/services/salon-context-store/useSalonContextStore";
import { DashboardPage, DashboardPageHeader } from "../../_components";
import SalonInfoSkeleton from "../../salon-info/components/SalonInfoSkeleton";
import DigipayPreferenceCard from "../DigipayPreferenceCard";

/** «اعتبار چندقسطه دیجی‌پی» — whether this salon accepts Digipay installments. */
export default function SalonDigipayView() {
  const salonPublicId = useSalonContextStore((s) => s.salonPublicId);

  return (
    <DashboardPage className="gap-4">
      <DashboardPageHeader title="اعتبار چندقسطه دیجی‌پی" backHref={RouteAddress.DASHBOARD.SALON} />
      {!salonPublicId ? (
        <SalonInfoSkeleton />
      ) : (
        <DigipayPreferenceCard key={salonPublicId} salonId={salonPublicId} />
      )}
    </DashboardPage>
  );
}
