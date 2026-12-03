"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { RouteAddress } from "@/shared/data/routeAddress";
import { useSalonContextStore } from "@/services/salon-context-store/useSalonContextStore";
import { useSelectPanelSalon } from "@/services/salon-context-store/useSelectPanelSalon";
import { AppointmentDetailsSheet } from "../../../_agenda/AppointmentDetailsSheet";
import { DashboardPage, DashboardPageHeader, DashboardToast, type DashboardToastState } from "../../../_components";

export default function ScheduleAppointmentView({ publicId, expectedSalon }: { publicId: string; expectedSalon?: string }) {
  const router = useRouter();
  const [toast, setToast] = useState<DashboardToastState>(null);
  const activeSalon = useSalonContextStore((state) => state.salonPublicId);
  const memberships = useSalonContextStore((state) => state.memberships);
  const selectSalon = useSelectPanelSalon();
  const membership = memberships.find((item) => item.salonPublicId === expectedSalon);
  const correctSalon = !expectedSalon || expectedSalon === activeSalon;
  useEffect(() => {
    if (!correctSalon && membership) selectSalon(membership);
  }, [correctSalon, membership, selectSalon]);

  return (
    <DashboardPage>
      <DashboardPageHeader title="تعیین تکلیف نوبت" backHref={RouteAddress.DASHBOARD.SCHEDULES} />
      {correctSalon ? (
        <AppointmentDetailsSheet appointmentPublicId={publicId} resolutionMode showBranch
          onClose={() => router.replace(RouteAddress.DASHBOARD.SCHEDULES)} onToast={setToast} />
      ) : <p className="text-sm text-foreground-muted">{membership ? "در حال باز کردن سالن…" : "این سالن در دسترس شما نیست."}</p>}
      <DashboardToast toast={toast} onDismiss={() => setToast(null)} />
    </DashboardPage>
  );
}