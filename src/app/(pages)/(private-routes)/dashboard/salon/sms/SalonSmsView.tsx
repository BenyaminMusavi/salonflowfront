"use client";

import { RouteAddress } from "@/shared/data/routeAddress";
import { useSalonContextStore } from "@/services/salon-context-store/useSalonContextStore";
import { DashboardPage, DashboardPageHeader } from "../../_components";
import SalonInfoSkeleton from "../../salon-info/components/SalonInfoSkeleton";
import SmsPackageCard from "../SmsPackageCard";

/** «اعتبار پیامک» — remaining parts, monthly usage, and buying a package. */
export default function SalonSmsView() {
  const salonPublicId = useSalonContextStore((s) => s.salonPublicId);

  return (
    <DashboardPage className="gap-4">
      <DashboardPageHeader title="اعتبار پیامک" backHref={RouteAddress.DASHBOARD.SALON} />
      {!salonPublicId ? (
        <SalonInfoSkeleton />
      ) : (
        <SmsPackageCard key={salonPublicId} salonId={salonPublicId} />
      )}
    </DashboardPage>
  );
}
