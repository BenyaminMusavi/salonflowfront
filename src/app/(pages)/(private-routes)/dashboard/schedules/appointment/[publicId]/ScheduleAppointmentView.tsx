"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { RouteAddress } from "@/shared/data/routeAddress";
import { useSalonContextStore } from "@/services/salon-context-store/useSalonContextStore";
import { AppointmentDetailsSheet } from "../../../_agenda/AppointmentDetailsSheet";
import { DashboardPage, DashboardPageHeader, DashboardToast, type DashboardToastState } from "../../../_components";

export default function ScheduleAppointmentView({ publicId, expectedSalon }: { publicId: string; expectedSalon?: string }) {
  const router = useRouter();
  const [toast, setToast] = useState<DashboardToastState>(null);
  const activeSalon = useSalonContextStore((state) => state.salonPublicId);
  const correctSalon = !expectedSalon || expectedSalon === activeSalon;
  const returnHref = correctSalon ? RouteAddress.DASHBOARD.SCHEDULES : RouteAddress.DASHBOARD.BASE;

  return (
    <DashboardPage>
      <DashboardPageHeader title="تعیین تکلیف نوبت" backHref={returnHref} />
      {correctSalon ? (
        <AppointmentDetailsSheet appointmentPublicId={publicId} resolutionMode showBranch
          onClose={() => router.replace(returnHref)} onToast={setToast} />
      ) : <p className="text-sm text-foreground-muted">این نوبت برای سالن فعال نیست. برای بررسی، سالن مربوط را از منوی پنل انتخاب کنید.</p>}
      <DashboardToast toast={toast} onDismiss={() => setToast(null)} />
    </DashboardPage>
  );
}
