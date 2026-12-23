"use client";

import { RouteAddress } from "@/shared/data/routeAddress";
import { useSalonContextStore } from "@/services/salon-context-store/useSalonContextStore";
import { useQuerySalonById } from "@/services/domains/salons/hooks/useQuerySalonById";
import { SalonApprovalStatus } from "@/services/common/enums/domain-enums";
import { DashboardPage, DashboardPageHeader } from "../../_components";
import SalonInfoSkeleton from "../../salon-info/components/SalonInfoSkeleton";
import PayoutAccountCard from "../PayoutAccountCard";

/** «شبای تسویهٔ سالن» — IBAN, national code and birth date for owner payouts. */
export default function SalonPayoutView() {
  const salonPublicId = useSalonContextStore((s) => s.salonPublicId);
  const salonQuery = useQuerySalonById(salonPublicId || undefined);
  const salon = salonQuery.data?.data;
  const isApproved = salon?.approvalStatus === SalonApprovalStatus.Approved;

  return (
    <DashboardPage className="gap-4">
      <DashboardPageHeader title="شبای تسویهٔ سالن" backHref={RouteAddress.DASHBOARD.SALON} />
      {!salonPublicId || salonQuery.isPending ? (
        <SalonInfoSkeleton />
      ) : !isApproved ? (
        <p className="text-sm text-foreground-muted">بعد از تأیید سالن می‌توانید شبا را ثبت کنید.</p>
      ) : (
        <PayoutAccountCard key={salonPublicId} salonId={salonPublicId} />
      )}
    </DashboardPage>
  );
}
